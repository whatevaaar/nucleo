// render/egg.ts — dibujo de la CÁPSULA DE INCUBACIÓN del NÚCLEO (pixel-art original).
// Rediseño U-2c: ya NO es un huevo orgánico (lee "granja"), sino una cápsula / pod
// tecnológico vertical de criogenia con el núcleo suspendido dentro, coherente con
// el north-star mecha / sci-fi / GBA y el tema oscuro del juego.
//
// Eclosión por fases:
//   - 'egg':      cápsula sellada, glow interior tenue latiendo lento.
//   - 'hatching': las líneas de sello se iluminan, la carcasa vibra y el glow
//                 interior sube con `progress`.
//   - 'hatched':  las placas-compuerta se separan y el núcleo flota/pulsa, con su
//                 propio color (derivado de la paleta del núcleo).
//
// Este módulo SÍ toca el canvas (recibe un CanvasRenderingContext2D) pero NO
// contiene lógica de dominio ni muta estado: solo LEE la fase/progreso. El mapeo
// stage→fase vive en scene.ts (puro, testeable). Arte ORIGINAL por código (CERO
// assets externos), dibujado en una REJILLA DE PÍXELES para alinear con el resto
// del juego pixel-art; determinista salvo el jitter opcional (fase de capa UI).
//
// Comentarios en español; identificadores en inglés.

import type { Rect } from './layout';
import type { PaletteColors } from './palette';
import type { HatchPhase } from './scene';

/** Opciones de dibujo de la cápsula/núcleo. */
export interface DrawEggOptions {
  /** Caja donde encajar la cápsula/núcleo (coordenadas de canvas). */
  bounds: Rect;
  /** Paleta del núcleo (da color al glow interior y al core revelado). */
  palette: PaletteColors;
  /**
   * Progreso 0..1 DENTRO de la fase 'hatching' (de scene.hatchVisual): sube la
   * intensidad del sello y del glow interior. Ignorado en 'egg' (0) y 'hatched' (1).
   */
  progress: number;
  /**
   * Fase de animación 0..1 (opcional) para la vibración, el latido del glow y el
   * flote del core. Viene de un reloj de la capa UI (rAF/Date.now); por defecto 0
   * (estático, determinista para tests).
   */
  anim?: number;
}

/**
 * Carcasa metálica de la cápsula (tonos del tema oscuro; CERO beige). Son colores
 * neutros, fuera de la paleta temática del núcleo (esa solo colorea el glow/core).
 */
const SHELL = {
  /** Metal oscuro (base de la carcasa). */
  metalDark: '#1c2740',
  /** Metal medio (cuerpo de las placas). */
  metal: '#27406a',
  /** Metal claro (bisel/luz superior de las placas). */
  metalLight: '#3a5a92',
  /** Contorno frío (juntas y borde). */
  line: '#0e1628',
  /** Vidrio azulado de la ventana interior. */
  glass: '#0a1830',
  /** Remaches / detalles metálicos claros. */
  rivet: '#5b7bb0',
} as const;

/** Tamaño de "pixel" lógico: todo se cuantiza a esta rejilla para el look pixel-art. */
function pixelSize(rx: number): number {
  // ~22 px lógicos de ancho en la cápsula; mínimo 2 para que siempre sea visible.
  return Math.max(2, Math.round(rx / 11));
}

/** Redondea `v` al múltiplo de `p` más cercano (cuantiza a la rejilla de píxeles). */
function snap(v: number, p: number): number {
  return Math.round(v / p) * p;
}

/**
 * Dibuja un rectángulo relleno CUANTIZADO a la rejilla de píxeles `p`. Reemplaza
 * fillRect suelto para garantizar bordes "pixelados" coherentes con el resto.
 */
function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  p: number,
  color: string,
): void {
  const sx = snap(x, p);
  const sy = snap(y, p);
  const sw = Math.max(p, snap(w, p));
  const sh = Math.max(p, snap(h, p));
  ctx.fillStyle = color;
  ctx.fillRect(sx, sy, sw, sh);
}

/**
 * Silueta de la cápsula como pila de filas horizontales cuantizadas: una columna
 * central ancha con "hombros" redondeados arriba y abajo (pod vertical). Devuelve,
 * para cada fila de píxeles de la caja interior, el medio-ancho en píxeles.
 *
 * Determinista: solo depende de la geometría (no del reloj). Puro.
 */
function capsuleRows(halfW: number, halfH: number, p: number): number[] {
  const rows: number[] = [];
  const nRows = Math.max(1, Math.round((halfH * 2) / p));
  for (let i = 0; i < nRows; i++) {
    const ty = (i + 0.5) / nRows; // 0..1 dentro de la cápsula.
    const dy = (ty - 0.5) * 2; // -1..1 desde el centro vertical.
    // Perfil "stadium": recto en el medio, redondeado en los extremos.
    const taper = Math.abs(dy) < 0.72 ? 1 : Math.sqrt(Math.max(0, 1 - ((Math.abs(dy) - 0.72) / 0.28) ** 2));
    rows.push(snap(halfW * taper, p));
  }
  return rows;
}

