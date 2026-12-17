// Motor de combate POR TURNOS v2, determinista y headless (ver docs/COMBAT_V2.md).
// - Modo stateful para UI: createBattle -> currentTurn / enqueueInput / tick (una
//   llamada a tick resuelve UN turno del lado activo) -> getState.
// - Modo headless: simulateBattle(config, {inputScript}) -> BattleResult.
//
// Reglas:
//   Combate 1v1 por RONDAS. En cada ronda ambos lados toman un TURNO; el orden lo
//   decide la Velocidad (piernas), desempate por seed. En tu turno gastas CYCLES
//   (base 2) activando HABILIDADES (data-driven, una por pieza) con costo+cooldown.
//   Estados simples: Guardia/escudo + sobrecalentado (stun). Overclock = súper de
//   control. Resolución conserva hitChance/daño/afinidades. Cabeza rota = derrota;
//   pieza rota = su habilidad se inhabilita.
//
// Determinismo: un único RNG seedeado, consumido en orden fijo:
//   1) desempate de iniciativa de la ronda (si hace falta),
//   2) por turno: inputs del lado activo (jugador/guion) o decisiones de IA, en el
//      orden en que se ejecutan; cada resolución de ataque tira hit y crit en orden.
// Sin Date.now(), sin Math.random(), sin DOM.

import type { Bot, Nucleo, Rng, Slot } from '../shared';
import { createRng } from '../shared';
import { deriveEffectiveStats } from './stats';
import { resolveAttack } from './resolve';
import { deriveAbilities, canUseAbility } from './abilities';
import { decideTurn } from './ai';
import type {
  AbilityDef,
  BattleConfig,
  BattleEvent,
  BattleResult,
  CombatInput,
  FighterState,
  PieceState,
  ScriptedInput,
  Side,
  StatusState,
  UseAbilityInput,
} from './types';

/** Cycles base por turno (Decisión 1 del rebote: Cycles=2 ⇒ mini-combos). */
export const BASE_CYCLES = 2;
/** Penalización de energía baja: −1 Cycle por turno (acople suave re-expresado). */
export const LOW_ENERGY_CYCLE_PENALTY = 1;
/** Overclock que se gana por punto de daño dado. */
const OVERCLOCK_GAIN_DEALT = 2.5;
/** Overclock que se gana por punto de daño recibido (el torso acelera). */
const OVERCLOCK_GAIN_TAKEN = 4.0;
/** Tope de la overclock. */
export const OVERCLOCK_MAX = 100;
/** Turnos de stun que aplica la liberación de Overclock (efecto de control). */
export const OVERCLOCK_STUN_TURNS = 1;
/** Escudo que concede la Overclock al liberarse (utilidad defensiva). */
export const OVERCLOCK_SHIELD = 30;
/** Reducción de daño (fracción) mientras la Guardia está activa. */
export const GUARD_DAMAGE_REDUCTION = 0.5;
/** Evasión extra que concede 'Reposición' el próximo turno. */
export const EVADE_BONUS = 40;
/** Cycles que reembolsa 'Reposición' (mini-economía de turno). */
export const REFUND_CYCLES = 1;
/** Turnos máximos de una batalla headless antes de declarar timeout. */
const DEFAULT_MAX_TURNS = 200;

const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Estado interno completo de una batalla por turnos en curso. */
export interface BattleState {
  /** Índice de turno global ejecutado (0-based: es el PRÓXIMO turno a jugar). */
  tick: number;
  /** Ronda actual (1-based). */
  round: number;
  /** Lado activo (a quien le toca el turno actual). */
  activeSide: Side;
  /** Orden de iniciativa de la ronda actual (primero, segundo). */
  order: [Side, Side];
  /** Índice dentro de `order` del turno actual (0 = primero, 1 = segundo). */
  orderIndex: number;
  /** Cycles disponibles del lado activo en el turno actual. */
  cyclesLeft: number;
  seed: number;
  rng: Rng;
  fighters: Record<Side, FighterState>;
  /** Cola de inputs del jugador pendientes de consumir en el turno actual. */
  pending: CombatInput[];
  /** Log acumulado de eventos. */
  log: BattleEvent[];
  /** Lados controlados por la IA. Por defecto solo 'b'. */
  aiSides: Record<Side, boolean>;
  over: boolean;
  winner: Side | null;
  loser: Side | null;
}

