// render/egg.ts — dibujo del HUEVO / NÚCLEO de la Incubadora (pixel-art original).
// Dibuja la eclosión por fases: egg (huevo entero) → hatching (grietas que crecen
// + vibración) → hatched (el huevo se abre y revela el núcleo brillante).
//
// Este módulo SÍ toca el canvas (recibe un CanvasRenderingContext2D) pero NO
// contiene lógica de dominio ni muta estado: solo LEE la fase/progreso. El mapeo
// stage→fase vive en scene.ts (puro, testeable). Arte ORIGINAL por código (CERO
// assets externos); determinista salvo el jitter opcional (fase de capa UI).
//
// Comentarios en español; identificadores en inglés.

import type { Rect } from './layout';
import type { PaletteColors } from './palette';
import type { HatchPhase } from './scene';

/** Opciones de dibujo del huevo/núcleo. */
export interface DrawEggOptions {
  /** Caja donde encajar el huevo/núcleo (coordenadas de canvas). */
  bounds: Rect;
  /** Paleta del núcleo (da color al core revelado). */
  palette: PaletteColors;
  /**
   * Progreso 0..1 DENTRO de la fase 'hatching' (de scene.hatchVisual): controla
   * cuántas grietas se muestran. Ignorado en 'egg' (0) y 'hatched' (abierto).
   */
  progress: number;
  /**
   * Fase de animación 0..1 (opcional) para la vibración y el pulso del core.
   * Viene de un reloj de la capa UI (rAF/Date.now); por defecto 0 (estático,
   * determinista para tests).
   */
  anim?: number;
}

/** Colores de la cáscara (neutros, fuera de la paleta temática del núcleo). */
const SHELL = {
  base: '#e8e2d0',
  shade: '#c7bfa6',
  line: '#8f876e',
  crack: '#2b2820',
} as const;

/** Grietas deterministas (pares de puntos en coordenadas 0..1 dentro del huevo). */
const CRACKS: ReadonlyArray<ReadonlyArray<[number, number]>> = [
  [[0.5, 0.18], [0.44, 0.34], [0.56, 0.46], [0.48, 0.6]],
  [[0.3, 0.4], [0.42, 0.48], [0.34, 0.62]],
  [[0.7, 0.42], [0.58, 0.52], [0.66, 0.66]],
  [[0.5, 0.6], [0.4, 0.72], [0.52, 0.82]],
  [[0.5, 0.6], [0.62, 0.74], [0.5, 0.86]],
];

/** Dibuja la silueta ovoide del huevo rellena, con un lado sombreado. */
function fillEgg(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = SHELL.base;
  ctx.fill();
  // Sombra del lado derecho (media luna) para dar volumen.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = SHELL.shade;
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.5, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Contorno.
  ctx.lineWidth = Math.max(1, rx * 0.06);
  ctx.strokeStyle = SHELL.line;
  ctx.stroke();
  // Moteado de acento (manchas deterministas).
  ctx.fillStyle = SHELL.line;
  const spots: ReadonlyArray<[number, number, number]> = [
    [-0.35, -0.3, 0.12], [0.2, -0.45, 0.1], [-0.1, 0.1, 0.14], [0.35, 0.25, 0.1],
  ];
  for (const [dx, dy, s] of spots) {
    ctx.beginPath();
    ctx.ellipse(cx + dx * rx, cy + dy * ry, rx * s, ry * s, 0, 0, Math.PI * 2);
    ctx.globalAlpha = 0.25;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

/** Dibuja las primeras `count` grietas (fracción `progress` de las disponibles). */
function drawCracks(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  progress: number,
): void {
  const total = CRACKS.length;
  const shown = Math.min(total, Math.ceil(progress * total));
  ctx.strokeStyle = SHELL.crack;
  ctx.lineWidth = Math.max(1.5, rx * 0.05);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (let i = 0; i < shown; i++) {
    const path = CRACKS[i];
    ctx.beginPath();
    for (let j = 0; j < path.length; j++) {
      // Coordenadas 0..1 → relativas al centro del huevo (−1..1 aprox).
      const x = cx + (path[j][0] - 0.5) * 2 * rx;
      const y = cy + (path[j][1] - 0.5) * 2 * ry;
      if (j === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

/**
 * Dibuja el núcleo revelado: un orbe brillante con la paleta del núcleo + un
 * anillo de acento que pulsa suavemente con `anim`.
 */
function drawCore(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  palette: PaletteColors,
  anim: number,
): void {
  const pulse = 0.85 + 0.15 * Math.sin(anim * Math.PI * 2);
  // Halo exterior.
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.35 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Cuerpo del orbe (degradado por capas: dark → base → light).
  const layers: ReadonlyArray<[number, string]> = [
    [1.0, palette.dark],
    [0.78, palette.base],
    [0.5, palette.light],
    [0.24, palette.accent],
  ];
  for (const [k, color] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r * k, 0, Math.PI * 2);
    ctx.fill();
  }
  // Brillo especular.
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/**
 * Dibuja el huevo/núcleo de la Incubadora dentro de `opts.bounds`, según la fase.
 *
 * - 'egg':      huevo entero, estático.
 * - 'hatching': huevo que VIBRA (jitter con `anim`) y acumula grietas (progress);
 *               un resplandor de la paleta se insinúa entre las grietas.
 * - 'hatched':  dos mitades de cáscara abiertas + el núcleo revelado en el centro.
 *
 * Framework-agnóstico: recibe el ctx, LEE la fase, no muta nada.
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
  const rx = Math.min(bounds.width * 0.32, bounds.height * 0.26);
  const ry = rx * 1.3;

  if (phase === 'hatched') {
    // Cáscara abierta: dos mitades desplazadas hacia los lados.
    const half = ry * 0.9;
    ctx.save();
    ctx.fillStyle = SHELL.shade;
    ctx.strokeStyle = SHELL.line;
    ctx.lineWidth = Math.max(1, rx * 0.06);
    // Mitad izquierda (arco inferior-izquierdo).
    ctx.beginPath();
    ctx.ellipse(cx - rx * 0.7, cy + ry * 0.35, rx * 0.95, half * 0.7, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Mitad derecha.
    ctx.beginPath();
    ctx.ellipse(cx + rx * 0.7, cy + ry * 0.35, rx * 0.95, half * 0.7, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // Núcleo revelado flotando sobre las mitades.
    drawCore(ctx, cx, cy - ry * 0.15, rx * 0.95, palette, anim);
    return;
  }

  // 'egg' | 'hatching': huevo entero, con vibración creciente en 'hatching'.
  ctx.save();
  if (phase === 'hatching') {
    // Jitter: amplitud proporcional al progreso (se sacude más cerca de abrir).
    const amp = rx * 0.06 * (0.3 + progress);
    const jx = Math.sin(anim * Math.PI * 2 * 6) * amp;
    const jy = Math.cos(anim * Math.PI * 2 * 5) * amp * 0.5;
    ctx.translate(jx, jy);
    // Resplandor interior que se filtra por las grietas.
    ctx.globalAlpha = 0.25 + 0.4 * progress;
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 1.1, ry * 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  fillEgg(ctx, cx, cy, rx, ry);
  if (phase === 'hatching') drawCracks(ctx, cx, cy, rx, ry, progress);
  ctx.restore();
}
