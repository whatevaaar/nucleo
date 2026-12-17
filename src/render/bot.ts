// render/bot.ts — compositor de bot (placeholder pixel-art DETERMINISTA).
// Dibuja las 5 piezas de un Bot a partir de su skin (índices por parte + paleta),
// componiendo formas pixeladas simples con fillRect. Mismo bot ⇒ mismo dibujo.
//
// Este módulo SÍ toca el canvas (recibe un CanvasRenderingContext2D), pero NO
// contiene lógica de juego ni muta el estado: solo LEE el Bot y dibuja.
// Toda la matemática de posiciones vive en layout.ts (pura, testeable).

import type { Bot, PartSkin, Slot } from '../shared';
import { resolvePalette, type PaletteColors } from './palette';
import { computeBotLayout, type BotLayout, type Rect } from './layout';

/** Opciones de dibujo del bot. */
export interface DrawBotOptions {
  /** Caja donde encajar el bot (coordenadas de canvas). */
  bounds: Rect;
  /** Espeja el bot horizontalmente (útil para el lado 'b' encarado). */
  flip?: boolean;
}

/**
 * Patrón pixelado de una pieza: una grilla pequeña de celdas con un "tono" por
 * celda. El tono selecciona color de la paleta. 0 = vacío (transparente).
 */
type Tone = 0 | 1 | 2 | 3 | 4;
// 1=dark, 2=base, 3=light, 4=accent. 0 = sin pintar.

/** Selecciona el color concreto de un tono dentro de una paleta. */
function toneColor(tone: Tone, palette: PaletteColors): string | null {
  switch (tone) {
    case 1:
      return palette.dark;
    case 2:
      return palette.base;
    case 3:
      return palette.light;
    case 4:
      return palette.accent;
    default:
      return null;
  }
}

/**
 * Genera un patrón pixelado determinista para una pieza a partir de su índice.
 * No usa RNG: el índice indexa variaciones estructuradas, así que el MISMO
 * índice produce SIEMPRE el mismo patrón (requisito de determinismo visual).
 *
 * El patrón es un `rows×cols` de tonos; el dibujo lo escala a la caja del slot.
 *
 * @param idx   Índice de variante de la pieza (p.ej. skin.headIdx).
 * @param rows  Alto de la grilla del patrón.
 * @param cols  Ancho de la grilla del patrón.
 */
function buildPattern(idx: number, rows: number, cols: number): Tone[][] {
  const grid: Tone[][] = [];
  // Parámetros derivados del índice (deterministas, sin RNG):
  const fillTone: Tone = ((idx % 3) + 2) as Tone; // 2,3,4 alternando por índice.
  const edgeTone: Tone = 1; // contorno siempre oscuro para legibilidad.
  const accentEvery = 2 + (idx % 3); // frecuencia del acento por índice.
  const notch = idx % cols; // "muesca" asimétrica que varía la silueta.

  for (let r = 0; r < rows; r++) {
    const row: Tone[] = [];
    for (let c = 0; c < cols; c++) {
      const isBorder = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
      // Recorte de esquina para que no sean todos rectángulos idénticos.
      const cornerCut = (r + c) % (3 + (idx % 2)) === 0 && (r < 1 || c < 1);
      if (cornerCut) {
        row.push(0);
      } else if (isBorder) {
        row.push(edgeTone);
      } else if ((r * cols + c + notch) % (accentEvery * 2) === 0) {
        row.push(4); // detalle de acento disperso pero determinista.
      } else {
        row.push(fillTone);
      }
    }
    grid.push(row);
  }
  return grid;
}

/** Dibuja un patrón de tonos escalándolo para llenar un rectángulo. */
function drawPattern(
  ctx: CanvasRenderingContext2D,
  pattern: Tone[][],
  rect: Rect,
  palette: PaletteColors,
  dim: boolean,
  flip: boolean,
): void {
  const rows = pattern.length;
  const cols = rows > 0 ? pattern[0].length : 0;
  if (rows === 0 || cols === 0) return;
  const cw = rect.width / cols;
  const ch = rect.height / rows;

  ctx.save();
  // Las piezas rotas (hp=0) se atenúan para diferenciarlas de las vivas.
  ctx.globalAlpha = dim ? 0.35 : 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const color = toneColor(pattern[r][c], palette);
      if (!color) continue;
      const col = flip ? cols - 1 - c : c;
      // +1px de solape evita costuras por redondeo del subpíxel.
      ctx.fillStyle = color;
      ctx.fillRect(rect.x + col * cw, rect.y + r * ch, cw + 1, ch + 1);
    }
  }
  ctx.restore();
}

/** Grilla del patrón por slot (más ancha en piernas, más alta en brazos). */
function patternSizeFor(slot: Slot): { rows: number; cols: number } {
  switch (slot) {
    case 'head':
      return { rows: 4, cols: 6 };
    case 'torso':
      return { rows: 6, cols: 6 };
    case 'leftArm':
    case 'rightArm':
      return { rows: 7, cols: 3 };
    case 'legs':
      return { rows: 4, cols: 8 };
    default:
      return { rows: 4, cols: 4 };
  }
}

/** Índice de la skin correspondiente a cada slot. */
function skinIndexFor(slot: Slot, skin: PartSkin): number {
  switch (slot) {
    case 'head':
      return skin.headIdx;
    case 'torso':
      return skin.torsoIdx;
    case 'leftArm':
    case 'rightArm':
      return skin.armsIdx;
    case 'legs':
      return skin.legsIdx;
    default:
      return skin.bodyIdx;
  }
}

// Orden de dibujo (capas): piernas → torso → brazos → cabeza (ver VISUAL_HANDOFF).
const SLOTS: readonly Slot[] = ['legs', 'torso', 'leftArm', 'rightArm', 'head'];

/**
 * Dibuja un bot completo (placeholder pixel-art) dentro de `opts.bounds`.
 * - Resuelve la paleta a partir de la skin de la cabeza (todas comparten paleta
 *   por construcción del taller; se usa head como referencia estable).
 * - Compone cada pieza con su índice de skin ⇒ variedad determinista.
 * - Piezas con hp<=0 se dibujan atenuadas.
 *
 * Framework-agnóstico: recibe el ctx, LEE el bot, no muta nada.
 */
export function drawBot(
  ctx: CanvasRenderingContext2D,
  bot: Bot,
  opts: DrawBotOptions,
): void {
  const layout: BotLayout = computeBotLayout(opts.bounds);
  const flip = opts.flip ?? false;
  // La paleta es por-bot; la skin de la cabeza la define (todas coinciden).
  const palette = resolvePalette(bot.parts.head.skin.palette);

  for (const slot of SLOTS) {
    const part = bot.parts[slot];
    const rect = layout.slots[slot];
    const idx = skinIndexFor(slot, part.skin);
    const size = patternSizeFor(slot);
    const pattern = buildPattern(idx, size.rows, size.cols);
    const dim = part.hp <= 0; // pieza rota ⇒ atenuada.
    drawPattern(ctx, pattern, rect, palette, dim, flip);
  }
}