function otherSide(side: Side): Side {
  return side === 'a' ? 'b' : 'a';
}

function makePieceState(bot: Bot, slot: Slot): PieceState {
  const part = bot.parts[slot];
  const hp = part?.hp ?? 0;
  const maxHp = part?.maxHp ?? 0;
  return { slot, hp, maxHp, broken: hp <= 0 };
}

function emptyStatus(): StatusState {
  return { guardTurns: 0, shield: 0, evadeBonus: 0, stunnedTurns: 0 };
}

function makeFighter(side: Side, bot: Bot, nucleo: Nucleo): FighterState {
  const pieces = {} as Record<Slot, PieceState>;
  const cooldowns = {} as Record<Slot, number>;
  for (const slot of ALL_SLOTS) {
    pieces[slot] = makePieceState(bot, slot);
    cooldowns[slot] = 0;
  }
  return {
    side,
    botId: bot.id,
    nucleoId: nucleo.id,
    name: bot.name,
    temperament: nucleo.temperament,
    bond: nucleo.bond,
    stats: deriveEffectiveStats(bot, nucleo),
    pieces,
    abilities: deriveAbilities(bot),
    cooldowns,
    status: emptyStatus(),
    overclock: 0,
    defeated: false,
  };
}

export interface CreateBattleOptions {
  /** Qué lados controla la IA. Por defecto solo 'b'. */
  aiSides?: Partial<Record<Side, boolean>>;
}

/**
 * Decide el orden de iniciativa de una ronda por Velocidad (desc). Empate ⇒ una
 * tirada del RNG seedeado (determinista). Devuelve [primero, segundo].
 */
function initiativeOrder(state: BattleState): [Side, Side] {
  const sa = state.fighters.a.stats.speed;
  const sb = state.fighters.b.stats.speed;
  if (sa > sb) return ['a', 'b'];
  if (sb > sa) return ['b', 'a'];
  // Empate: tirada seedeada para desempatar de forma estable.
  return state.rng() < 0.5 ? ['a', 'b'] : ['b', 'a'];
}

/** Cycles base del lado activo este turno (con penalización de energía). */
function cyclesForTurn(fighter: FighterState): number {
  const penalty = fighter.stats.lowEnergy ? LOW_ENERGY_CYCLE_PENALTY : 0;
  return Math.max(1, BASE_CYCLES - penalty);
}

/** Crea el estado inicial de una batalla (modo stateful). */
export function createBattle(
  config: BattleConfig,
  options: CreateBattleOptions = {},
): BattleState {
  const fighters: Record<Side, FighterState> = {
    a: makeFighter('a', config.botA, config.nucleoA),
    b: makeFighter('b', config.botB, config.nucleoB),
  };
  const state: BattleState = {
    tick: 0,
    round: 1,
    activeSide: 'a',
    order: ['a', 'b'],
    orderIndex: 0,
    cyclesLeft: 0,
    seed: config.seed,
    rng: createRng(config.seed),
    fighters,
    pending: [],
    log: [],
    aiSides: {
      a: options.aiSides?.a ?? false,
      b: options.aiSides?.b ?? true,
    },
    over: false,
    winner: null,
    loser: null,
  };
  // Arranca la primera ronda y el primer turno.
  beginRound(state);
  beginTurn(state);
  return state;
}

/** Comienza una ronda: fija el orden de iniciativa y loguea. */
function beginRound(state: BattleState): void {
  state.order = initiativeOrder(state);
  state.orderIndex = 0;
  state.log.push({
    tick: state.tick,
    round: state.round,
    type: 'round_start',
    side: state.order[0],
  });
}

/** Prepara el turno del lado activo: baja cooldowns, asigna Cycles, loguea. */
function beginTurn(state: BattleState): void {
  const side = state.order[state.orderIndex];
  state.activeSide = side;
  const fighter = state.fighters[side];
  // Los cooldowns miden turnos propios: bajan al INICIO de cada turno del dueño,
  // de modo que una habilidad usada en el turno N vuelve a estar lista en N+cd.
  tickCooldowns(fighter);
  // La Guardia y el bono de evasión protegieron durante el turno rival; expiran al
  // reabrir mi turno (duraron exactamente una ventana enemiga).
  if (fighter.status.guardTurns > 0) fighter.status.guardTurns -= 1;
  fighter.status.evadeBonus = 0;
  state.cyclesLeft = cyclesForTurn(fighter);
  state.log.push({
    tick: state.tick,
    round: state.round,
    type: 'turn_start',
    side,
    cycles: state.cyclesLeft,
  });
}

