// render/battle.ts — HUD de combate (Canvas2D).
// Dibuja, LEYENDO el estado stateful de combate (combate/ BattleState):
//   - barras de HP por pieza de ambos bots,
//   - medidores de carga/enfriamiento por parte accionable,
//   - el medidor de overclock.
//
// Framework-agnóstico: recibe el ctx, LEE el estado, NO muta ni calcula lógica
// de juego (toda la sim vive en combate/). La matemática de fracción/layout es
// pura y vive en layout.ts.

import type { Slot } from '../shared';
import type {
  BattleState,
  FighterState,
  ActionableSlot,
  MeterState,
} from '../combate';
import { fraction, barFillRect, type Rect } from './layout';

/** Orden estable de piezas para dibujar sus barras de HP. */
const HP_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];
/** Orden estable de partes accionables para dibujar sus medidores. */
const METER_SLOTS: readonly ActionableSlot[] = ['head', 'leftArm', 'rightArm'];

/** Colores del HUD (constantes de render, independientes de la paleta del bot). */
export const HUD_COLORS = {
  trackBg: '#1b1b1b',
  trackBorder: '#000000',
  hp: '#4caf50',
  hpLow: '#e53935',
  broken: '#555555',
  charge: '#ffb300',
  cooldown: '#5c6bc0',
  idle: '#37474f',
  overclock: '#ff4081',
  overclockReady: '#ffd740',
  text: '#eeeeee',
} as const;

/** Layout del panel de un combatiente (un lado de la pantalla). */
export interface FighterHudLayout {
  /** Barras de HP por pieza (una por slot). */
  hpBars: Record<Slot, Rect>;
  /** Medidores por parte accionable. */
  meters: Record<ActionableSlot, Rect>;
  /** Barra de overclock. */
  overclock: Rect;
}

/** Layout completo del HUD de batalla (ambos lados). */
export interface BattleHudLayout {
  a: FighterHudLayout;
  b: FighterHudLayout;
}

/**
 * Calcula un layout de HUD por defecto a partir del tamaño del canvas.
 * Determinista y puro (no toca el canvas): mismo tamaño ⇒ mismo layout.
 * Lado 'a' a la izquierda, lado 'b' a la derecha.
 */
export function computeBattleHudLayout(
  canvasWidth: number,
  canvasHeight: number,
): BattleHudLayout {
  const pad = Math.round(canvasWidth * 0.03);
  const panelW = canvasWidth * 0.42;
  const barH = Math.max(8, Math.round(canvasHeight * 0.035));
  const gap = Math.round(barH * 0.5);

  const panel = (originX: number): FighterHudLayout => {
    let y = pad;
    const track = (): Rect => {
      const r: Rect = { x: originX, y, width: panelW, height: barH };
      y += barH + gap;
      return r;
    };
    const hpBars = {} as Record<Slot, Rect>;
    for (const slot of HP_SLOTS) hpBars[slot] = track();
    y += gap; // separador entre HP y medidores.
    const meters = {} as Record<ActionableSlot, Rect>;
    for (const slot of METER_SLOTS) meters[slot] = track();
    y += gap;
    const overclock = track();
    return { hpBars, meters, overclock };
  };

  return {
    a: panel(pad),
    b: panel(canvasWidth - pad - panelW),
  };
}

/** Dibuja el fondo + borde de una pista de barra. */
function drawTrack(ctx: CanvasRenderingContext2D, track: Rect): void {
  ctx.fillStyle = HUD_COLORS.trackBg;
  ctx.fillRect(track.x, track.y, track.width, track.height);
  ctx.strokeStyle = HUD_COLORS.trackBorder;
  ctx.strokeRect(track.x, track.y, track.width, track.height);
}