/**
 * Dibuja la carcasa de la cápsula (metal) con su ventana de vidrio interior.
 * Dos placas-compuerta separadas por una línea de sello vertical central.
 * `split` (px) separa las dos mitades lateralmente (0 = sellada).
 */
function drawShell(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  p: number,
  split: number,
): void {
  const rows = capsuleRows(halfW, halfH, p);
  const nRows = rows.length;
  const topY = cy - halfH;
  const sep = snap(split, p);

  for (let i = 0; i < nRows; i++) {
    const rowHalf = rows[i];
    if (rowHalf <= 0) continue;
    const y = topY + i * p;
    // Mitad izquierda (se desplaza −sep) y derecha (+sep) = placas-compuerta.
    const leftX = cx - rowHalf - sep;
    const rightEdge = cx + rowHalf + sep;
    // Cuerpo metálico de cada placa (dejando un carril central para el vidrio).
    const gap = p * 2; // carril de vidrio/sello en el centro.
    // Placa izquierda: de leftX hasta (cx - gap).
    pxRect(ctx, leftX, y, cx - gap - leftX, p, p, SHELL.metal);
    // Placa derecha: de (cx + gap) hasta rightEdge.
    pxRect(ctx, cx + gap, y, rightEdge - (cx + gap), p, p, SHELL.metal);
    // Bisel de luz en el borde exterior (1 px) de cada placa.
    pxRect(ctx, leftX, y, p, p, p, SHELL.metalLight);
    pxRect(ctx, rightEdge - p, y, p, p, p, SHELL.metalLight);
    // Sombra metálica oscura 1 px hacia el carril (da volumen a las placas).
    pxRect(ctx, cx - gap - p, y, p, p, p, SHELL.metalDark);
    pxRect(ctx, cx + gap, y, p, p, p, SHELL.metalDark);
  }

  // Remaches deterministas sobre las placas (detalle mecha).
  const rivets: ReadonlyArray<[number, number]> = [
    [-0.72, -0.55], [0.72, -0.55], [-0.72, 0.55], [0.72, 0.55],
    [-0.8, 0], [0.8, 0],
  ];
  for (const [rxn, ryn] of rivets) {
    const sign = rxn < 0 ? -1 : 1;
    pxRect(ctx, cx + rxn * halfW + sign * -sep, cy + ryn * halfH, p, p, p, SHELL.rivet);
  }
}

/**
 * Dibuja la ventana de vidrio interior (carril central) donde se ve el glow/core.
 * Cuando `split`>0 el vidrio se "parte" con las placas (hueco ensanchado).
 */
function drawGlass(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  p: number,
): void {
  const rows = capsuleRows(halfW * 0.58, halfH * 0.96, p);
  const nRows = rows.length;
  const topY = cy - halfH * 0.96;
  for (let i = 0; i < nRows; i++) {
    const rowHalf = rows[i];
    if (rowHalf <= 0) continue;
    const y = topY + i * p;
    pxRect(ctx, cx - rowHalf, y, rowHalf * 2, p, p, SHELL.glass);
  }
}

/**
 * Dibuja la línea de SELLO vertical central y los tirantes horizontales que la
 * cruzan. En 'hatching' se iluminan con `glow` (0..1) en el color de acento.
 */
function drawSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfH: number,
  p: number,
  palette: PaletteColors,
  glow: number,
): void {
  // Línea de sello: tenue en 'egg', encendida en 'hatching'.
  const sealColor = glow > 0 ? palette.accent : palette.dark;
  ctx.globalAlpha = 0.5 + 0.5 * glow;
  pxRect(ctx, cx - p / 2, cy - halfH * 0.86, p, halfH * 1.72, p, sealColor);
  ctx.globalAlpha = 1;

  // Tirantes horizontales (muescas del sello) que se encienden de arriba abajo
  // con el progreso: cuantos más, más cerca de abrir.
  const latches = [-0.6, -0.2, 0.2, 0.6];
  const lit = Math.ceil(glow * latches.length);
  for (let i = 0; i < latches.length; i++) {
    const on = i < lit;
    ctx.globalAlpha = on ? 0.9 : 0.3;
    pxRect(ctx, cx - p * 2, cy + latches[i] * halfH, p * 4, p, p, on ? palette.light : SHELL.metalDark);
    ctx.globalAlpha = 1;
  }
}

/**
 * Dibuja el glow interior de la cápsula (antes de la carcasa): un resplandor
 * cuantizado en el color de acento del núcleo que LATE con `anim` y sube con
 * `intensity` (0..1). Da la sensación de "energía criándose dentro".
 */
function drawInnerGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  p: number,
  palette: PaletteColors,
  intensity: number,
  anim: number,
): void {
  const pulse = 0.7 + 0.3 * Math.sin(anim * Math.PI * 2);
  const rings: ReadonlyArray<[number, number, string]> = [
    [1.0, 0.1 + 0.25 * intensity, palette.accent],
    [0.66, 0.18 + 0.4 * intensity, palette.light],
    [0.36, 0.28 + 0.5 * intensity, palette.accent],
  ];
  for (const [k, a, color] of rings) {
    ctx.globalAlpha = Math.min(1, a * pulse);
    const rw = halfW * 0.62 * k;
    const rh = halfH * 0.7 * k;
    pxRect(ctx, cx - rw, cy - rh, rw * 2, rh * 2, p, color);
  }
  ctx.globalAlpha = 1;
}

/**
 * Dibuja el núcleo revelado: un orbe pixel-art por capas (dark→base→light→accent)
 * con un anillo de energía que pulsa con `anim` y un brillo especular. Mismo
 * lenguaje de color que el resto del juego; cada núcleo sale con SU paleta.
 */
function drawCore(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  p: number,
  palette: PaletteColors,
  anim: number,
): void {
  const pulse = 0.85 + 0.15 * Math.sin(anim * Math.PI * 2);
  // Halo/anillo exterior de energía.
  ctx.globalAlpha = 0.3;
  const haloR = r * 1.4 * pulse;
  pxRect(ctx, cx - haloR, cy - haloR, haloR * 2, haloR * 2, p, palette.accent);
  ctx.globalAlpha = 1;
  // Cuerpo del orbe por capas concéntricas cuantizadas.
  const layers: ReadonlyArray<[number, string]> = [
    [1.0, palette.dark],
    [0.74, palette.base],
    [0.48, palette.light],
    [0.24, palette.accent],
  ];
  for (const [k, color] of layers) {
    const rr = r * k;
    pxRect(ctx, cx - rr, cy - rr, rr * 2, rr * 2, p, color);
  }
  // Brillo especular (esquina superior izquierda).
  ctx.globalAlpha = 0.85;
  pxRect(ctx, cx - r * 0.42, cy - r * 0.42, p, p, p, '#ffffff');
  ctx.globalAlpha = 1;
}

/**
 * Dibuja la cápsula de incubación / núcleo dentro de `opts.bounds`, según la fase.
 *
 * - 'egg':      cápsula sellada; glow interior tenue latiendo lento.
 * - 'hatching': carcasa que VIBRA (jitter con `anim`); el sello se ilumina y el
 *               glow interior sube con `progress`.
 * - 'hatched':  las placas-compuerta se separan y el núcleo flota/pulsa con su color.
 *
 * Framework-agnóstico: recibe el ctx, LEE la fase, no muta nada. Firma IDÉNTICA a
 * la anterior (IncubatorScreen no necesita cambios para el dibujo).
 */
export function drawNucleoEgg(
  ctx: CanvasRenderingContext2D,
  phase: HatchPhase,
  opts: DrawEggOptions,
): void {
  const { bounds, palette, progress } = opts;
  const anim = opts.anim ?? 0;
  const cx = bounds.x + bounds.width / 2;
  const cy = bounds.y + bounds.height / 2;
  // Cápsula vertical: más alta que ancha (pod), encajada en la caja.
  const halfW = Math.min(bounds.width * 0.26, bounds.height * 0.2);
  const halfH = halfW * 1.5;
  const p = pixelSize(halfW);

  if (phase === 'hatched') {
    // Flote suave del núcleo con el reloj de animación.
    const floatY = Math.sin(anim * Math.PI * 2) * halfH * 0.05;
    ctx.save();
    // Placas-compuerta separadas hacia los lados (abiertas).
    const split = halfW * 0.55;
    drawShell(ctx, cx, cy, halfW, halfH, p, split);
    ctx.restore();
    // Glow residual + núcleo revelado flotando en el centro.
    drawInnerGlow(ctx, cx, cy + floatY, halfW, halfH, p, palette, 0.6, anim);
    drawCore(ctx, cx, cy + floatY, halfW * 0.82, p, palette, anim);
    return;
  }

  // 'egg' | 'hatching': cápsula sellada, con vibración creciente en 'hatching'.
  ctx.save();
  let glow = 0;
  if (phase === 'hatching') {
    // Jitter: amplitud proporcional al progreso (se sacude más cerca de abrir).
    const amp = p * (0.4 + progress * 1.2);
    const jx = Math.sin(anim * Math.PI * 2 * 6) * amp;
    const jy = Math.cos(anim * Math.PI * 2 * 5) * amp * 0.5;
    ctx.translate(Math.round(jx), Math.round(jy));
    glow = progress;
  }
  // Orden: glow interior → vidrio → carcasa sellada → sello encima.
  const innerIntensity = phase === 'hatching' ? 0.3 + 0.7 * progress : 0.15;
  drawInnerGlow(ctx, cx, cy, halfW, halfH, p, palette, innerIntensity, anim);
  drawGlass(ctx, cx, cy, halfW, halfH, p);
  drawShell(ctx, cx, cy, halfW, halfH, p, 0);
  drawSeal(ctx, cx, cy, halfH, p, palette, glow);
  ctx.restore();
}