/** Encola un input del jugador para consumirlo en el turno actual. */
export function enqueueInput(state: BattleState, input: CombatInput): void {
  state.pending.push(input);
}

/** Marca la cabeza como derrota si cae; propaga `defeated`. Devuelve daño real. */
function applyDamage(
  state: BattleState,
  targetSide: Side,
  slot: Slot,
  rawDamage: number,
): number {
  const fighter = state.fighters[targetSide];
  const piece = fighter.pieces[slot];
  if (piece.broken) return 0;

  // Guardia + armadura mitigan; el escudo absorbe antes del HP.
  let dmg = rawDamage;
  if (fighter.status.guardTurns > 0) {
    dmg = dmg * (1 - GUARD_DAMAGE_REDUCTION) - fighter.stats.armor;
  }
  dmg = Math.max(0, Math.round(dmg));
  if (fighter.status.shield > 0) {
    const absorbed = Math.min(fighter.status.shield, dmg);
    fighter.status.shield -= absorbed;
    dmg -= absorbed;
  }
  if (dmg <= 0) return 0;

  piece.hp = Math.max(0, piece.hp - dmg);
  if (piece.hp <= 0) {
    piece.broken = true;
    state.log.push({
      tick: state.tick,
      round: state.round,
      type: 'piece_broken',
      side: targetSide,
      target: slot,
    });
    if (slot === 'head') fighter.defeated = true;
  }
  return dmg;
}

/** Suma overclock con tope y emite el evento ready al cruzar el tope. */
function gainOverclock(state: BattleState, fighter: FighterState, amount: number): void {
  const before = fighter.overclock;
  fighter.overclock = Math.min(OVERCLOCK_MAX, fighter.overclock + amount);
  if (before < OVERCLOCK_MAX && fighter.overclock >= OVERCLOCK_MAX) {
    state.log.push({
      tick: state.tick,
      round: state.round,
      type: 'overclock_ready',
      side: fighter.side,
    });
  }
}

/** Resuelve una habilidad OFENSIVA ('attack'): tirada de hit + crit + daño. */
function resolveAttackAbility(
  state: BattleState,
  fighter: FighterState,
  ability: AbilityDef,
  target: Slot,
): void {
  const enemy = state.fighters[otherSide(fighter.side)];
  const action = fighter.stats.actions[ability.slot as 'head' | 'leftArm' | 'rightArm'];
  if (!action) return;
  if (enemy.pieces[target].broken) return;

  const evasion = enemy.stats.evasion + enemy.status.evadeBonus;
  const result = resolveAttack(state.rng, action, fighter.stats.affinities, evasion);
  if (result.hit) {
    const dealt = applyDamage(state, enemy.side, target, result.damage);
    state.log.push({
      tick: state.tick,
      round: state.round,
      type: 'hit',
      side: fighter.side,
      part: ability.slot,
      target,
      attackType: action.type,
      damage: dealt,
      crit: result.crit,
    });
    if (dealt > 0) {
      gainOverclock(state, fighter, dealt * OVERCLOCK_GAIN_DEALT);
      gainOverclock(state, enemy, dealt * OVERCLOCK_GAIN_TAKEN);
    }
  } else {
    state.log.push({
      tick: state.tick,
      round: state.round,
      type: 'miss',
      side: fighter.side,
      part: ability.slot,
      target,
      attackType: action.type,
    });
  }
}

/**
 * Ejecuta una habilidad del lado activo. Valida Cycles/cooldown/rotura/objetivo;
 * si es inválida, no-op (no consume Cycles). Devuelve true si se ejecutó.
 */
