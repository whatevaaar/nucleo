// combate/ — API pública del motor determinista de combate.
// Consumible por render/app (modo stateful) y por tests/fantasmas (modo headless).

// --- Modo stateful por ticks (UI interactiva futura) ---
export {
  createBattle,
  enqueueInput,
  tick,
  getState,
  finalHpSnapshot,
} from './engine';
export type {
  BattleState,
  CreateBattleOptions,
  SimulateOptions,
} from './engine';

// --- Modo headless (tests + sistema de fantasmas, Sprint 4) ---
export { simulateBattle } from './engine';

// --- Derivación pura de stats efectivos (reutilizable por crianza/render) ---
export {
  deriveEffectiveStats,
  deriveAction,
  deriveEvasion,
  energyPowerFactor,
  isLowEnergy,
  LOW_ENERGY_THRESHOLD,
  LOW_ENERGY_TIME_MULT,
  actionableSlots,
  ALL_SLOTS,
} from './stats';

// --- Resolución de impacto (expuesta para tests/depuración) ---
export {
  hitChance,
  computeDamage,
  resolveAttack,
  clamp,
  CRIT_MULTIPLIER,
  CRIT_CHANCE,
  AIM_ACCURACY_BONUS,
} from './resolve';
export type { ResolveResult } from './resolve';

// --- IA del oponente (expuesta para tests/depuración) ---
export { decideAction, pickTarget, pickPart } from './ai';

// --- Tipos del dominio de combate ---
export type {
  Side,
  ActionableSlot,
  MeterPhase,
  EffectiveAction,
  EffectiveStats,
  PieceState,
  MeterState,
  FighterState,
  AttackInput,
  MedaforceInput,
  CombatInput,
  ScriptedInput,
  BattleEventType,
  BattleEvent,
  BattleConfig,
  BattleResult,
} from './types';
