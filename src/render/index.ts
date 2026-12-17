// render/ — API pública de la capa de render Canvas2D.
// Funciones de dibujo framework-agnósticas (reciben un CanvasRenderingContext2D,
// LEEN estado, NO mutan ni contienen lógica de juego) + helpers PUROS separados
// (resolución de paleta, layout, fracción de barras) testeables sin canvas.
//
// Comentarios en español; código/identificadores en inglés.

// --- Resolución de paleta (nombre → colores concretos). Helper puro. ---
export {
  resolvePalette,
  PALETTE_COLORS,
  FALLBACK_PALETTE,
} from './palette';
export type { PaletteColors } from './palette';

// --- Layout y matemática de barras. Helpers puros (no tocan el canvas). ---
export {
  computeBotLayout,
  fraction,
  barFillRect,
  BOT_GRID_COLS,
  BOT_GRID_ROWS,
} from './layout';
export type { Rect, BotLayout } from './layout';

// --- Compositor de bot por capas (sprite-atlas, placeholders originales). ---
export { drawBot } from './bot';
export type { DrawBotOptions } from './bot';

// --- Poses por estado + keying del atlas (helpers puros, testeables). ---
export {
  selectPose,
  atlasKey,
  POSES,
  LAYER_ORDER,
  DAMAGED_HP_FRACTION,
} from './pose';
export type { Pose, Layer, AtlasKeyParts } from './pose';

// --- Generador de sprites placeholder ORIGINALES (desacoplado para V-4). ---
export { generateSprite, gridSizeFor, defaultArmKind } from './sprites';
export type { SpriteProgram, Tone, ArmKind } from './sprites';

// --- Atlas de sprites (caché offscreen perezosa) + composición de una pieza. ---
export { drawSprite, clearAtlasCache, atlasCacheSize, ATLAS_CELL } from './atlas';
export type { DrawSpriteOptions } from './atlas';

// --- Helpers PUROS de escena (V-3): mapeo stage→fase, HP vivo, cajas, poses. ---
export {
  hatchVisual,
  withBattleHp,
  combatBotBounds,
  attackingSlots,
} from './scene';
export type { HatchPhase, HatchVisual, SlotHp, FighterPieces } from './scene';

// --- Dibujo del huevo/núcleo de la Incubadora (eclosión por fases). ---
export { drawNucleoEgg } from './egg';
export type { DrawEggOptions } from './egg';

// --- HUD de combate por turnos (lee el BattleState de combate/). ---
export {
  drawBattle,
  drawFighterHud,
  drawPieceHpBar,
  drawAbility,
  drawOverclock,
  computeBattleHudLayout,
  cooldownProgress,
  HUD_COLORS,
} from './battle';
export type {
  BattleHudLayout,
  FighterHudLayout,
} from './battle';
