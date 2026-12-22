// duelo/ai.ts — Intención del rival (NUCLEO_PLAN §4.2 paso 2 y §7).
//
// La IA COMPROMETE una secuencia legal con sus cartas y recursos, y la PUBLICA
// (fuente, objetivo, orden, daño previsto). No consulta elecciones futuras ni la
// mano oculta del jugador. Determinista: no consume RNG; los desempates son por
// orden estable. Cada rival tiene un `AiPattern` que modula prioridad y objetivo.

import { tracksHeat } from './thermal';
import type { Slot } from '../shared';
import type { AiPattern, CardInstance, Fighter, Intention, IntentionStep } from './types';
import { cardDef } from './cards';
import { computeDirectDamage, dealDamage } from './resolve';

export type { AiPattern };

/** Patrón por defecto: agresivo, presiona la cabeza. */
export const DEFAULT_PATTERN: AiPattern = {
  id: 'default',
  focus: 'head',
  prefer: [],
};

/** Slots de brazo del jugador, no rotos, ordenados por HP ascendente (más frágil primero). */
function vulnerableArms(defender: Fighter): Slot[] {
  return (['leftArm', 'rightArm'] as const)
    .map((slot) => defender.pieces[slot])
    .filter((p) => p && !p.broken)
    .sort((a, b) => a.hp - b.hp)
    .map((p) => p.slot);
}

/** Elige el objetivo de un ataque según el foco del patrón. */
function chooseTarget(defender: Fighter, focus: AiPattern['focus']): Slot {
  const arms = vulnerableArms(defender);
  if (focus === 'arm' && arms.length > 0) return arms[0];
  // Puño remata componentes que ya puede romper en un solo golpe.
  if (focus === 'mixed' && arms.length && defender.pieces[arms[0]].hp <= 24) return arms[0];
  // Por defecto, o si no hay brazos: apunta a la cabeza (condición de derrota).
  return 'head';
}

/** League policies read the current board, never the player's hidden hand. */
function leagueTarget(attacker:Fighter, defender:Fighter, pattern:AiPattern, round:number):Slot {
  const arms=vulnerableArms(defender), p=defender.pieces;
  if(attacker.botId==='liga-remache') {
    // Dismantle one weapon, then exploit the exposed pilot.
    return arms.length===2 && p.head.hp>15 ? arms[0] : 'head';
  }
  if(attacker.botId==='liga-yunque') {
    // Hammer goes through the torso while it is shielding a healthy head.
    return round%2===0 && !p.torso.broken && p.head.hp>22 ? 'torso' : 'head';
  }
  if (thermalFinal(attacker, pattern)) {
    return tracksHeat(attacker, defender) && !p.torso.broken && p.head.hp > 18 ? 'torso' : 'head';
  }
  if(attacker.botId==='liga-final' && pattern.id==='puno' && arms.length && p.head.shield>=12) return arms[0];
  return chooseTarget(defender,pattern.focus);
}

function thermalFinal(attacker: Fighter, pattern: AiPattern) {
  return attacker.botId === 'liga-final' && pattern.id === 'fantasma';
}

// La marca solo reduce cobertura en la cabeza. Nunca desplazar un ataque por ella.
function spareMark(attacks: CardInstance[], energy: number, target: Slot, defender: Fighter) {
  if (target !== 'head' || defender.pieces.head.marked || defender.pieces.torso.broken) return false;
  let remaining = energy;
  for (const attack of attacks) {
    const cost = cardDef(attack.cardId).cost;
    if (cost <= remaining) remaining -= cost;
  }
  return remaining >= cardDef('marcar').cost;
}

/** ¿La carta es un ataque (inflige daño)? */
export function isAttackCard(cardId: string): boolean {
  const def = cardDef(cardId);
  return !!def.effect && def.effect.damage != null;
}

/**
 * Ordena las cartas atacantes de la mano por preferencia del patrón y coste desc.
 * Determinista: sin RNG; empates por índice de mano.
 */
