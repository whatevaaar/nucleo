import { signatureLabel } from './signatures';
import { activeTactic, breachCoraza, prepareTactic, roundTactic } from './tactics';
import { catalog, RETALES } from './programs';
import { callSignal } from './signal';
import { guardSource, GUARD_REDUCTION } from './guard';
// duelo/engine.ts — Máquina de estados del duelo por CARTAS (NUCLEO_PLAN §4.2).
//
// Flujo de ronda:
//   upkeep → la IA compromete intención → el jugador juega/pasa → ventanas de
//   reacción ante cada amenaza → cierre (conservar ≤2). Determinista: el único
//   RNG es el barajado. Toda transición es PURA: `applyInput` clona el estado,
//   lo muta en la copia y devuelve el nuevo estado (requisito de previsualización
//   "con copias del estado y RNG sin consumo" del §4.2).

import type { Slot } from '../shared';
import type {
  CardDef,
  CardInstance,
  DuelConfig,
  DuelEvent,
  DuelInput,
  DuelState,
  Fighter,
  IntentionStep,
  Side,
} from './types';
import { buildFighter, removeCardsOfSource } from './setup';
import { cardDef, CORE_CARDS } from './cards';
import { rngSeed, shuffle } from './rng';
import {
  addHeat,
  applyNonDamage,
  computeDirectDamage,
  dealDamage,
  hasPassive,
  reflectToSource,
} from './resolve';
import { decideIntention, DEFAULT_PATTERN } from './ai';

// --- Constantes de diseño (§4.2 / §4.3) ---
export const BASE_ENERGY = 3;
export const HAND_SIZE = 5;
export const HEAT_COOLDOWN_PER_ROUND = 10;
export const MAX_KEEP = 2;
export const REACTOR_STORE_MAX = 1;
export const OVERHEAT_RESET = 40;
export const CLOSE_HEAT_PENALTY = 5;
export const OVERCLOCK_HEAT_ADD = 15;
export const OVERCLOCK_MAX_COST = 2;
export const ATTRITION_START_ROUND = 13;
export const ATTRITION_WARN_ROUND = 11;
export const ATTRITION_BASE = 5;
export const ATTRITION_STEP = 5;
/** Tope de seguridad de rondas (el desgaste debería terminar mucho antes). */
export const MAX_ROUNDS = 60;

/** Clona el estado en profundidad (plano de datos ⇒ structuredClone es exacto). */
function clone(state: DuelState): DuelState {
  return structuredClone(state);
}

/** Pseudo-instancias de las cartas de respaldo del núcleo (siempre disponibles). */
export function coreHand(): CardInstance[] {
  return CORE_CARDS.map((cardId) => ({
    uid: `core-${cardId}`,
    cardId,
    source: 'core' as const,
    sourceModelId: 'core' as const,
  }));
}

/** Mano jugable del lado (cartas en mano + respaldo del núcleo). */
export function playableHand(fighter: Fighter): CardInstance[] {
  return [...fighter.hand, ...coreHand()];
}

/** Coste efectivo de una carta para un lado (Zancudas: 1er Replegarse gratis). */
export function effectiveCost(fighter: Fighter, cardId: string): number {
  const def = cardDef(cardId);
  if (
    cardId === 'replegarse' &&
    !fighter.freeRetreatUsed &&
    hasPassive(fighter, 'legs-free-retreat')
  ) {
    return 0;
  }
  return def.cost;
}

/** Busca una instancia jugable por uid (mano o respaldo). */
function findPlayable(fighter: Fighter, uid: string): CardInstance | undefined {
  return playableHand(fighter).find((c) => c.uid === uid);
}

function log(state: DuelState, ev: Omit<DuelEvent, 'round'>): void {
  state.log.push({ round: state.round, ...ev });
}

// ---------------------------------------------------------------------------
// Barajado / robo
// ---------------------------------------------------------------------------

/** Roba hasta `n` cartas al `fighter`, reciclando el descarte si hace falta. */
function drawTo(duel: DuelState, fighter: Fighter, target: number): void {
  while (fighter.hand.length < target) {
    if (fighter.deck.length === 0) {
      if (fighter.discard.length === 0) break; // nada que robar
      const sh = shuffle(fighter.discard, duel.rngState);
      fighter.deck = sh.items;
      fighter.discard = [];
      duel.rngState = sh.state;
      log(duel, {type:'shuffle',side:fighter.side});
    }
    const card = fighter.deck.pop();
    if (card) fighter.hand.push(card);
  }
}

// ---------------------------------------------------------------------------
// Creación del duelo
// ---------------------------------------------------------------------------

export function createDuel(config: DuelConfig): DuelState {
  const a = buildFighter(config.sideA, 'a');
  const b = buildFighter(config.sideB, 'b');

  // Barajado inicial único (pila de robo persistente; recicla descartes al vaciarse).
  let rng = rngSeed(config.seed);
  const sa = shuffle(a.deck, rng);
  a.deck = sa.items;
  rng = sa.state;
  const sb = shuffle(b.deck, rng);
  b.deck = sb.items;
  rng = sb.state;

  const state: DuelState = {
    seed: config.seed,
    rewardPrograms: config.sideA.programs?.slice(),
    rngState: rng,
    round: 0,
    phase: 'upkeep',
    a,
    b,
    aiPattern: config.pattern ?? DEFAULT_PATTERN,
    intention: null,
    resolvingStep: 0,
    winner: null,
    draw: false,
    log: [],
  };

  beginRound(state);
  return state;
}

// ---------------------------------------------------------------------------
// Inicio de ronda (upkeep + intención de la IA)
// ---------------------------------------------------------------------------

