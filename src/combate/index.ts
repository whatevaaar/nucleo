// combate/ — API pública del motor determinista de combate POR TURNOS v2.
// Consumible por render/app (modo stateful) y por tests/fantasmas (modo headless).

// --- Modo stateful por turnos (UI interactiva) ---
export {
  createBattle,
  enqueueInput,
  step,
  tick,
  getState,
  currentTurn,
  finalHpSnapshot,
  BASE_CYCLES,
  OVERCLOCK_MAX,
  OVERCLOCK_STUN_TURNS,
  OVERCLOCK_SHIELD,
  GUARD_DAMAGE_REDUCTION,
  EVADE_BONUS,
} from './engine';
export type {
  BattleState,
  CreateBattleOptions,
  SimulateOptions,
} from './engine';

// --- Modo headless (tests + sistema de fantasmas) ---
export { simulateBattle } from './engine';

// --- Habilidades data-driven (hook de cartas) ---
export { deriveAbility, deriveAbilities, canUseAbility } from './abilities';

// --- Derivación pura de stats efectivos (reutilizable por crianza/render) ---
export {
  deriveEffectiveStats,
  deriveAction,
  deriveEvasion,
  deriveSpeed,
  deriveArmor,
  energyPowerFactor,
  isLowEnergy,
  LOW_ENERGY_THRESHOLD,
  LOW_ENERGY_TIME_MULT,
  BASE_SPEED,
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
export { decideTurn, pickTarget, pickAbility } from './ai';

// --- Tipos del dominio de combate ---
export type {
  Side,
  ActionableSlot,
  EffectTag,
  AbilityDef,
  EffectiveAction,
  EffectiveStats,
  PieceState,
  StatusState,
  FighterState,
  UseAbilityInput,
  OverclockInput,
  EndTurnInput,
  CombatInput,
  ScriptedInput,
  BattleEventType,
  BattleEvent,
  BattleConfig,
  BattleResult,
} from './types';