/** Dibuja el relleno de una barra a partir de una fracción 0..1. */
function drawFill(
  ctx: CanvasRenderingContext2D,
  track: Rect,
  frac: number,
  color: string,
): void {
  const fill = barFillRect(track, frac);
  if (fill.width <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(fill.x, fill.y, fill.width, fill.height);
}

/**
 * Dibuja la barra de HP de UNA pieza, leyendo PieceState (hp/maxHp/broken).
 * Pieza rota ⇒ barra en color "broken"; HP bajo (<30%) ⇒ color de alarma.
 */
export function drawPieceHpBar(
  ctx: CanvasRenderingContext2D,
  piece: FighterState['pieces'][Slot],
  track: Rect,
): void {
  drawTrack(ctx, track);
  if (piece.broken) {
    drawFill(ctx, track, 1, HUD_COLORS.broken);
    return;
  }
  const frac = fraction(piece.hp, piece.maxHp);
  const color = frac < 0.3 ? HUD_COLORS.hpLow : HUD_COLORS.hp;
  drawFill(ctx, track, frac, color);
}

/**
 * Fracción de progreso de un medidor dado su fase y los tiempos efectivos.
 * Puro: en CHARGE avanza elapsed/charge; en COOLDOWN avanza elapsed/cooldown;
 * en IDLE es 0. Devuelve también la fase para elegir color.
 */
export function meterProgress(
  meter: MeterState,
  chargeMs: number,
  cooldownMs: number,
): { phase: MeterState['phase']; frac: number } {
  switch (meter.phase) {
    case 'charge':
      return { phase: 'charge', frac: fraction(meter.elapsedMs, chargeMs) };
    case 'cooldown':
      return { phase: 'cooldown', frac: fraction(meter.elapsedMs, cooldownMs) };
    default:
      return { phase: 'idle', frac: 0 };
  }
}

/**
 * Dibuja el medidor de UNA parte accionable, leyendo MeterState + los tiempos
 * efectivos (charge/cooldown) de los stats congelados del combatiente.
 * Color por fase: carga=ámbar, enfriamiento=azul, idle=pista vacía.
 */
export function drawMeter(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  slot: ActionableSlot,
  track: Rect,
): void {
  drawTrack(ctx, track);
  const action = fighter.stats.actions[slot];
  // Sin acción efectiva (pieza rota/ausente) ⇒ solo la pista vacía.
  if (!action) return;
  const meter = fighter.meters[slot];
  const { phase, frac } = meterProgress(meter, action.charge, action.cooldown);
  if (phase === 'idle') return;
  const color = phase === 'charge' ? HUD_COLORS.charge : HUD_COLORS.cooldown;
  drawFill(ctx, track, frac, color);
}

/**
 * Dibuja la barra de overclock de un combatiente (0..100). Al estar llena
 * usa el color "ready" para señalar que se puede liberar.
 */
export function drawOverclock(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  track: Rect,
): void {
  drawTrack(ctx, track);
  const frac = fraction(fighter.overclock, 100);
  const color = frac >= 1 ? HUD_COLORS.overclockReady : HUD_COLORS.overclock;
  drawFill(ctx, track, frac, color);
}

/** Dibuja el panel completo de HUD de UN combatiente. */
export function drawFighterHud(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  layout: FighterHudLayout,
): void {
  for (const slot of HP_SLOTS) {
    drawPieceHpBar(ctx, fighter.pieces[slot], layout.hpBars[slot]);
  }
  for (const slot of METER_SLOTS) {
    drawMeter(ctx, fighter, slot, layout.meters[slot]);
  }
  drawOverclock(ctx, fighter, layout.overclock);
}

/**
 * Dibuja el HUD de combate COMPLETO (ambos lados) a partir del BattleState.
 * Lee: fighters.a/b → pieces[*].{hp,maxHp,broken}, meters[*].{phase,elapsedMs},
 * stats.actions[*].{charge,cooldown}, overclock. No muta el estado.
 *
 * @param layout Layout opcional; si se omite se calcula del tamaño del canvas.
 */
export function drawBattle(
  ctx: CanvasRenderingContext2D,
  state: BattleState,
  layout?: BattleHudLayout,
): void {
  const resolved =
    layout ??
    computeBattleHudLayout(ctx.canvas.width, ctx.canvas.height);
  drawFighterHud(ctx, state.fighters.a, resolved.a);
  drawFighterHud(ctx, state.fighters.b, resolved.b);
}
