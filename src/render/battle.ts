// render/battle.ts — HUD de combate POR TURNOS (Canvas2D).
// Dibuja, LEYENDO el estado stateful de combate (combate/ BattleState):
//   - barras de HP por pieza de ambos bots (5 piezas),
//   - estado de cada HABILIDAD (lista / en cooldown / rota),
//   - el medidor de overclock, y un marcador de Guardia/escudo activos.
//
// Framework-agnóstico: recibe el ctx, LEE el estado, NO muta ni calcula lógica
// de juego (toda la sim vive en combate/). La matemática de fracción/layout es
// pura y vive en layout.ts.

import type { Slot } from '../shared';
import type { BattleState, FighterState } from '../combate';
import { fraction, barFillRect, type Rect } from './layout';

/** Orden estable de piezas para dibujar sus barras de HP (las 5). */
const HP_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];
/** Orden estable de slots con habilidad para dibujar su estado (las 5). */
const ABILITY_SLOTS: readonly Slot[] = ['head', 'leftArm', 'rightArm', 'legs', 'torso'];

/** Colores del HUD (constantes de render, independientes de la paleta del bot). */
export const HUD_COLORS = {
  trackBg: '#1b1b1b',
  trackBorder: '#000000',
  hp: '#4caf50',
  hpLow: '#e53935',
  broken: '#555555',
  ready: '#ffb300',
  cooldown: '#5c6bc0',
  idle: '#37474f',
  overclock: '#ff4081',
  overclockReady: '#ffd740',
  guard: '#26c6da',
  text: '#eeeeee',
} as const;

/** Layout del panel de un combatiente (un lado de la pantalla). */
export interface FighterHudLayout {
  /** Barras de HP por pieza (una por slot). */
  hpBars: Record<Slot, Rect>;
  /** Barras de estado de habilidad por slot (lista/cooldown). */
  abilities: Record<Slot, Rect>;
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
  const barH = Math.max(8, Math.round(canvasHeight * 0.03));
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
    y += gap; // separador entre HP y habilidades.
    const abilities = {} as Record<Slot, Rect>;
    for (const slot of ABILITY_SLOTS) abilities[slot] = track();
    y += gap;
    const overclock = track();
    return { hpBars, abilities, overclock };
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
 * Progreso de cooldown de una habilidad (puro): 0 = lista; 1 = recién usada.
 * `remaining` turnos / `total` turnos del cooldown de la AbilityDef.
 */
export function cooldownProgress(remaining: number, total: number): number {
  if (remaining <= 0) return 0;
  if (total <= 0) return 0;
  return fraction(remaining, total);
}

/**
 * Dibuja el estado de UNA habilidad: pista llena (lista) si no está en cooldown
 * ni rota; parcial azul según los turnos de cooldown restantes; "broken" si la
 * pieza está rota o no tiene habilidad.
 */
export function drawAbility(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  slot: Slot,
  track: Rect,
): void {
  drawTrack(ctx, track);
  const ability = fighter.abilities[slot];
  const piece = fighter.pieces[slot];
  if (!ability || piece.broken) {
    drawFill(ctx, track, 1, HUD_COLORS.broken);
    return;
  }
  const remaining = fighter.cooldowns[slot];
  if (remaining > 0) {
    drawFill(ctx, track, cooldownProgress(remaining, ability.cooldown), HUD_COLORS.cooldown);
    return;
  }
  drawFill(ctx, track, 1, HUD_COLORS.ready);
}

/**
 * Dibuja la barra de overclock de un combatiente (0..100). Llena ⇒ color "ready".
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
  // Marcador de Guardia activa: una franja aguamarina sobre la barra de overclock.
  if (fighter.status.guardTurns > 0 || fighter.status.shield > 0) {
    ctx.fillStyle = HUD_COLORS.guard;
    ctx.fillRect(track.x, track.y, track.width, Math.max(2, track.height * 0.2));
  }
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
  for (const slot of ABILITY_SLOTS) {
    drawAbility(ctx, fighter, slot, layout.abilities[slot]);
  }
  drawOverclock(ctx, fighter, layout.overclock);
}

/**
 * Dibuja el HUD de combate COMPLETO (ambos lados) a partir del BattleState.
 * Lee: fighters.a/b → pieces[*].{hp,maxHp,broken}, abilities/cooldowns, status,
 * overclock. No muta el estado.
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