function orderedAttacks(hand: CardInstance[], pattern: AiPattern): CardInstance[] {
  return hand
    .map((card, idx) => ({ card, idx }))
    .filter(({ card }) => isAttackCard(card.cardId))
    .sort((a, b) => {
      const pa = pattern.prefer.indexOf(a.card.cardId);
      const pb = pattern.prefer.indexOf(b.card.cardId);
      const ra = pa === -1 ? Number.MAX_SAFE_INTEGER : pa;
      const rb = pb === -1 ? Number.MAX_SAFE_INTEGER : pb;
      if (ra !== rb) return ra - rb;
      const ca = cardDef(a.card.cardId).cost;
      const cb = cardDef(b.card.cardId).cost;
      if (ca !== cb) return cb - ca; // coste desc (golpes grandes primero)
      return a.idx - b.idx;
    })
    .map(({ card }) => card);
}

/**
 * Decide la intención del `attacker` contra el `defender`: una secuencia legal de
 * ataques que quepa en su energía. Publica source/target/predictedDamage por paso.
 * NO muta estado (computeDirectDamage recibe clones ligeros para la predicción).
 */
export function decideIntention(attacker: Fighter, defender: Fighter, pattern: AiPattern, round=1): Intention {
  const steps: IntentionStep[] = [];
  let energy = attacker.energy;

  // La fuente de cada carta es su slot; una pieza rota/desactivada no puede atacar.
  const usableHand = attacker.hand.filter((card) => {
    const src = card.source;
    if (src === 'core') return true;
    const piece = attacker.pieces[src];
    return piece && !piece.broken && piece.disabledTtl === 0;
  });

  const attacks = orderedAttacks(usableHand, pattern);
  const league=attacker.botId.startsWith('liga-');
  const shadow=league ? structuredClone(defender) : defender;
  let target = league ? leagueTarget(attacker,shadow,pattern,round) : chooseTarget(defender, pattern.focus);
  const allowSetup = !thermalFinal(attacker, pattern) || spareMark(attacks, energy, target, shadow);
  const setupId = pattern.id === 'puno' ? 'sujetar' : 'marcar';
  const setup = allowSetup && usableHand.find(c => c.cardId === setupId);
  const combo =
    setup &&
    !(attacker.botId === 'liga-yunque' && energy >= 4 && attacks.length >= 2) &&
    (pattern.id === 'puno' || pattern.id === 'fantasma') &&
    attacks.length > 0 &&
    cardDef(attacks[0].cardId).cost + cardDef(setup.cardId).cost <= energy;
  if (combo) {
    steps.push({ cardId: setup.cardId, source: setup.source, target, resolved: false });
    energy -= cardDef(setup.cardId).cost;
  }
  const forecast = structuredClone(attacker);
  for (const card of attacks) {
    const def = cardDef(card.cardId);
    if (def.cost > energy) continue;

    if(league && shadow.pieces[target].broken) target=leagueTarget(attacker,shadow,pattern,round);
    if(shadow.pieces[target].broken) break;
    const targetPiece = shadow.pieces[target];
    // Predicción informativa (no muta: computeDirectDamage solo lee salvo bladeBonus).
    const { damage, extraSelfHeat } = computeDirectDamage(
      forecast,
      shadow,
      def,
      card.source,
      combo && setup.cardId === 'marcar' && forecast.attacksThisRound === 0
        ? { ...targetPiece, marked: true }
        : targetPiece,
    );
    steps.push({
      cardId: card.cardId,
      source: card.source,
      target,
      predictedDamage: damage,
      resolved: false,
    });
    energy -= def.cost;
    if(league) dealDamage(shadow,target,damage,!!def.effect?.ignoreArmor,!!targetPiece.marked);
    forecast.attacksThisRound++;
    if (card.source === 'leftArm' || card.source === 'rightArm') forecast.armAttacks[card.source]++;
    forecast.heat += extraSelfHeat + (def.effect?.selfHeat ?? 0);
    if (forecast.heat >= 100) break;
  }

  return { side: attacker.side, steps };
}