function useAbility(state: BattleState, input: UseAbilityInput): boolean {
  const fighter = state.fighters[input.side];
  if (fighter.defeated) return false;
  if (input.side !== state.activeSide) return false;
  const ability = fighter.abilities[input.slot];
  if (!ability) return false;
  if (!canUseAbility(fighter, input.slot, state.cyclesLeft)) return false;

  // Objetivo obligatorio para ofensivas; cae al primer enemigo vivo si falta/roto.
  let target = input.target;
  if (ability.needsTarget) {
    const enemy = state.fighters[otherSide(input.side)];
    if (!target || enemy.pieces[target].broken) {
      target = firstAliveEnemy(state, input.side);
    }
    if (!target) return false;
  }

  // Cobra el costo y pone la habilidad en cooldown.
  state.cyclesLeft -= ability.cost;
  fighter.cooldowns[input.slot] = ability.cooldown;
  state.log.push({
    tick: state.tick,
    round: state.round,
    type: 'ability',
    side: input.side,
    part: input.slot,
    target: ability.needsTarget ? target : undefined,
    attackType: ability.attackType,
    cycles: state.cyclesLeft,
  });

  // Despacha por tags (hook de expansión).
  for (const tag of ability.effectTags) {
    switch (tag) {
      case 'attack':
        if (target) resolveAttackAbility(state, fighter, ability, target);
        break;
      case 'guard':
        // Activa hasta el inicio de mi próximo turno ⇒ cubre la ventana del rival.
        fighter.status.guardTurns = 1;
        state.log.push({
          tick: state.tick,
          round: state.round,
          type: 'guard',
          side: input.side,
        });
        break;
      case 'evade':
        fighter.status.evadeBonus = EVADE_BONUS;
        state.log.push({
          tick: state.tick,
          round: state.round,
          type: 'evade',
          side: input.side,
        });
        break;
      case 'refund':
        state.cyclesLeft += REFUND_CYCLES;
        state.log.push({
          tick: state.tick,
          round: state.round,
          type: 'refund',
          side: input.side,
          cycles: state.cyclesLeft,
        });
        break;
    }
  }
  return true;
}

/** Primer slot enemigo vivo en orden estable (fallback de objetivo). */
function firstAliveEnemy(state: BattleState, side: Side): Slot | undefined {
  const enemy = state.fighters[otherSide(side)];
  for (const slot of ALL_SLOTS) if (!enemy.pieces[slot].broken) return slot;
  return undefined;
}

/**
 * Libera la Overclock: efecto de CONTROL/UTILIDAD (no daño directo). Aturde al
 * enemigo 1 turno (sobrecalentado) y concede un escudo propio. Documentado en
 * COMBAT_V2.md: elegimos stun + escudo (giro táctico "robar el tempo").
 */
function releaseOverclock(state: BattleState, side: Side): boolean {
  const fighter = state.fighters[side];
  if (fighter.defeated || side !== state.activeSide) return false;
  if (fighter.overclock < OVERCLOCK_MAX) return false;
  const enemy = state.fighters[otherSide(side)];

  fighter.overclock = 0;
  enemy.status.stunnedTurns += OVERCLOCK_STUN_TURNS;
  fighter.status.shield += OVERCLOCK_SHIELD;
  state.log.push({
    tick: state.tick,
    round: state.round,
    type: 'overclock_release',
    side,
  });
  return true;
}

/** Procesa un input del lado activo. Devuelve 'end' si pide terminar el turno. */
function processInput(state: BattleState, input: CombatInput): 'continue' | 'end' {
  if (input.side !== state.activeSide) return 'continue';
  switch (input.kind) {
    case 'ability':
      useAbility(state, input);
      return 'continue';
    case 'overclock':
      releaseOverclock(state, input.side);
      return 'continue';
    case 'endTurn':
      return 'end';
  }
}

/** Decrementa cooldowns de habilidades del lado al FINAL de su propio turno. */
function tickCooldowns(fighter: FighterState): void {
  for (const slot of ALL_SLOTS) {
    if (fighter.cooldowns[slot] > 0) fighter.cooldowns[slot] -= 1;
  }
}

