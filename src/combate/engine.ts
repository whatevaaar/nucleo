// Motor de combate determinista y headless.
// - Modo stateful por ticks: createBattle -> enqueue / tick / getState (para UI futura).
// - Modo headless: simulateBattle(config, inputScript) -> BattleResult (tests + fantasmas).
//
// Reglas (ver docs/BUILD_SPEC.md "Combate"):
//   cada parte accionable tiene un medidor IDLE -> CHARGE -> COOLDOWN -> IDLE.
//   al soltar la carga se resuelve el impacto con el RNG seedeado.
//   cabeza destruida = derrota. pieza rota no acciona. overclock al dar/recibir daño.
//
// Determinismo: un único RNG seedeado, consumido en orden fijo por tick:
//   1) resolución de ataques pendientes (orden lado a, luego lado b; por slot estable),
//   2) decisiones de IA (lado a si es IA, luego lado b).
// Sin Date.now(), sin Math.random(), sin DOM.

import type { Bot, Nucleo, Rng, Slot } from '../shared';
import { createRng, FIXED_DELTA_MS } from '../shared';
import { deriveEffectiveStats, actionableSlots } from './stats';
import { resolveAttack } from './resolve';
import { decideAction } from './ai';
import type {
  ActionableSlot,
  AttackInput,
  BattleConfig,
  BattleEvent,
  BattleResult,
  CombatInput,
  FighterState,
  MeterState,
  PieceState,
  ScriptedInput,
  Side,
} from './types';

/** Overclock que se gana por punto de daño dado. */
const OVERCLOCK_GAIN_DEALT = 0.6;
/** Overclock que se gana por punto de daño recibido. */
const OVERCLOCK_GAIN_TAKEN = 1.0;
/** Tope de la overclock. */
const OVERCLOCK_MAX = 100;
/** Multiplicador de daño del golpe de overclock (ataque fuerte). */
const OVERCLOCK_DAMAGE_MULT = 1.6;
/** Tope de ticks de una batalla headless antes de declarar timeout. */
const DEFAULT_MAX_TICKS = 60 * 120; // 120 s simulados a 60 tps.

