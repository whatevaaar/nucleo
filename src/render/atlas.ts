// render/atlas.ts — ATLAS placeholder de sprites (caché offscreen, PEREZOSO).
// Rasteriza los SpriteProgram (originales, de sprites.ts) a canvases offscreen
// cacheados por clave { layer, variant, pose } y los compone en el ctx destino
// vía drawImage. Es la frontera que V-4 reemplazará: en vez de rasterizar grillas
// generadas, cargará imágenes y las cacheará con la MISMA clave, sin tocar el
// compositor (bot.ts) ni el keying (pose.ts).
//
// GOTCHA ENTORNO DE TEST (vitest/Node, ctx mockeado):
//   - La generación del atlas NO se ejecuta al importar el módulo (es perezosa:
//     solo al primer drawSprite real).
//   - Si NO hay OffscreenCanvas/document (Node), NO se crea ningún canvas: se cae
//     a un FALLBACK que dibuja el sprite directamente con fillRect en el ctx. Así
//     el smoke test (que cuenta fillRect sobre un ctx mock) sigue pasando y el
//     compositor queda igualmente ejercitado.

import type { Layer, Pose } from './pose';
import { atlasKey } from './pose';
import type { PaletteColors } from './palette';
import type { ArmKind, SpriteProgram, Tone } from './sprites';
import { generateSprite } from './sprites';
import type { Rect } from './layout';

/** Lado en px de cada celda al rasterizar un sprite al atlas offscreen (~6px). */
export const ATLAS_CELL = 6;

/**
 * Colores concretos de un tono dentro de una paleta, con mapeos NO temáticos:
 *   5 = metal neutro (articulaciones), derivado fijo; 0 = transparente (null).
 */
function toneToColor(tone: Tone, palette: PaletteColors): string | null {
  switch (tone) {
    case 1:
      return palette.dark;
    case 2:
      return palette.base;
    case 3:
      return palette.light;
    case 4:
      return palette.accent;
    case 5:
      return '#6b6b6b'; // metal/articulación: gris frío, fuera de la paleta.
    default:
      return null; // 0 = transparente.
  }
}

/**
 * ¿Estamos bajo jsdom (vitest)? jsdom NO implementa el canvas 2D y además LOGA
 * un "Not implemented: getContext" al intentarlo. Lo detectamos por userAgent
 * para NI SIQUIERA probar el contexto en test ⇒ silencioso + fallback directo.
 */
function isJsdom(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.userAgent === 'string' &&
    navigator.userAgent.includes('jsdom')
  );
}

/**
 * Detecta, UNA sola vez y PEREZOSAMENTE, si hay un backend de canvas 2D real
 * (solo navegador). No se ejecuta al importar el módulo: solo en el primer dibujo.
 * En Node (sin document) o jsdom (vitest) devuelve false ⇒ el compositor usa el
 * fallback por fillRect y NO se intenta rasterizar al atlas.
 */
let offscreenAvailable: boolean | null = null;
function canUseOffscreen(): boolean {
  if (offscreenAvailable !== null) return offscreenAvailable;
  offscreenAvailable = false;
  if (isJsdom()) return false; // entorno de test: fallback silencioso.
  try {
    const probe = createOffscreen(1, 1);
    if (probe && probe.getContext('2d')) offscreenAvailable = true;
  } catch {
    offscreenAvailable = false;
  }
  return offscreenAvailable;
}

/** Crea un canvas offscreen (OffscreenCanvas si existe; si no, <canvas>). */
function createOffscreen(w: number, h: number): HTMLCanvasElement | OffscreenCanvas | null {
  try {
    if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    }
  } catch {
    // Entorno sin canvas real: sin atlas offscreen, se usará el fallback.
  }
  return null;
}

/**
 * Pinta un SpriteProgram, celda a celda, en un ctx cualquiera, a partir de un
 * origen y un tamaño de celda. Compartido por el rasterizado al atlas y por el
 * fallback directo (así el dibujo es idéntico píxel-lógico a píxel-lógico).
 */
function paintProgram(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  prog: SpriteProgram,
  ox: number,
  oy: number,
  cell: number,
  palette: PaletteColors,
  flip: boolean,
): void {
  const { rows, cols, cells } = prog;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const color = toneToColor(cells[r][c], palette);
      if (!color) continue;
      const col = flip ? cols - 1 - c : c;
      ctx.fillStyle = color;
      // +1px de solape evita costuras por redondeo de subpíxel.
      ctx.fillRect(ox + col * cell, oy + r * cell, cell + 1, cell + 1);
    }
  }
}

/** Entrada cacheada: el canvas offscreen ya rasterizado + sus dimensiones. */
interface AtlasEntry {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  w: number;
  h: number;
}

/**
 * Caché del atlas: clave (layer:variant:pose + paleta) → canvas rasterizado.
 * La paleta entra en la clave porque el color se hornea en el bitmap; así dos
 * bots con la misma pieza pero distinta paleta no comparten entrada.
 * Se crea PEREZOSAMENTE en el primer uso real (nunca al importar).
 */