/** Chequea condición de victoria (cabeza destruida). */
function checkOver(state: BattleState): void {
  if (state.over) return;
  const aDead = state.fighters.a.defeated;
  const bDead = state.fighters.b.defeated;
  if (!aDead && !bDead) return;
  state.over = true;
  if (aDead && !bDead) {
    state.winner = 'b';
    state.loser = 'a';
  } else if (bDead && !aDead) {
    state.winner = 'a';
    state.loser = 'b';
  } else {
    const aHp = totalHp(state.fighters.a);
    const bHp = totalHp(state.fighters.b);
    if (aHp === bHp) {
      state.winner = null;
      state.loser = null;
    } else if (aHp > bHp) {
      state.winner = 'a';
      state.loser = 'b';
    } else {
      state.winner = 'b';
      state.loser = 'a';
    }
  }
  const loser = state.loser;
  if (loser) {
    state.log.push({ tick: state.tick, round: state.round, type: 'defeat', side: loser });
  }
}

function totalHp(fighter: FighterState): number {
  let sum = 0;
  for (const slot of ALL_SLOTS) sum += fighter.pieces[slot].hp;
  return sum;
}

/**
 * Drena la cola `pending` del lado activo resolviendo las acciones encoladas, en
 * orden, hasta toparse con un `endTurn` o agotar la cola. NO cierra el turno.
 * Devuelve true si se encontró un `endTurn` (el jugador pidió cerrar).
 *
 * Es la unidad de resolución compartida: `tick` la usa para el tramo de jugador
 * antes de cerrar incondicionalmente; `step` la usa sola (turno queda ABIERTO).
 * El consumo del RNG ocurre ENTERO dentro de este bucle (via resolveAttack), así
 * que ambos caminos consumen el RNG en el mismo orden para la misma cola.
 */
function drainPending(state: BattleState): boolean {
  const side = state.activeSide;
  const inputs = state.pending;
  state.pending = [];
  for (const input of inputs) {
    if (processInput(state, input) === 'end') return true;
    if (state.fighters[otherSide(side)].defeated) break;
  }
  return false;
}

/**
 * Resuelve las acciones encoladas del lado activo SIN cerrar el turno
 * (Opción B del rebote, COMBAT_UI §3: "resolver por acción"). Drena `pending`
 * resolviendo daño/HP/cooldowns/estados/overclock EXACTAMENTE como `tick` (mismo
 * orden de consumo del RNG), y PARA al agotar la cola o al toparse con un input
 * `endTurn`, dejando el turno ABIERTO: `activeSide`/`cyclesLeft`/`tick`/`round`
 * no cambian, no se bajan cooldowns de cierre ni se avanza el testigo.
 *
 * Pensado para feedback REAL por acción en la UI: enqueue → step → leer estado.
 * Para CERRAR el turno hay que encolar un `endTurn` y llamar `tick` (o invocar
 * `tick` con la cola vacía), que corre el cierre (endTurn) y pasa el testigo.
 *
 * No-op si la batalla terminó, si el lado activo es IA, o si está aturdido: esos
 * casos los resuelve `tick` (la IA decide dentro de `tick`; el stun se consume en
 * el cierre del turno), y `step` no debe alterar su consumo de RNG ni de turno.
 */
export function step(state: BattleState): void {
  if (state.over) {
    state.pending = [];
    return;
  }
  const side = state.activeSide;
  const fighter = state.fighters[side];
  // step() solo resuelve el tramo de jugador/guion; IA y stun los cierra tick().
  if (state.aiSides[side] || fighter.status.stunnedTurns > 0) return;
  drainPending(state);
}

/**
 * Resuelve EXACTAMENTE un turno del lado activo y avanza al siguiente.
 * - Si el lado está aturdido (sobrecalentado), pierde el turno (se consume 1 stun).
 * - Si es IA, decide y ejecuta su jugada (consume RNG en orden fijo).
 * - Si es jugador/guion, consume la cola `pending` hasta un endTurn o agotarse.
 * Luego cierra el turno (cooldowns, estados) y pasa el testigo.
 */
export function tick(state: BattleState): void {
  if (state.over) {
    state.pending = [];
    return;
  }
  const side = state.activeSide;
  const fighter = state.fighters[side];

  if (fighter.status.stunnedTurns > 0) {
    // Turno perdido por sobrecalentamiento.
    fighter.status.stunnedTurns -= 1;
    state.log.push({ tick: state.tick, round: state.round, type: 'stun', side });
    state.pending = [];
  } else if (state.aiSides[side]) {
    // Turno de IA: decide una secuencia de acciones para este turno.
    runAiTurn(state, side);
  } else {
    // Turno de jugador/guion: consume la cola de inputs (mismo bucle que step()).
    drainPending(state);
  }

  endTurn(state);
}