function expireAndRecharge(fighter: Fighter): void {
  for (const slot of Object.keys(fighter.pieces) as Slot[]) {
    const p = fighter.pieces[slot];
    if (p.markTtl > 0) {
      p.markTtl -= 1;
      if (p.markTtl <= 0) p.marked = false;
    }
    if (p.disabledTtl > 0) p.disabledTtl -= 1;
    p.shield = 0;
  }
  fighter.immobilized = false;
  fighter.thermalUsed = false;
  fighter.overheatedThisRound = false;
  fighter.sobrecargaUsedThisRound = false;
  fighter.interceptorCooledThisRound = false;
  fighter.mobilityUsedThisRound = false;
  fighter.attacksThisRound = 0;
  fighter.armAttacks = { leftArm: 0, rightArm: 0 };
  addHeat(fighter, -HEAT_COOLDOWN_PER_ROUND);
  fighter.energy = BASE_ENERGY + fighter.storedEnergy;
  fighter.storedEnergy = 0;
  // Reservas → mano.
  fighter.hand.push(...fighter.reserved);
  fighter.reserved = [];
}

function ensureOpening(f:Fighter) {
  const all=[...f.hand,...f.deck];
  if(!all.some(c=>c.sourceModelId==='program')) return;
  const attack=(c:CardInstance)=>!!cardDef(c.cardId).effect?.damage;
  const counts=new Map<string,number>();
  for(const c of all) if(c.sourceModelId==='program' && catalog[c.cardId]) {
    const family=catalog[c.cardId].family;
    counts.set(family,(counts.get(family)??0)+1);
  }
  const family=[...counts].sort((a,b)=>b[1]-a[1])[0]?.[0];
  const signature=(c:CardInstance)=>c.sourceModelId==='program' && catalog[c.cardId]?.family===family;
  function guarantee(wanted:(c:CardInstance)=>boolean,protect:(c:CardInstance)=>boolean) {
    if(f.hand.some(wanted)) return;
    const index=f.deck.findIndex(wanted);
    if(index<0) return;
    const replace=f.hand.findIndex(c=>!protect(c) || f.hand.filter(protect).length>1);
    if(replace<0) return;
    [f.deck[index],f.hand[replace]]=[f.hand[replace],f.deck[index]];
  }
  guarantee(signature,attack);
  guarantee(attack,signature);
}

export function canMulligan(state:DuelState,uid:string) {
  return state.phase==='playerAction' && state.round===1 && (state.mulligans??0)<2 &&
    state.a.deck.length>0 && state.a.hand.some(c=>c.uid===uid) &&
    !state.log.some(e=>e.side==='a' && ['card_played','signal','overclock'].includes(e.type));
}
function mulligan(state:DuelState,uid:string) {
  const a=state.a,index=a.hand.findIndex(c=>c.uid===uid), card=a.hand[index];
  a.hand[index]=a.deck.pop()!;
  a.deck.unshift(card);
  state.mulligans=(state.mulligans??0)+1;
  log(state,{type:'draw',side:'a',text:'Cambias una carta inicial.'});
}

function beginRound(state: DuelState): void {
  state.round += 1;

  expireAndRecharge(state.a);
  drawTo(state, state.a, HAND_SIZE);
  if(state.round===1) ensureOpening(state.a);
  expireAndRecharge(state.b);
  const tactic = prepareTactic(state);
  drawTo(state, state.b, HAND_SIZE + tactic.extraDraw);

  log(state, { type: 'round_start', side: 'a' });
  if (tactic.text) log(state, { type: 'tactic', side: 'b', source: tactic.source, text: tactic.text });
  // Desgaste anti-empate (§4.2.7): desde la ronda 13, daño simultáneo creciente.
  if (state.round >= ATTRITION_START_ROUND) {
    const amount = ATTRITION_BASE + (state.round - ATTRITION_START_ROUND) * ATTRITION_STEP;
    for (const f of [state.a, state.b]) {
      const head = f.pieces.head;
      head.hp = Math.max(0, head.hp - amount);
      if (head.hp <= 0) head.broken = true;
    }
    log(state, {
      type: 'attrition',
      side: 'a',
      damage: amount,
      text: `Desgaste: ${amount} a ambas cabezas.`,
    });
    if (checkDefeat(state)) return;
  }

  // La IA compromete su intención y reserva sus recursos.
  commitAiIntention(state);

  state.phase = 'playerAction';
}

/** La IA (lado B) compromete una secuencia legal y gasta sus recursos. */
function commitAiIntention(state: DuelState): void {
  const b = state.b;
  // Puño paga la defensa antes de anunciar sus ataques. El escudo queda a la vista.
  const guard = b.hand.find(
    (c) => c.cardId === 'guardia' && c.source !== 'core' && !b.pieces[c.source].disabledTtl,
  );
  const brace = b.botId==='liga-yunque' && state.round%2===1 &&
    (state.round===1 || state.log.some(e=>e.round===state.round-1 && e.side==='a' && e.type==='hit' && e.target==='head'));
  if (
    state.aiPattern.id === 'puno'  &&
    roundTactic(state) !== 'Doble martillo' &&
    guard &&
    (b.pieces.head.hp <= 40 || brace) &&
    b.energy >= 1 &&
    state.log.filter((e) => e.side === 'b' && e.cardId === 'guardia').length < 2
  ) {
    b.energy -= cardDef(guard.cardId).cost;
    b.hand = b.hand.filter((c) => c.uid !== guard.uid);
    b.discard.push(guard);
    resolveNonDamageCard(state, b, state.a, cardDef(guard.cardId), 'head');
    log(state, {
      type: 'card_played',
      side: 'b',
      cardId: 'guardia',
      text: b.name + ' protege la cabeza con Guardia.',
    });
  }
  const intention = decideIntention(b, state.a, state.aiPattern,state.round);
  state.intention = intention;
  state.resolvingStep = 0;

  // Reserva recursos: descuenta energía y mueve las cartas comprometidas al descarte.
  const consumed = new Set<string>();
  for (const step of intention.steps) {
    const inst = b.hand.find(
      (c) => !consumed.has(c.uid) && c.cardId === step.cardId && c.source === step.source,
    );
    if (inst) {
      consumed.add(inst.uid);
      b.hand = b.hand.filter((c) => c.uid !== inst.uid);
      b.discard.push(inst);
    }
    b.energy -= cardDef(step.cardId).cost;
  }
  b.energy = Math.max(0, b.energy);

  log(state, {
    type: 'intent_committed',
    side: 'b',
    text:
      intention.steps.map((s) => `${cardDef(s.cardId).name}→${targetLabel(s.target)}`).join(', ') ||
      'sin amenaza',
  });
}

