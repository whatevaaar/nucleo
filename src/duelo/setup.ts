// duelo/setup.ts — Monta combatientes (Fighter) y sus mazos de 15 cartas a partir
// de un FighterSetup. Cada pieza aporta exactamente 3 cartas (§4.1). El mazo
// arranca SIN barajar (orden canónico); el primer upkeep lo baraja. Las cartas de
// respaldo (Pulso básico / Enfriar) NO van en el mazo: son acciones siempre
// disponibles (ver engine).

import { cardsOfMedal } from './medalCards';
import { cardDef } from './cards';
import type { Slot } from '../shared';
import type { CardInstance, DuelPiece, Fighter, FighterSetup, PieceModel, Side } from './types';

/** Orden estable de slots (parte del contrato determinista del mazo). */
export const DUEL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/**
 * Retira de TODAS las zonas las cartas cuya fuente es `slot` (rotura de pieza,
 * §4.1). Muta el fighter. No afecta cartas idénticas de OTRA fuente (comparación
 * por `source`, no por cardId). Las de respaldo del núcleo ('core') nunca caen.
 */
export function removeCardsOfSource(fighter: Fighter, slot: Slot): void {
  const keep = (c: CardInstance) => c.source !== slot;
  const lost = [...fighter.hand, ...fighter.deck, ...fighter.discard, ...fighter.reserved, ...(fighter.prepared ?? [])].filter(
    (c) => !keep(c),
  );
  (fighter.exile ??= []).push(...lost);
  fighter.hand = fighter.hand.filter(keep);
  fighter.deck = fighter.deck.filter(keep);
  fighter.discard = fighter.discard.filter(keep);
  fighter.reserved = fighter.reserved.filter(keep);
  fighter.prepared = fighter.prepared?.filter(keep);
}

/** Crea el estado vivo de una pieza a partir de su modelo y HP actual. */
function makePiece(model: PieceModel, slot: Slot, hp: number): DuelPiece {
  return {
    slot,
    modelId: model.id,
    name: model.name,
    hp,
    maxHp: model.maxHp,
    armor: model.armor,
    passive: model.passive,
    broken: hp <= 0,
    marked: false,
    markTtl: 0,
    shield: 0,
    disabledTtl: 0,
  };
}

/** Each extra program replaces the last hardware card in a known slot.
 * Arms always retain their full moves; opponents and legacy 5-program decks stay unchanged.
 */
const programmableSlots: readonly Slot[] = ['head','torso','legs','leftArm','rightArm'];
export function slotTrimmed(slot:Slot,programCount:number) {
  return programmableSlots.indexOf(slot)<Math.min(5,Math.max(0,programCount-5));
}
/** Keep at least one attack in a weapon that originally offered one. */
export function omittable(model:PieceModel) {
  const attacks=model.cards.filter(id=>cardDef(id).effect?.damage).length;
  return model.cards.map((_,i)=>i).filter(i=>attacks!==1 || !cardDef(model.cards[i]).effect?.damage);
}
export function mountedCards(model:PieceModel,slot:Slot,programCount:number,omit?:Partial<Record<Slot,number>>):string[] {
  if(!slotTrimmed(slot,programCount)) return [...model.cards];
  const allowed=omittable(model), selected=omit?.[slot];
  const removed=selected!==undefined && allowed.includes(selected) ? selected : allowed.at(-1);
  return model.cards.filter((_,i)=>i!==removed);
}
export type MountedPiece = Omit<PieceModel,'cards'> & {cards:string[]};
export function mountedEquipment(models:Record<Slot,PieceModel>,programCount:number,omit?:Partial<Record<Slot,number>>):MountedPiece[] {
  return DUEL_SLOTS.map(slot=>({...models[slot],cards:mountedCards(models[slot],slot,programCount,omit)}));
}
function pieceCards(model:PieceModel,slot:Slot,side:Side,count:number,omit?:Partial<Record<Slot,number>>):CardInstance[] {
  return mountedCards(model,slot,count,omit).map((cardId,i)=>({uid:side+'-'+slot+'-'+i,cardId,source:slot,sourceModelId:model.id}));
}

/**
 * Monta un Fighter completo: 5 piezas vivas + mazo de 15 cartas (3 por pieza, en
 * orden canónico de slot). hp inicial = setup.hp[slot] ?? model.maxHp.
 */
export function buildFighter(setup: FighterSetup, side: Side): Fighter {
  const pieces = {} as Record<Slot, DuelPiece>;
  const deck: CardInstance[] = [];

  for (const slot of DUEL_SLOTS) {
    const model = setup.models[slot];
    const hp = setup.hp?.[slot] ?? model.maxHp;
    pieces[slot] = makePiece(model, slot, hp);
    // Una pieza rota de inicio no aporta cartas (coherente con §4.1).
    if (hp > 0) deck.push(...pieceCards(model, slot, side, setup.programs?.length ?? 0, setup.hardwareOmit));
  }

  setup.programs?.forEach((cardId, i) =>
    deck.push({ uid: side + '-program-' + i, cardId, source: 'core', sourceModelId: 'program' }),
  );
  cardsOfMedal(setup.medal).forEach((card, i) =>
    deck.push({ uid: side + '-medal-' + i, cardId: card.id, source:'core', sourceModelId:'medal' }),
  );
  return {
    exile: [],
    side,
    botId: setup.botId,
    nucleoId: setup.nucleoId,
    name: setup.name,
    pieces,
    heat: 0,
    energy: 0,
    storedEnergy: 0,
    deck,
    hand: [],
    discard: [],
    reserved: [],
    overclockUsed: false,
    overheatedThisRound: false,
    sobrecargaUsedThisRound: false,
    interceptorCooledThisRound: false,
    freeRetreatUsed: false,
    immobilizeIgnoredUsed: false,
    immobilized: false,
    mobilityUsedThisRound: false,
    attacksThisRound: 0,
    armAttacks: { leftArm: 0, rightArm: 0 },
    bladeBonusReady: false,
    defeated: false,
  };
}
