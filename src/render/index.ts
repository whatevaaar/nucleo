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

// --- Compositor de bot (placeholder pixel-art determinista). ---
export { drawBot } from './bot';
export type { DrawBotOptions } from './bot';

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