function targetLabel(slot?: Slot): string {
  const labels: Record<Slot, string> = {
    head: 'cabeza',
    torso: 'torso',
    leftArm: 'brazo izq.',
    rightArm: 'brazo der.',
    legs: 'piernas',
  };
  return slot ? labels[slot] : '—';
}

// ---------------------------------------------------------------------------
// Resolución de una carta (compartida por jugador, overclock y pasos de IA)
// ---------------------------------------------------------------------------

/** Modificador que una reacción aplica a un impacto entrante. */
interface IncomingMod {
  canceled: boolean;
  reduceBy: number;
  absorb: number;
}

/**
 * Resuelve el DAÑO de una carta atacante del `attacker` sobre `defender[target]`.
 * Aplica modificadores ofensivos (computeDirectDamage), la reacción (si la hay),
 * el reparto por cobertura y la armadura/escudo/integridad. Muta ambos fighters.
 */
function resolveDamageCard(
  state: DuelState,
  attacker: Fighter,
  defender: Fighter,
  def: CardDef,
  sourceSlot: Slot | 'core',
  target: Slot,
  mod: IncomingMod | null,
): void {
  const targetPiece = defender.pieces[target];
  if (!targetPiece) return;

  const { damage, extraSelfHeat, extraRivalHeat, hardware } = computeDirectDamage(
    attacker,
    defender,
    def,
    sourceSlot,
    targetPiece,
  );
  if (extraSelfHeat) addHeat(attacker, extraSelfHeat);
  if (extraRivalHeat) addHeat(defender, extraRivalHeat);

  // Contadores de ataque (para pasivas): se incrementan TRAS leer el estado previo.
  attacker.attacksThisRound += 1;
  if (sourceSlot === 'leftArm' || sourceSlot === 'rightArm') {
    attacker.armAttacks[sourceSlot] += 1;
  }

  let dmg = damage;
  if (mod) {
    if (mod.canceled) {
      log(state, {
        type: 'cancel',
        side: defender.side,
        cardId: def.id,
        text: `${def.name} cancelado por reacción.`,
      });
      return;
    }
    dmg = Math.max(0, dmg - mod.reduceBy - mod.absorb);
  }

  for (const bonus of hardware) log(state,{type:'passive',side:attacker.side,source:sourceSlot,
    cardId:def.id,text:signatureLabel(bonus.id)+' · +'+bonus.damage+' daño'});

  // Marca: el próximo impacto directo reduce cobertura y consume la marca.
  const bypassCoverage = targetPiece.marked;
  if (bypassCoverage && hasPassive(attacker,'mantis-hunt')) {
    drawTo(state, attacker, attacker.hand.length + 1);
    log(state,{type:'passive',side:attacker.side,text:signatureLabel('mantis-hunt')+' · Roba 1 por marca'});
  }
  if (targetPiece.marked) {
    targetPiece.marked = false;
    targetPiece.markTtl = 0;
  }

  const ignoreArmor = !!def.effect?.ignoreArmor;
  const guard = attacker.side === 'a' ? guardSource(state) : undefined;
  if (guard && target === 'head' && def.cost >= 2) {
    state.guardRound = state.round;
    const blocked = Math.min(GUARD_REDUCTION, dmg);
    dmg -= blocked;
    log(state, {
      side: 'b',
      type: 'guard',
      source: guard,
      text: 'Cobertura de ' + targetLabel(guard) + ': bloquea ' + blocked + '.',
    });
  }
  const pierced = def.id === 'ignicion' && ignoreArmor;
  const shield = targetPiece.shield;
  if (pierced) targetPiece.shield = 0;
  const breach = attacker.side === 'a' && target === 'leftArm' && activeTactic(state)?.source === 'leftArm';
  const outcome = dealDamage(defender, target, dmg, ignoreArmor, bypassCoverage);
  if (breach && outcome.targetDamage > 0) breachCoraza(state);
  if (pierced && !targetPiece.broken) targetPiece.shield = shield;

  log(state, {
    type: 'hit',
    side: attacker.side,
    cardId: def.id,
    source: sourceSlot,
    target,
    damage: outcome.targetDamage,
    redirected: outcome.redirected || undefined,
    text: `${def.name}: ${outcome.targetDamage} a ${targetLabel(target)}${
      outcome.covered ? ` (${outcome.redirected} al torso)` : ''
    }.`,
  });
  if (guard && sourceSlot !== 'core' && target === guard && outcome.targetDamage > 0) {
    state.guardRound = state.round;
    defender.pieces.head.marked = true;
    defender.pieces.head.markTtl = 2;
    log(state, {
      side: 'a',
      type: 'guard',
      source: guard,
      text: 'Guardia abierta. Cabeza marcada.',
    });
  }
  if (outcome.covered) {
    log(state, { type: 'coverage', side: defender.side, target, redirected: outcome.redirected });
  }
  for (const slot of outcome.broken) {
    onPieceBroken(state, defender, slot);
  }
}

