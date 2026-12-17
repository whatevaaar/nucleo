// app/ — shell de UI, routing, store de juego y pantallas.
export { App } from './App';
export { SCREENS } from './screens';
export type { ScreenId } from './screens';

// Store de juego (Context + useReducer) y sus utilidades puras.
export {
  GameStoreProvider,
  useGameStore,
  useGameActions,
} from './GameStore';
export type { GameStoreValue, GameStoreProviderProps } from './GameStore';
export {
  gameReducer,
  bootstrapNewGame,
  loadWithDecayAndHatching,
  rewardPartFromResult,
  primaryNucleo,
  currentBot,
  hatchRemainingMs,
  INITIAL_STATE,
  APP_SCHEMA_VERSION,
  NEW_GAME_HATCH_DELAY_MS,
} from './gameState';
export type { GameState, GameAction } from './gameState';

// Combate en vivo (S3-3): helpers puros + controlador de la pantalla de batalla.
export {
  makeOpponent,
  makeOpponentFromPreset,
  attackInputFor,
  buildBattleResult,
  OPPONENT_PRESETS,
} from './opponents';
export type { Opponent, OpponentPreset } from './opponents';
export { useBattleController } from './useBattleController';
export type {
  BattleController,
  BattleView,
  AbilityView,
  UseBattleControllerArgs,
} from './useBattleController';

// Sistema de fantasmas (S4-1): snapshots serializables + replay determinista.
export {
  makeGhost,
  sampleGhosts,
  SAMPLE_GHOSTS,
  toGhostSnapshot,
  fromGhostSnapshot,
  isGhostSnapshot,
  ghostAsOpponent,
  replayGhostBattle,
  verifyGhostReplay,
  battleResultsEqual,
} from './ghosts';
export type { GhostSnapshot } from './ghosts';