const atlasCache = new Map<string, AtlasEntry>();

/** Clave de caché completa (incluye paleta y armKind, que afectan al bitmap). */
function cacheKey(
  layer: Layer,
  variant: number,
  pose: Pose,
  paletteName: string,
  armKind?: ArmKind,
): string {
  return `${atlasKey({ layer, variant, pose })}|${paletteName}|${armKind ?? '-'}`;
}

/** Obtiene (o rasteriza y cachea) la entrada de atlas para una pieza. */
function getEntry(
  layer: Layer,
  variant: number,
  pose: Pose,
  palette: PaletteColors,
  paletteName: string,
  armKind?: ArmKind,
): AtlasEntry | null {
  const key = cacheKey(layer, variant, pose, paletteName, armKind);
  const hit = atlasCache.get(key);
  if (hit) return hit;

  const prog = generateSprite(layer, variant, pose, armKind);
  const w = prog.cols * ATLAS_CELL;
  const h = prog.rows * ATLAS_CELL;
  const canvas = createOffscreen(w, h);
  if (!canvas) return null; // sin backend: el llamador usa el fallback.

  const octx = canvas.getContext('2d') as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!octx) return null;
  octx.clearRect(0, 0, w, h);
  // El sprite se hornea SIN flip; el flip se aplica al componer (drawImage).
  paintProgram(octx, prog, 0, 0, ATLAS_CELL, palette, false);
  const entry: AtlasEntry = { canvas, w, h };
  atlasCache.set(key, entry);
  return entry;
}

/** Opciones de composición de un sprite en el ctx destino. */
export interface DrawSpriteOptions {
  layer: Layer;
  variant: number;
  pose: Pose;
  palette: PaletteColors;
  paletteName: string;
  /** Caja destino donde encajar el sprite. */
  rect: Rect;
  /** Espejar horizontalmente. */
  flip?: boolean;
  /** Atenuación (0..1) — p.ej. piezas rotas se dibujan tenues. */
  alpha?: number;
  /** Perfil de brazo (solo leftArm/rightArm). */
  armKind?: ArmKind;
}

/**
 * Compone un sprite del atlas en el ctx destino, encajándolo en `rect`.
 * - Navegador: usa drawImage desde el canvas offscreen cacheado (atlas real).
 * - Node/test (sin offscreen): FALLBACK que pinta el SpriteProgram con fillRect
 *   directamente en el ctx (determinista; mantiene verdes los tests con mock).
 *
 * Framework-agnóstico: solo recibe el ctx; no muta estado de juego.
 */
export function drawSprite(
  ctx: CanvasRenderingContext2D,
  opts: DrawSpriteOptions,
): void {
  const { layer, variant, pose, palette, paletteName, rect, armKind } = opts;
  const flip = opts.flip ?? false;
  const alpha = opts.alpha ?? 1;

  ctx.save();
  ctx.globalAlpha = alpha;

  const entry = canUseOffscreen()
    ? getEntry(layer, variant, pose, palette, paletteName, armKind)
    : null;

  if (entry) {
    // Composición por atlas (navegador): escalado nearest-neighbor al rect.
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    if (flip) {
      ctx.translate(rect.x + rect.width, rect.y);
      ctx.scale(-1, 1);
      ctx.drawImage(entry.canvas as CanvasImageSource, 0, 0, rect.width, rect.height);
    } else {
      ctx.drawImage(
        entry.canvas as CanvasImageSource,
        rect.x,
        rect.y,
        rect.width,
        rect.height,
      );
    }
    ctx.imageSmoothingEnabled = prev;
  } else {
    // FALLBACK (Node/test o sin backend): pinta el programa con fillRect
    // escalado directamente en el ctx destino (encaja al rect).
    const prog = generateSprite(layer, variant, pose, armKind);
    paintProgramScaled(ctx, prog, rect, palette, flip);
  }

  ctx.restore();
}

/**
 * Variante del pintado que escala el programa (celdas no cuadradas) para llenar
 * un rect — usada por el fallback sin offscreen (el atlas usa celdas cuadradas).
 */
function paintProgramScaled(
  ctx: CanvasRenderingContext2D,
  prog: SpriteProgram,
  rect: Rect,
  palette: PaletteColors,
  flip: boolean,
): void {
  const { rows, cols, cells } = prog;
  if (rows === 0 || cols === 0) return;
  const cw = rect.width / cols;
  const ch = rect.height / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const color = toneToColor(cells[r][c], palette);
      if (!color) continue;
      const col = flip ? cols - 1 - c : c;
      ctx.fillStyle = color;
      ctx.fillRect(rect.x + col * cw, rect.y + r * ch, cw + 1, ch + 1);
    }
  }
}

/** Vacía la caché del atlas (tests / cambio de tema). No es parte del dibujo. */
export function clearAtlasCache(): void {
  atlasCache.clear();
  offscreenAvailable = null; // reevalúa el backend en el próximo dibujo.
}

/** Tamaño actual de la caché (introspección en tests). */
export function atlasCacheSize(): number {
  return atlasCache.size;
}