/** Aplica los efectos no-daño de una carta (muta; mueve cartas por robo/descarte). */
function resolveNonDamageCard(
  state: DuelState,
  attacker: Fighter,
  defender: Fighter,
  def: CardDef,
  chosenTarget: Slot | undefined,
): void {
  if (!def.effect) return;
  const out = applyNonDamage(attacker, defender, def.effect, chosenTarget);

  if (out.marked)
    log(state, {
      type: 'mark',
      side: defender.side,
      target: out.marked,
      text: `Marca en ${targetLabel(out.marked)}.`,
    });
  if (out.immobilized)
    log(state, { type: 'immobilize', side: defender.side, text: 'Inmovilizado esta ronda.' });
  if (out.disabled)
    log(state, {
      type: 'disable',
      side: defender.side,
      target: out.disabled,
      text: `${targetLabel(out.disabled)} desactivado 2 rondas.`,
    });

  // Robo y descarte (mueven cartas de zona; el robo puede reciclar el descarte).
  if (out.draw > 0) {
    drawTo(state, attacker, attacker.hand.length + out.draw);
    log(state, { type: 'draw', side: attacker.side, text: `Roba ${out.draw}.` });
  }
  if (out.discard > 0) autoDiscard(attacker, out.discard);
}

/** Descarta `n` cartas de la mano de forma determinista (coste desc; empate por índice). */
function autoDiscard(fighter: Fighter, n: number): void {
  for (let k = 0; k < n && fighter.hand.length > 0; k++) {
    let worst = 0;
    for (let i = 1; i < fighter.hand.length; i++) {
      if (cardDef(fighter.hand[i].cardId).cost > cardDef(fighter.hand[worst].cardId).cost) {
        worst = i;
      }
    }
    const [card] = fighter.hand.splice(worst, 1);
    fighter.discard.push(card);
  }
}

/** Marca una pieza como rota: retira sus cartas de TODAS las zonas (§4.1). */
function onPieceBroken(state: DuelState, fighter: Fighter, slot: Slot): void {
  log(state, {
    type: 'piece_broken',
    side: fighter.side,
    target: slot,
    text: `${targetLabel(slot)} rota.`,
  });
  removeCardsOfSource(fighter, slot);
  if ((slot === 'leftArm' || slot === 'rightArm') && hasPassive(fighter,'shell-salvage')) {
    fighter.pieces.head.shield += 12;
    log(state,{type:'passive',side:fighter.side,text:signatureLabel('shell-salvage')+' · +12 escudo de cabeza'});
  }
  // Las amenazas pendientes de esa fuente se cancelan al revalidar en la resolución.
}

/** ¿La cabeza de algún lado cayó? Fija winner/draw/phase. Devuelve true si terminó. */
function checkDefeat(state: DuelState): boolean {
  const aDead = state.a.pieces.head.hp <= 0;
  const bDead = state.b.pieces.head.hp <= 0;
  if (!aDead && !bDead) return false;
  state.a.defeated = aDead;
  state.b.defeated = bDead;
  if (aDead && bDead) {
    state.draw = true;
    state.winner = null;
    log(state, { type: 'defeat', side: 'a', text: 'Doble KO: empate.' });
  } else {
    state.winner = aDead ? 'b' : 'a';
    log(state, {
      type: 'defeat',
      side: aDead ? 'a' : 'b',
      text: `${aDead ? state.a.name : state.b.name} cae.`,
    });
  }
  state.phase = 'finished';
  return true;
}

/** Tras aplicar calor, marca apagado si cruzó 100 (corta acciones/reacciones). */
function checkOverheat(state: DuelState, fighter: Fighter): void {
  if (fighter.heat >= 100 && !fighter.overheatedThisRound) {
    if (fighter.fuse) {
      fighter.fuse = false;
      fighter.heat = 40;
      log(state, { side: fighter.side, type: 'heat', text: 'Fusible activado · 40 calor' });
      return;
    }
    fighter.pieces.head.hp = Math.max(0, fighter.pieces.head.hp - 12);
    fighter.overheatedThisRound = true;
    log(state, {
      type: 'overheat_shutdown',
      side: fighter.side,
      text: 'Fusión: −12 a la cabeza y apagado.',
    });
  }
}

// ---------------------------------------------------------------------------
// Entradas interactivas
// ---------------------------------------------------------------------------

function validPlay(state: DuelState, input: Extract<DuelInput,{kind:'play'|'overclock'}>) {
  const {uid,side,kind,target} = input;
  if (side !== 'a' || !canPlayCard(state,uid,kind === 'overclock').ok) return false;
  const card = findPlayable(state.a,uid)!;
  return !cardDef(card.cardId).needsTarget || (target && legalTargets(state,uid).includes(target));
}

/**
 * Transición PURA: clona el estado, aplica la entrada y devuelve el nuevo estado.
 * Entradas ilegales devuelven el mismo estado sin cambios (la UI valida antes).
 */
export function applyInput(state: DuelState, input: DuelInput): DuelState {
  if (state.phase === 'finished') return state;
  if ((input.kind === 'play' || input.kind === 'overclock') && !validPlay(state,input)) return state;
  const ns = clone(state);
  switch (input.kind) {
    case 'mulligan':
      if(!canMulligan(state,input.uid)) return state;
      mulligan(ns,input.uid);
      break;
    case 'prepare':
      if (!canPrepareReaction(state,input.uid).ok) return state;
      prepareReaction(ns,input.uid);
      break;
    case 'finishTurn':
      if (ns.phase !== 'playerAction') return state;
      finishTurn(ns,input.uids);
      break;
    case 'reserve': {
      const plan = planReaction(state,input.uid);
      if (!plan) return state;
      react(plan.window,input.uid);
      return plan.window;
    }
    case 'signal':
      if (!callSignal(ns, input.uid)) return state;
      break;
    case 'play':
      playCard(ns, input.uid, input.target, false);
      break;
    case 'overclock':
      overclock(ns, input.uid, input.target);
      break;
    case 'pass':
      if (input.side === 'a') dispatchPass(ns);
      break;
    case 'react':
      react(ns, input.uid);
      break;
    case 'keep':
      keepCards(ns, input.uids);
      break;
    default:
      return state;
  }
  return ns;
}

