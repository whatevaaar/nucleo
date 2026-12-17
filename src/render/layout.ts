// render/layout.ts — matemática PURA de layout y de fracciones de barra.
// Nada aquí toca el canvas: son funciones deterministas y testeables que las
// funciones de dibujo consumen para saber DÓNDE y CUÁNTO llenar.

import type { Slot } from '../shared';

/** Rectángulo en coordenadas de canvas (px). */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Caja de layout de un bot: su origen y el tamaño del "píxel" lógico con el que
 * el compositor dibuja las piezas. Todo el bot se compone dentro de esta caja.
 */
export interface BotLayout {
  /** Caja global que ocupa el bot. */
  bounds: Rect;
  /** Lado de cada celda pixelada (px de canvas por celda de la grilla). */
  cell: number;
  /** Rectángulo asignado a cada pieza dentro de la caja. */
  slots: Record<Slot, Rect>;
}

/**
 * La grilla lógica del bot mide COLS×ROWS celdas. El compositor dibuja dentro
 * de estas celdas; `cell` traduce celdas a píxeles de canvas. El orden vertical
 * es cabeza arriba, brazos a los lados del torso, piernas abajo.
 */
export const BOT_GRID_COLS = 12;
export const BOT_GRID_ROWS = 16;

/**
 * Calcula el layout de un bot dentro de una caja dada, de forma DETERMINISTA:
 * mismos `bounds` ⇒ mismos rectángulos. No depende del canvas ni de estado.
 *
 * Reparto de la grilla (en celdas), columnas 0..11, filas 0..15:
 *   - head:     cols 3..8,  rows 0..4   (centrada arriba)
 *   - torso:    cols 3..8,  rows 5..11  (núcleo central, 5ª pieza con HP propio)
 *   - leftArm:  cols 0..2,  rows 5..11  (flanco izquierdo del torso)
 *   - rightArm: cols 9..11, rows 5..11  (flanco derecho del torso)
 *   - legs:     cols 2..9,  rows 12..15 (base)
 */
export function computeBotLayout(bounds: Rect): BotLayout {
  const cell = Math.min(bounds.width / BOT_GRID_COLS, bounds.height / BOT_GRID_ROWS);
  // Centra la grilla dentro de la caja (por si la caja no es proporcional).
  const gridW = cell * BOT_GRID_COLS;
  const gridH = cell * BOT_GRID_ROWS;
  const ox = bounds.x + (bounds.width - gridW) / 2;
  const oy = bounds.y + (bounds.height - gridH) / 2;

  // Helper local: rectángulo a partir de celdas [col0,col1) × [row0,row1).
  const cellRect = (c0: number, r0: number, c1: number, r1: number): Rect => ({
    x: ox + c0 * cell,
    y: oy + r0 * cell,
    width: (c1 - c0) * cell,
    height: (r1 - r0) * cell,
  });

  return {
    bounds: { ...bounds },
    cell,
    slots: {
      head: cellRect(3, 0, 9, 5),
      torso: cellRect(3, 5, 9, 12),
      leftArm: cellRect(0, 5, 3, 12),
      rightArm: cellRect(9, 5, 12, 12),
      legs: cellRect(2, 12, 10, 16),
    },
  };
}

/**
 * Fracción 0..1 a partir de dos cantidades (p.ej. hp/maxHp o elapsed/charge).
 * Clampeada a [0,1] y robusta a divisores <= 0 o valores negativos.
 *
 * @returns 0 si `whole <= 0`; si no, clamp(part/whole, 0, 1).
 */
export function fraction(part: number, whole: number): number {
  if (!(whole > 0)) return 0; // cubre 0, negativos y NaN.
  const f = part / whole;
  if (f < 0) return 0;
  if (f > 1) return 1;
  return f;
}

/**
 * Convierte una fracción 0..1 en el rectángulo de "relleno" de una barra
 * horizontal (crece de izquierda a derecha). Pura: no dibuja nada.
 */
export function barFillRect(track: Rect, frac: number): Rect {
  const f = frac < 0 ? 0 : frac > 1 ? 1 : frac;
  return { x: track.x, y: track.y, width: track.width * f, height: track.height };
}