const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Estado interno completo de una batalla en curso. */
export interface BattleState {
  tick: number;
  seed: number;
  rng: Rng;
  fighters: Record<Side, FighterState>;
  /** Cola de inputs del jugador pendientes de consumir en el próximo tick. */
  pending: CombatInput[];
  /** Log acumulado de eventos. */
  log: BattleEvent[];
  /** Lado controlado por la IA (el otro es jugador o guion). Por defecto 'b'. */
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

function makeFighter(side: Side, bot: Bot, nucleo: Nucleo): FighterState {
  const pieces = {} as Record<Slot, PieceState>;
  for (const slot of ALL_SLOTS) {
    pieces[slot] = makePieceState(bot, slot);
  }
  const meters = {} as Record<ActionableSlot, MeterState>;
  for (const slot of actionableSlots()) {
    meters[slot] = { slot, phase: 'idle', elapsedMs: 0 };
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
    meters,
    overclock: 0,
    defeated: false,
  };
}

export interface CreateBattleOptions {
  /** Qué lados controla la IA. Por defecto solo 'b'. */
  aiSides?: Partial<Record<Side, boolean>>;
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
  return {
    tick: 0,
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
}

/** Encola un input del jugador para consumirlo en el próximo tick. */
export function enqueueInput(state: BattleState, input: CombatInput): void {
  state.pending.push(input);
}

/** Partes propias listas para accionar: en IDLE, no rotas, con acción efectiva. */
function availableParts(fighter: FighterState): ActionableSlot[] {
  const out: ActionableSlot[] = [];
  for (const slot of actionableSlots()) {
    const meter = fighter.meters[slot];
    const piece = fighter.pieces[slot];
    const action = fighter.stats.actions[slot];
    if (meter.phase === 'idle' && !piece.broken && action) {
      out.push(slot);
    }
  }
  return out;
}

/** Marca la cabeza como derrota si cae; propaga `defeated`. */
function applyDamage(
  state: BattleState,
  targetSide: Side,
  slot: Slot,
  damage: number,
): void {
  const fighter = state.fighters[targetSide];
  const piece = fighter.pieces[slot];
  if (piece.broken) return;
  piece.hp = Math.max(0, piece.hp - damage);
  if (piece.hp <= 0) {
    piece.broken = true;
    state.log.push({
      tick: state.tick,
      type: 'piece_broken',
      side: targetSide,
      target: slot,
    });
    // Si se rompe una pieza accionable, su medidor se resetea a idle.
    // Las piezas no accionables (legs, torso) no tienen medidor.
    if (slot !== 'legs' && slot !== 'torso') {
      const meter = fighter.meters[slot as ActionableSlot];
      meter.phase = 'idle';
      meter.elapsedMs = 0;
      meter.target = undefined;
    }
    if (slot === 'head') {
      fighter.defeated = true;
    }
  }
}

/**
 * Suma overclock con tope. No emite eventos: el evento `overclock_ready` lo
 * emite `maybeOverclockReady` cuando el medidor cruza el tope en juego normal.
 */
function gainOverclock(fighter: FighterState, amount: number): void {
  fighter.overclock = Math.min(OVERCLOCK_MAX, fighter.overclock + amount);
}

/**
 * Inicia la carga de una parte: fija el objetivo y pasa a CHARGE.
 * Ignora inputs inválidos (parte rota, no idle, sin acción, objetivo roto).
 */
function startCharge(
  state: BattleState,
  input: AttackInput,
): void {
  const fighter = state.fighters[input.side];
  if (fighter.defeated) return;
  const meter = fighter.meters[input.part];
  const piece = fighter.pieces[input.part];
  const action = fighter.stats.actions[input.part];
  if (!action || piece.broken || meter.phase !== 'idle') return;

  // Objetivo debe ser una pieza enemiga viva; si está rota, se ignora.
  const enemy = state.fighters[otherSide(input.side)];
  if (enemy.pieces[input.target].broken) return;

  meter.phase = 'charge';
  meter.elapsedMs = 0;
  meter.target = input.target;
  state.log.push({
    tick: state.tick,
    type: 'charge_start',
    side: input.side,
    part: input.part,
    target: input.target,
    attackType: action.type,
  });
}

/** Libera la overclock: golpe fuerte a TODAS las piezas vivas del enemigo. */
function releaseOverclock(state: BattleState, side: Side): void {
  const fighter = state.fighters[side];
  if (fighter.defeated || fighter.overclock < OVERCLOCK_MAX) return;
  const enemy = state.fighters[otherSide(side)];

  state.log.push({ tick: state.tick, type: 'overclock_release', side });
  fighter.overclock = 0;

  // Usa la mejor acción accionable viva como base del golpe multi-pieza.
  const base = pickStrongest(fighter);
  if (!base) return;

  for (const slot of ALL_SLOTS) {
    if (enemy.pieces[slot].broken) continue;
    // Tirada por pieza: consume RNG en orden estable de slots.
    const result = resolveAttack(
      state.rng,
      { ...base, power: base.power * OVERCLOCK_DAMAGE_MULT },
      fighter.stats.affinities,
      0, // la overclock ignora evasión (golpe garantizado de precisión).
    );
    // La overclock siempre golpea: forzamos hit, pero respetamos el crit roll.
    const damage = result.damage > 0 ? result.damage : Math.round(base.power);
    applyDamage(state, enemy.side, slot, damage);
    state.log.push({
      tick: state.tick,
      type: 'hit',
      side,
      target: slot,
      attackType: base.type,
      damage,
      crit: result.crit,
    });
    gainOverclock(fighter, damage * OVERCLOCK_GAIN_DEALT);
    gainOverclock(enemy, damage * OVERCLOCK_GAIN_TAKEN);
    if (enemy.defeated) break;
  }
}

/** Devuelve la acción efectiva de mayor poder entre las piezas vivas. */
function pickStrongest(fighter: FighterState) {
  let best = undefined as
    | NonNullable<FighterState['stats']['actions'][ActionableSlot]>
    | undefined;
  for (const slot of actionableSlots()) {
    const action = fighter.stats.actions[slot];
    if (!action || fighter.pieces[slot].broken) continue;
    if (!best || action.power > best.power) best = action;
  }
  return best;
}

/** Procesa la cola de inputs (jugador + guion). */
function consumeInputs(state: BattleState, inputs: CombatInput[]): void {
  for (const input of inputs) {
    if (input.kind === 'attack') {
      startCharge(state, input);
    } else {
      releaseOverclock(state, input.side);
    }
  }
}

/** Avanza los medidores y resuelve las liberaciones de carga. */
function advanceMeters(state: BattleState): void {
  // Orden estable: lado 'a' luego 'b'; dentro, slots en orden fijo.
  for (const side of ['a', 'b'] as Side[]) {
    const fighter = state.fighters[side];
    if (fighter.defeated) continue;
    const enemy = state.fighters[otherSide(side)];

    for (const slot of actionableSlots()) {
      const meter = fighter.meters[slot];
      const piece = fighter.pieces[slot];
      if (piece.broken) continue;
      const action = fighter.stats.actions[slot];
      if (!action) continue;

      if (meter.phase === 'charge') {
        meter.elapsedMs += FIXED_DELTA_MS;
        if (meter.elapsedMs >= action.charge) {
          // Libera el ataque.
          const targetSlot = meter.target;
          meter.phase = 'cooldown';
          meter.elapsedMs = 0;
          if (!targetSlot || enemy.pieces[targetSlot].broken) {
            // Objetivo inválido/roto al momento de soltar: desperdicia el tiro.
            meter.target = undefined;
            state.log.push({
              tick: state.tick,
              type: 'release',
              side,
              part: slot,
              attackType: action.type,
            });
            continue;
          }
          state.log.push({
            tick: state.tick,
            type: 'release',
            side,
            part: slot,
            target: targetSlot,
            attackType: action.type,
          });
          const result = resolveAttack(
            state.rng,
            action,
            fighter.stats.affinities,
            enemy.stats.evasion,
          );
          if (result.hit) {
            applyDamage(state, enemy.side, targetSlot, result.damage);
            state.log.push({
              tick: state.tick,
              type: 'hit',
              side,
              part: slot,
              target: targetSlot,
              attackType: action.type,
              damage: result.damage,
              crit: result.crit,
            });
            maybeOverclockReady(state, fighter, result.damage * OVERCLOCK_GAIN_DEALT);
            maybeOverclockReady(state, enemy, result.damage * OVERCLOCK_GAIN_TAKEN);
          } else {
            state.log.push({
              tick: state.tick,
              type: 'miss',
              side,
              part: slot,
              target: targetSlot,
              attackType: action.type,
            });
          }
          meter.target = undefined;
        }
      } else if (meter.phase === 'cooldown') {
        meter.elapsedMs += FIXED_DELTA_MS;
        if (meter.elapsedMs >= action.cooldown) {
          meter.phase = 'idle';
          meter.elapsedMs = 0;
        }
      }
    }
  }
}

/** Suma overclock y emite el evento ready si cruza el tope en este tick. */
function maybeOverclockReady(
  state: BattleState,
  fighter: FighterState,
  amount: number,
): void {
  const before = fighter.overclock;
  gainOverclock(fighter, amount);
  if (before < OVERCLOCK_MAX && fighter.overclock >= OVERCLOCK_MAX) {
    state.log.push({
      tick: state.tick,
      type: 'overclock_ready',
      side: fighter.side,
    });
  }
}

/** Deja que cada lado IA decida y encole su acción (consume RNG en orden). */
function runAi(state: BattleState): void {
  for (const side of ['a', 'b'] as Side[]) {
    if (!state.aiSides[side]) continue;
    const fighter = state.fighters[side];
    if (fighter.defeated) continue;
    const enemy = state.fighters[otherSide(side)];
    if (enemy.defeated) continue;
    const available = availableParts(fighter);
    if (available.length === 0) continue;
    const decision = decideAction(state.rng, fighter, enemy, available);
    if (decision) startCharge(state, decision);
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
    // Ambas cabezas caen en el mismo tick (overclock): gana quien conserve HP.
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
    state.log.push({ tick: state.tick, type: 'defeat', side: loser });
  }
}

function totalHp(fighter: FighterState): number {
  let sum = 0;
  for (const slot of ALL_SLOTS) sum += fighter.pieces[slot].hp;
  return sum;
}

/**
 * Avanza la simulación EXACTAMENTE un tick de timestep fijo.
 * Orden determinista por tick:
 *   1) consumir inputs encolados (jugador/guion),
 *   2) correr IA (encola más cargas),
 *   3) avanzar medidores y resolver impactos,
 *   4) chequear fin de batalla.
 */
export function tick(state: BattleState): void {
  if (state.over) {
    state.pending = [];
    return;
  }
  const inputs = state.pending;
  state.pending = [];

  consumeInputs(state, inputs);
  runAi(state);
  advanceMeters(state);
  checkOver(state);
  state.tick += 1;
}

/** Vista de solo-lectura del estado actual (para la UI). */
export function getState(state: BattleState): Readonly<BattleState> {
  return state;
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
  /** Inputs fechados a inyectar por tick (jugador/guion). */
  inputScript?: ScriptedInput[];
  /** Qué lados controla la IA. Por defecto solo 'b'. */
  aiSides?: Partial<Record<Side, boolean>>;
  /** Tope de ticks antes de timeout. */
  maxTicks?: number;
}

/**
 * Corre una batalla COMPLETA de forma determinista y headless.
 * Mismo (config.seed, bots, inputScript) ⇒ mismo BattleResult (HP + log).
 * Lo usan los tests y, en Sprint 4, el sistema de fantasmas.
 */
export function simulateBattle(
  config: BattleConfig,
  options: SimulateOptions = {},
): BattleResult {
  const state = createBattle(config, { aiSides: options.aiSides });
  const maxTicks = options.maxTicks ?? DEFAULT_MAX_TICKS;

  // Indexa el guion por tick para inyección O(1) amortizada.
  const byTick = new Map<number, CombatInput[]>();
  for (const scripted of options.inputScript ?? []) {
    const bucket = byTick.get(scripted.tick);
    if (bucket) bucket.push(scripted.input);
    else byTick.set(scripted.tick, [scripted.input]);
  }

  while (!state.over && state.tick < maxTicks) {
    const injected = byTick.get(state.tick);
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
    seed: config.seed,
    finalHp: finalHpSnapshot(state),
    log: state.log,
  };
}