/** El jugador (lado A) juega una carta durante playerAction. */
function playCard(state: DuelState, uid: string, target: Slot | undefined, free: boolean): void {
  const a = state.a;
  const inst = findPlayable(a, uid)!;
  const def = cardDef(inst.cardId);
  const cost = free ? 0 : effectiveCost(a, inst.cardId);
  // Pago y consumo de zona.
  if (!free) a.energy -= cost;
  if (inst.cardId === 'replegarse' && cost === 0) a.freeRetreatUsed = true;
  const physical = a.hand.some((c) => c.uid === uid);
  if (physical) a.hand = a.hand.filter((c) => c.uid !== uid);
  if (def.mobility) a.mobilityUsedThisRound = true;

  log(state, {
    type: 'card_played',
    side: 'a',
    cardId: def.id,
    source: inst.source,
    target,
    text: `Juegas ${def.name}.`,
  });

  if (def.id === 'despiece' && target) {
    a.pieces[target].hp = 0;
    a.pieces[target].broken = true;
    onPieceBroken(state, a, target);
  }
  const broken = Object.values(a.pieces).filter((p) => p.broken).length;
  const head = a.pieces.head;
  const exile = (a.exile ??= []);
  const effect = { ...def.effect };
  const heat = a.heat;
  switch (def.id) {
    case 'piston':
      effect.damage = (def.effect?.damage ?? 0) + 3 * Math.floor(heat / 20);
      break;
    case 'frecuencia':
      effect.damage = 12 + Math.floor(heat / 4);
      break;
    case 'latido':
      effect.damage = Math.floor(heat * 0.6);
      break;
    case 'ignicion':
      if (heat >= 90) effect.ignoreArmor = true;
      break;
    case 'fusible':
      a.fuse = true;
      break;
    case 'liquida':
      head.shield += Math.max(0, Math.floor((heat - 50) / 2));
      a.heat = Math.min(50, heat);
      break;
    case 'ariete':
      effect.damage = 8 + Math.min(12, Math.floor(head.shield / 2));
      break;
    case 'asedio':
      if (head.shield) effect.damage = 24;
      break;
    case 'fortin':
      for (const p of Object.values(a.pieces)) if (!p.broken) p.shield += 8;
      break;
    case 'rebote':
      head.shield += 6;
      break;
    case 'catapulta':
      effect.damage = 16 + Math.min(24, head.shield);
      head.shield = 0;
      break;
    case 'metralla':
      effect.damage = 9 + 3 * broken;
      break;
    case 'vertedero':
      effect.damage = 20 + 6 * broken;
      break;
    case 'reciclaje':
      if (broken) effect.energyGain = 1;
      break;
    case 'iman':
      effect.damage = 7 + Math.min(9, exile.length);
      break;
    case 'retales':
      head.shield += RETALES.base + RETALES.perBroken * broken;
      break;
    case 'grua': {
      const last = a.discard.pop();
      if (last) {
        a.hand.push(last);
        log(state,{type:'recover',side:'a',recoveredUid:last.uid});
      }
      break;
    }
    case 'compactar': {
      const scrap = a.discard.splice(-3);
      exile.push(...scrap);
      effect.damage = 7 + 3 * scrap.length;
      break;
    }
    case 'fundicion':
      effect.damage = 16 + Math.min(18, 2 * exile.length);
      break;
  }
  applyCardBody(state, a, state.b, { ...def, effect }, inst.source, target);
  if (
    def.id === 'arco' &&
    heat >= 70 &&
    target &&
    !state.b.pieces[target].broken &&
    state.b.pieces.head.hp > 0
  )
    applyCardBody(state, a, state.b, def, inst.source, target);
  if (heat < 70 && a.heat >= 70 && a.heat < 100 && !a.thermalUsed && hasPassive(a,'thermal-cycle')) {
    a.energy++;
    a.thermalUsed = true;
    log(state,{type:'heat',side:a.side,text:'Reactor · +1 energía'});
  }
  if (physical) (def.exhaust ? exile : a.discard).push(inst);

  if (checkDefeat(state)) return;
  checkOverheat(state, a);
  checkDefeat(state);
}

/** Aplica el cuerpo de una carta (daño + no-daño) según su definición. */
function applyCardBody(
  state: DuelState,
  attacker: Fighter,
  defender: Fighter,
  def: CardDef,
  source: Slot | 'core',
  target: Slot | undefined,
): void {
  const effect = def.effect;
  if (effect?.damage != null) {
    const tgt: Slot = target ?? 'head';
    resolveDamageCard(state, attacker, defender, def, source, tgt, null);
    // Efectos secundarios de una carta de ataque (calor/enfriar rival etc.).
    resolveSideEffects(attacker, defender, def);
    checkOverheat(state, defender);
  } else if (effect) {
    resolveNonDamageCard(state, attacker, defender, def, target);
    if (def.id === 'sobrecarga') attacker.sobrecargaUsedThisRound = true;
    checkOverheat(state, attacker);
  }
}

/** Calor/enfriar que acompañan a una carta de DAÑO (selfHeat/rivalHeat/cool). */
function resolveSideEffects(attacker: Fighter, defender: Fighter, def: CardDef): void {
  const e = def.effect;
  if (!e) return;
  if (e.selfHeat) addHeat(attacker, e.selfHeat);
  if (e.selfCool) addHeat(attacker, -e.selfCool);
  if (e.rivalHeat) addHeat(defender, e.rivalHeat);
  if (e.rivalCool) addHeat(defender, -e.rivalCool);
}

