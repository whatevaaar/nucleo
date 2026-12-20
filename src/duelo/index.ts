// duelo/ — API pública del motor de combate POR CARTAS (NUCLEO_PLAN §4).
// Rediseño del combate: mazo de 15 cartas, energía + calor, reacciones,
// intenciones del rival, cobertura, roturas y Overclock. Determinista.

export * from './types';
export { CARDS, CORE_CARDS, cardDef, isReaction } from './cards';
export {
  PIECE_MODELS,
  LAUNCHER_MODEL,
  PIECE_BY_ID,
  modelsByKind,
  pieceModel,
} from './pieces';
export { buildFighter, DUEL_SLOTS } from './setup';
export {
  createDuel,
  applyInput,
  legalReactions,
  legalTargets,
  canPlayCard,
  canPrepareReaction,
  canMulligan,
  overclockReady,
  currentThreat,
  finalHp,
  effectiveCost,
  playableHand,
  coreHand,
  BASE_ENERGY,
  HAND_SIZE,
  MAX_KEEP,
  OVERCLOCK_MAX_COST,
  ATTRITION_START_ROUND,
  ATTRITION_WARN_ROUND,
} from './engine';
export {
  computeDirectDamage,
  dealDamage,
  applyToPiece,
  heatBonusActive,
  hasPassive,
} from './resolve';
export { decideIntention, DEFAULT_PATTERN } from './ai';
export type { AiPattern } from './ai';
export {
  STARTER_PLAYER,
  CHATARRA_NOVATA,
  PUNO_DE_HIERRO,
  FANTASMA_GRIS,
  LEAGUE_RIVALS,
  fighterSetup,
  rivalById,
} from './rivals';
export type { Loadout, RivalDef } from './rivals';
export { rngNext, rngSeed, shuffle } from './rng';