/** Cierra el turno activo: baja cooldowns/estados, loguea y avanza el testigo. */
function endTurn(state: BattleState): void {
  const side = state.activeSide;
  // Los estados (Guardia/evasión) y cooldowns se cierran al reabrir el turno del
  // dueño (ver beginTurn): aquí solo cerramos el turno y avanzamos el testigo.
  state.log.push({ tick: state.tick, round: state.round, type: 'turn_end', side });

  checkOver(state);
  state.tick += 1;
  if (state.over) return;

  // Avanza al siguiente turno de la ronda, o abre una ronda nueva.
  if (state.orderIndex === 0) {
    state.orderIndex = 1;
    beginTurn(state);
  } else {
    state.round += 1;
    beginRound(state);
    beginTurn(state);
  }
}

/** IA: pide una secuencia de acciones y las ejecuta hasta agotar Cycles/plan. */
function runAiTurn(state: BattleState, side: Side): void {
  const fighter = state.fighters[side];
  const enemy = state.fighters[otherSide(side)];
  // La IA puede encadenar varias acciones mientras le queden Cycles.
  for (let guard = 0; guard < 8; guard += 1) {
    if (state.cyclesLeft <= 0 || enemy.defeated || fighter.defeated) break;
    const action = decideTurn(state.rng, fighter, enemy, state.cyclesLeft);
    if (!action) break;
    if (action.kind === 'overclock') {
      if (!releaseOverclock(state, side)) break;
      continue;
    }
    if (action.kind !== 'ability') break;
    const used = useAbility(state, action);
    if (!used) break;
  }
}

/** Vista de solo-lectura del estado actual (para la UI). */
export function getState(state: BattleState): Readonly<BattleState> {
  return state;
}

/** Info del turno actual para la UI (lado activo + Cycles disponibles). */
export function currentTurn(state: BattleState): {
  side: Side;
  cyclesLeft: number;
  round: number;
} {
  return { side: state.activeSide, cyclesLeft: state.cyclesLeft, round: state.round };
}

/** Snapshot del HP por pieza de ambos lados. */
export function finalHpSnapshot(
  state: BattleState,
): Record<Side, Record<Slot, number>> {
  const snap = (f: FighterState): Record<Slot, number> => {
    const out = {} as Record<Slot, number>;
    for (const slot of ALL_SLOTS) out[slot] = f.pieces[slot].hp;
    return out;
  };
  return { a: snap(state.fighters.a), b: snap(state.fighters.b) };
}

export interface SimulateOptions {
  /** Inputs fechados a inyectar por TURNO (jugador/guion). */
  inputScript?: ScriptedInput[];
  /** Qué lados controla la IA. Por defecto solo 'b'. */
  aiSides?: Partial<Record<Side, boolean>>;
  /** Tope de turnos antes de timeout. */
  maxTicks?: number;
}

/**
 * Corre una batalla COMPLETA de forma determinista y headless.
 * Mismo (config.seed, bots, inputScript) ⇒ mismo BattleResult (HP + log).
 * `inputScript[].tick` = índice de turno global en que se inyecta el input.
 */
export function simulateBattle(
  config: BattleConfig,
  options: SimulateOptions = {},
): BattleResult {
  const state = createBattle(config, { aiSides: options.aiSides });
  const maxTurns = options.maxTicks ?? DEFAULT_MAX_TURNS;

  // Indexa el guion por turno para inyección O(1) amortizada.
  const byTurn = new Map<number, CombatInput[]>();
  for (const scripted of options.inputScript ?? []) {
    const bucket = byTurn.get(scripted.tick);
    if (bucket) bucket.push(scripted.input);
    else byTurn.set(scripted.tick, [scripted.input]);
  }

  while (!state.over && state.tick < maxTurns) {
    const injected = byTurn.get(state.tick);
    if (injected) {
      for (const input of injected) state.pending.push(input);
    }
    tick(state);
  }

  const timedOut = !state.over;
  return {
    winner: state.winner,
    loser: state.loser,
    timedOut,
    ticks: state.tick,
    rounds: state.round,
    seed: config.seed,
    finalHp: finalHpSnapshot(state),
    log: state.log,
  };
}