/** Overclock (§4.3): a 80–99, 1 vez por duelo, ejecuta una carta coste ≤2 gratis +15 calor. */
function overclock(state: DuelState, uid: string, target: Slot | undefined): void {
  const a = state.a;
  const def = cardDef(findPlayable(a, uid)!.cardId);
  a.overclockUsed = true;
  log(state, {
    type: 'overclock',
    side: 'a',
    cardId: def.id,
    text: `Overclock: ${def.name} gratis.`,
  });
  playCard(state, uid, target, true);
  // +15 calor tras resolver (puede provocar apagado). Solo si el duelo sigue vivo.
  if (!state.a.defeated && !state.b.defeated) {
    addHeat(a, OVERCLOCK_HEAT_ADD);
    checkOverheat(state, a);
    checkDefeat(state);
  }
}

// Compute the same first compatible window for preview and execution.
// Only a confirmed reservation lets earlier threats through.
export function planReaction(state:DuelState, uid:string) {
  if (state.phase !== 'playerAction') return;
  const window = clone(state);
  passAction(window,'a');
  while (window.phase === 'reactionWindow') {
    if (legalReactions(window).some(c=>c.uid === uid)) {
      const threat = currentThreat(window);
      if (threat) return {window, threat};
    }
    passReaction(window);
  }
}

/** El jugador pasa: cede la acción y comienza la resolución de la intención rival. */
function finishTurn(state:DuelState,uids:string[]) {
  passAction(state,'a');
  while(state.phase==='reactionWindow') passReaction(state);
  if(state.phase==='endRound') keepCards(state,uids);
}

function passAction(state: DuelState, side: Side): void {
  if (side !== 'a') return;
  if (state.phase !== 'playerAction') return;
  state.resolvingStep = 0;
  state.phase = 'reactionWindow';
  advanceResolution(state);
}

/**
 * Avanza la resolución de la intención de la IA desde `resolvingStep`. Revalida
 * cada paso; si el jugador tiene una reacción legal, se DETIENE (reactionWindow);
 * si no, resuelve el paso sin modal y continúa. Al agotar los pasos → endRound.
 */
function advanceResolution(state: DuelState): void {
  const intention = state.intention;
  if (!intention) {
    toEndRound(state);
    return;
  }
  while (state.resolvingStep < intention.steps.length) {
    const step = intention.steps[state.resolvingStep];
    if (step.resolved) {
      state.resolvingStep += 1;
      continue;
    }
    // La IA apagada corta sus pasos restantes.
    if (state.b.overheatedThisRound) {
      step.resolved = true;
      step.canceled = true;
      log(state, {
        type: 'cancel',
        side: 'b',
        cardId: step.cardId,
        text: `${cardDef(step.cardId).name} cortado por apagado.`,
      });
      state.resolvingStep += 1;
      continue;
    }
    // Revalidar fuente (rota/desactivada) y objetivo (roto).
    const invalid = stepInvalid(state, step);
    if (invalid) {
      step.resolved = true;
      step.canceled = true;
      log(state, {
        type: 'cancel',
        side: 'b',
        cardId: step.cardId,
        source: step.source,
        text: `Amenaza cancelada: ${invalid}.`,
      });
      state.resolvingStep += 1;
      continue;
    }
    const prepared = state.a.prepared?.find(c => reactionCompatible(state,c,step));
    if (prepared) {
      state.a.prepared = state.a.prepared!.filter(c=>c.uid!==prepared.uid);
      state.a.discard.push(prepared);
      resolveReaction(state,step,prepared);
      state.resolvingStep += 1;
      if (checkDefeat(state)) return;
      continue;
    }
    // ¿El jugador tiene una reacción legal ante esta amenaza? → ventana interactiva.
    if (legalReactions(state).length > 0) {
      state.phase = 'reactionWindow';
      return; // espera input 'react' o 'pass'
    }
    // Sin reacción posible: resuelve sin modal.
    resolveThreatStep(state, step, null);
    state.resolvingStep += 1;
    if (checkDefeat(state)) return;
  }
  toEndRound(state);
}

/** Devuelve un motivo si el paso de intención es inválido (o null si es legal). */
export function stepInvalid(state: DuelState, step: IntentionStep): string | null {
  if (state.b.overheatedThisRound) return 'apagado';
  if (state.b.immobilized && cardDef(step.cardId).mobility) return 'inmovilizado';
  if (step.source !== 'core') {
    const src = state.b.pieces[step.source];
    if (!src || src.broken) return 'fuente rota';
    if (src.disabledTtl > 0) return 'fuente desactivada';
  }
  if (step.target) {
    const tgt = state.a.pieces[step.target];
    if (!tgt || tgt.broken) return 'objetivo ya roto';
  }
  return null;
}

/** Preparation legality is about resources and hardware, not whether it will help. */
export function canPrepareReaction(state:DuelState,uid:string): {ok:boolean;reason?:string;energyShort?:boolean} {
  const a=state.a, inst=a.hand.find(c=>c.uid===uid);
  if(state.phase!=='playerAction' || a.overheatedThisRound || !inst || !cardDef(inst.cardId).reaction)
    return {ok:false,reason:'Preparación no disponible'};
  if(effectiveCost(a,inst.cardId)>a.energy) return {ok:false,reason:'Falta energía',energyShort:true};
  if(!reactionSourceReady(a,inst)) return {ok:false,reason:'Fuente no disponible'};
  return {ok:true};
}
function reactionSourceReady(a:Fighter,inst:CardInstance) {
  const def=cardDef(inst.cardId);
  return !a.overheatedThisRound && !(def.mobility && a.immobilized) &&
    (inst.source==='core' || (!a.pieces[inst.source].broken && a.pieces[inst.source].disabledTtl===0));
}
function prepareReaction(state:DuelState,uid:string) {
  const a=state.a, inst=a.hand.find(c=>c.uid===uid)!;
  a.energy-=effectiveCost(a,inst.cardId);
  a.hand=a.hand.filter(c=>c.uid!==uid);
  (a.prepared??=[]).push(inst);
  log(state,{type:'card_played',side:'a',source:inst.source,cardId:inst.cardId,text:'Preparas '+cardDef(inst.cardId).name+'.'});
}
function reactionCompatible(state:DuelState,inst:CardInstance,step:IntentionStep) {
  const r=cardDef(inst.cardId).reaction, threat=cardDef(step.cardId);
  if(!r || !reactionSourceReady(state.a,inst)) return false;
  if(r.cancels) return threat.tags.includes(r.cancels);
  if(r.meleeOnly) return threat.tags.includes('melee');
  return r.absorb != null && threat.effect?.damage != null;
}
export function legalReactions(state:DuelState):CardInstance[] {
  const step=state.intention?.steps[state.resolvingStep];
  return step ? state.a.hand.filter(c=>effectiveCost(state.a,c.cardId)<=state.a.energy && reactionCompatible(state,c,step)) : [];
}

/** El jugador reacciona ante la amenaza actual con la carta `uid`. */
function react(state: DuelState, uid: string): void {
  if (state.phase !== 'reactionWindow') return;
  const intention = state.intention;
  if (!intention) return;
  const step = intention.steps[state.resolvingStep];
  if (!step) return;
  const a = state.a;
  const legal = legalReactions(state).find((c) => c.uid === uid);
  if (!legal) return;
  // Pago y consumo.
  a.energy -= effectiveCost(a, legal.cardId);
  if (legal.source !== 'core') {
    a.hand = a.hand.filter((c) => c.uid !== legal.uid);
    a.discard.push(legal);
  }
  resolveReaction(state,step,legal);
  state.resolvingStep += 1;
  if (checkDefeat(state)) return;
  advanceResolution(state);
}

function resolveReaction(state:DuelState,step:IntentionStep,legal:CardInstance) {
  const a=state.a, def=cardDef(legal.cardId), r=def.reaction!;
  if (def.mobility) a.mobilityUsedThisRound = true;

  const threat = cardDef(step.cardId);
  const canceled = !!r.cancels && threat.tags.includes(r.cancels);
  const mod: IncomingMod = {
    canceled,
    reduceBy: r.reduce ?? 0,
    absorb: r.absorb ?? 0,
  };

  log(state, { type: 'reaction', side: 'a', source: legal.source, cardId: def.id, text: `Reaccionas: ${def.name}.` });

  // Pasivas de reacción.
  if (canceled) {
    // Interceptor: al cancelar una amenaza, enfría 10 (1/ronda).
    if (
      legal.source !== 'core' &&
      a.pieces[legal.source]?.passive === 'interceptor-cool' &&
      !a.interceptorCooledThisRound
    ) {
      addHeat(a, -10);
      a.interceptorCooledThisRound = true;
    }
    // Hoja: tras esquivar, el próximo Corte del duelo +5.
    if (def.id === 'esquivar' && hasPassive(a, 'blade-evade-bonus')) {
      a.bladeBonusReady = true;
    }
  }

  // Resuelve el paso con el modificador de reacción.
  resolveThreatStep(state, step, { mod, reactionDef: def, reactionSource: legal.source });

}

/** Pasa la reacción ante la amenaza actual (resuelve sin reacción). */
function passReaction(state: DuelState): void {
  const intention = state.intention;
  if (!intention) {
    toEndRound(state);
    return;
  }
  const step = intention.steps[state.resolvingStep];
  if (step) {
    resolveThreatStep(state, step, null);
    state.resolvingStep += 1;
    if (checkDefeat(state)) return;
  }
  advanceResolution(state);
}

/** Resuelve un paso de amenaza de la IA (ataque), con reacción opcional. */
function resolveThreatStep(
  state: DuelState,
  step: IntentionStep,
  reaction: { mod: IncomingMod; reactionDef: CardDef; reactionSource: Slot | 'core' } | null,
): void {
  step.resolved = true;
  const def = cardDef(step.cardId);
  const target: Slot = step.target ?? 'head';

  if (def.effect?.damage != null) {
    resolveDamageCard(state, state.b, state.a, def, step.source, target, reaction?.mod ?? null);
    resolveSideEffects(state.b, state.a, def);
    checkOverheat(state, state.a);
    if (state.a.pieces.head.hp > 0) checkOverheat(state, state.b);
    // Reflejo de la reacción a la FUENTE (no se re-refleja).
    if (reaction && !reaction.mod.canceled) {
      const r = reaction.reactionDef.reaction!;
      const absorbed = reaction.mod.absorb > 0;
      const reflectDmg = (absorbed ? (r.reflect ?? 0) : 0) + (r.damageToSource ?? 0);
      if (reflectDmg > 0 && step.source !== 'core') {
        const broke = reflectToSource(state.b.pieces[step.source], reflectDmg);
        log(state, { type: 'reaction', side: 'a', text: `Reflejo: ${reflectDmg} a la fuente.` });
        if (broke) onPieceBroken(state, state.b, step.source);
      }
    }
  } else if (def.effect) {
    // Amenaza no-daño (p.ej. Sujetar): se aplica salvo que la reacción la cancele.
    if (!reaction?.mod.canceled) {
      resolveNonDamageCard(state, state.b, state.a, def, step.target);
    }
  }
}

// ---------------------------------------------------------------------------
// Cierre de ronda
// ---------------------------------------------------------------------------

function toEndRound(state: DuelState): void {
  state.phase = 'endRound';
  for(const c of state.a.prepared ?? []) {
    state.a.discard.push(c);
    log(state,{type:'card_played',side:'a',cardId:c.cardId,text:cardDef(c.cardId).name+' expira sin efecto.'});
  }
  state.a.prepared=[];
  // La IA conserva 0 cartas (su mano va al descarte en el cierre).
}

/** El jugador conserva ≤2 cartas; cierra la ronda y arranca la siguiente. */
function keepCards(state: DuelState, uids: string[]): void {
  if (state.phase !== 'endRound') return;
  const a = state.a;
  const chosen = [...new Set(uids)].slice(0, MAX_KEEP);
  const kept: CardInstance[] = [];
  for (const uid of chosen) {
    const inst = a.hand.find((c) => c.uid === uid);
    if (inst) kept.push(inst);
  }
  const keptUids = new Set(kept.map((c) => c.uid));
  a.discard.push(...a.hand.filter((c) => !keptUids.has(c.uid)));
  a.hand = [];
  a.reserved = kept;
  if (kept.length) log(state, { type: 'keep', side: 'a', text: `Conservas ${kept.length}.` });

  closeRound(state);
}

/** Aplica efectos de cierre a ambos lados y arranca la próxima ronda. */
function closeRound(state: DuelState): void {
  // La IA descarta su mano (conserva 0).
  state.b.discard.push(...state.b.hand);
  state.b.hand = [];
  state.b.reserved = [];

  for (const f of [state.a, state.b]) {
    // Reactor: guarda hasta 1 energía sin usar para la próxima ronda.
    if (hasPassive(f, 'reactor-store-energy') && f.energy > 0) {
      f.storedEnergy = Math.min(REACTOR_STORE_MAX, f.energy);
    }
    // El daño térmico atraviesa la defensa.
    if (f.heat >= 90 && f.heat <= 99) {
      const piece = f.pieces.head;
      piece.hp = Math.max(0, piece.hp - CLOSE_HEAT_PENALTY);
      if (piece.hp <= 0) piece.broken = true;
      log(state, {
        type: 'heat',
        side: f.side,
        text: `Cierre caliente: −${CLOSE_HEAT_PENALTY} integridad.`,
      });
    }
    // Apagado: vuelve a 40 al cierre.
    if (f.overheatedThisRound) f.heat = OVERHEAT_RESET;
    // La energía restante expira (salvo lo guardado por el reactor).
    f.energy = 0;
  }

  log(state, { type: 'round_end', side: 'a' });
  if (checkDefeat(state)) return;
  if (state.round >= MAX_ROUNDS) {
    state.phase = 'finished';
    state.winner = null;
    return;
  }
  // Limpia la intención previa y arranca la próxima ronda.
  state.intention = null;
  state.resolvingStep = 0;
  beginRound(state);
}

// ---------------------------------------------------------------------------
// Selectores / vistas (para la UI; puros)
// ---------------------------------------------------------------------------

/** Amenaza actual en resolución (reactionWindow), o null. */
export function currentThreat(state: DuelState): IntentionStep | null {
  if (state.phase !== 'reactionWindow' || !state.intention) return null;
  return state.intention.steps[state.resolvingStep] ?? null;
}

/** HP final por pieza de cada lado (snapshot). */
export function finalHp(state: DuelState): Record<Side, Record<Slot, number>> {
  const snap = (f: Fighter) =>
    Object.fromEntries((Object.keys(f.pieces) as Slot[]).map((s) => [s, f.pieces[s].hp])) as Record<
      Slot,
      number
    >;
  return { a: snap(state.a), b: snap(state.b) };
}

/** ¿Puede el jugador jugar esta carta ahora? (para deshabilitar con razón en la UI). */
export function overclockReady({a,phase}: DuelState) {
  return phase === 'playerAction' && !a.overheatedThisRound && !a.overclockUsed && a.heat >= 80 && a.heat < 100;
}

export function canPlayCard(state: DuelState, uid: string, boost = false): { ok: boolean; reason?: string; energyShort?: boolean } {
  if (state.phase !== 'playerAction') return { ok: false, reason: 'No es tu fase de acción' };
  const a = state.a;
  if (a.overheatedThisRound) return { ok: false, reason: 'Apagado por calor' };
  const inst = findPlayable(a, uid);
  if (!inst) return { ok: false, reason: 'Carta no disponible' };
  const def = cardDef(inst.cardId);
  if (def.tags.includes('reaction')) return { ok: false, reason: 'Solo como reacción' };
  if (def.id === 'sobrecarga' && a.sobrecargaUsedThisRound)
    return { ok: false, reason: 'Sobrecarga ya usada esta ronda' };
  if (def.id === 'despiece' && !legalTargets(state, uid).length)
    return { ok: false, reason: 'Sin brazos' };
  if (boost) return overclockReady(state) && def.cost <= OVERCLOCK_MAX_COST
    ? {ok:true} : {ok:false,reason:'Overclock no disponible'};
  const cost = effectiveCost(a, inst.cardId);
  if (cost > a.energy) return { ok: false, energyShort:true, reason: `Falta energía (${cost})` };
  return { ok: true };
}

/** Objetivos legales de una carta del jugador (piezas no rotas del lado correspondiente). */
export function legalTargets(state: DuelState, uid: string): Slot[] {
  const a = state.a;
  const inst = findPlayable(a, uid);
  if (!inst) return [];
  const def = cardDef(inst.cardId);
  if (def.id === 'despiece')
    return (['leftArm', 'rightArm'] as Slot[]).filter((s) => !a.pieces[s].broken);
  if (!def.needsTarget) return [];
  const side = def.selfTarget ? state.a : state.b;
  return (Object.keys(side.pieces) as Slot[]).filter((s) => !side.pieces[s].broken);
}

/** Despacho de `pass` según la fase (acción, reacción o cierre sin conservar). */
function dispatchPass(state: DuelState): void {
  if (state.phase === 'playerAction') passAction(state, 'a');
  else if (state.phase === 'reactionWindow') passReaction(state);
  else if (state.phase === 'endRound') keepCards(state, []);
}
