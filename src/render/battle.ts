// render/battle.ts — HUD de combate DIEGÉTICO para el "Layout A" (Canvas2D).
//
// Rediseño U-2b (COMBAT_UI §2 "Propuesta A"): mata las 22 barras mudas del HUD
// anterior y pinta, SOBRE cada bot, información legible con texto y números:
//   - HP de la CABEZA de cada bot (siempre; define la derrota), con número.
//   - HP de la PIEZA APUNTADA del enemigo, en grande (la decisión táctica).
//   - etiquetas de ESTADO (🛡 Guardia / ⚡ stun / ◆ escudo) sobre el bot afectado.
//   - un contorno de objetivo sobre la pieza enemiga apuntada.
//
// La barra superior (ronda/turno/Cycles/Overclock) vive en el DOM (CombatScreen),
// no aquí: este módulo solo pinta lo diegético sobre el escenario.
//
// Framework-agnóstico: recibe el ctx + el BattleState + un layout de escena, LEE
// el estado, NO muta ni calcula lógica de juego (la sim vive en combate/). La regla
// "sin fillText en el canvas de combate" queda LEVANTADA para esta pantalla (ver
// COMBAT_UI §2): aquí SÍ usamos texto diegético.

import type { Slot } from '../shared';
import type { BattleState, FighterState, Side } from '../combate';
import type { Rect } from './layout';
import { computeBotLayout } from './layout';

/** Orden estable de piezas (las 5). */
const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Etiquetas cortas por pieza para el HP diegético. */
const SLOT_SHORT: Record<Slot, string> = {
  head: 'Cabeza',
  torso: 'Torso',
  leftArm: 'Brazo izq.',
  rightArm: 'Brazo der.',
  legs: 'Piernas',
};

/** Colores del HUD diegético (independientes de la paleta del bot). */
export const HUD_COLORS = {
  text: '#e6edf3',
  textDim: '#8b98a5',
  hp: '#4caf50',
  hpLow: '#e53935',
  broken: '#555555',
  guard: '#26c6da',
  shield: '#64b5f6',
  stun: '#ffd740',
  target: '#ff4081',
  panelBg: 'rgba(6, 10, 22, 0.72)',
} as const;

/** Cajas de la escena donde van anclados los bots (jugador 'a' izq, enemigo 'b' der). */
export interface BattleSceneLayout {
  a: Rect;
  b: Rect;
}

/** Opciones de dibujo del HUD diegético. */
export interface DrawBattleOptions {
  /** Cajas de los bots (de combatBotBounds). Si se omite, se derivan del canvas. */
  scene?: BattleSceneLayout;
  /** Pieza enemiga actualmente apuntada (para el contorno + HP grande). */
  aimedTarget?: Slot;
}

/** Cajas por defecto: dos mitades (izq/der) ocupando casi todo el canvas. */
function defaultScene(width: number, height: number): BattleSceneLayout {
  const pad = width * 0.04;
  const botW = width * 0.44;
  const top = height * 0.12;
  const botH = (height - top) * 0.82;
  const y = top + (height - top - botH) / 2;
  return {
    a: { x: pad, y, width: botW, height: botH },
    b: { x: width - pad - botW, y, width: botW, height: botH },
  };
}

/** Pinta un texto con un halo oscuro detrás para que sea legible sobre cualquier bot. */
function drawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: {
    size?: number;
    color?: string;
    align?: CanvasTextAlign;
    weight?: string;
  } = {},
): void {
  const size = opts.size ?? 12;
  ctx.save();
  ctx.font = `${opts.weight ?? '600'} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.textAlign = opts.align ?? 'center';
  ctx.textBaseline = 'middle';
  // Halo: trazo oscuro grueso detrás del texto.
  ctx.lineWidth = Math.max(2, size * 0.3);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = opts.color ?? HUD_COLORS.text;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Color del HP según fracción (rojo si bajo, verde si no; gris si roto). */
function hpColor(piece: FighterState['pieces'][Slot]): string {
  if (piece.broken) return HUD_COLORS.broken;
  const frac = piece.maxHp > 0 ? piece.hp / piece.maxHp : 0;
  return frac < 0.3 ? HUD_COLORS.hpLow : HUD_COLORS.hp;
}

/** Texto de HP de una pieza: "N/M" o "rota". */
function hpText(piece: FighterState['pieces'][Slot]): string {
  return piece.broken ? 'rota' : `${piece.hp}/${piece.maxHp}`;
}

/**
 * Dibuja el HP de la CABEZA de un lado, anclado sobre la caja del bot (define la
 * derrota ⇒ siempre visible). Formato: "Cabeza N/M".
 */
function drawHeadHp(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  box: Rect,
): void {
  const head = fighter.pieces.head;
  const cx = box.x + box.width / 2;
  const y = box.y - 10;
  drawLabel(ctx, `Cabeza ${hpText(head)}`, cx, y, {
    size: 13,
    color: hpColor(head),
    weight: '700',
  });
}

/**
 * Dibuja las etiquetas de ESTADO (🛡 Guardia / ◆ escudo / ⚡ stun) apiladas bajo
 * la caja del bot afectado. Nada si no hay estados activos.
 */
function drawStatusTags(
  ctx: CanvasRenderingContext2D,
  fighter: FighterState,
  box: Rect,
): void {
  const tags: { text: string; color: string }[] = [];
  if (fighter.status.guardTurns > 0) {
    tags.push({ text: '🛡 Guardia', color: HUD_COLORS.guard });
  }
  if (fighter.status.shield > 0) {
    tags.push({ text: `◆ Escudo ${fighter.status.shield}`, color: HUD_COLORS.shield });
  }
  if (fighter.status.stunnedTurns > 0) {
    tags.push({ text: '⚡ Aturdido', color: HUD_COLORS.stun });
  }
  const cx = box.x + box.width / 2;
  let y = box.y + box.height + 14;
  for (const tag of tags) {
    drawLabel(ctx, tag.text, cx, y, { size: 12, color: tag.color, weight: '700' });
    y += 17;
  }
}

/**
 * Dibuja, para el ENEMIGO, el HP GRANDE de la pieza apuntada + un contorno sobre
 * esa pieza (la "decisión que importa"). Si la pieza apuntada es la cabeza, no se
 * duplica (ya la pinta drawHeadHp); se dibuja igual el contorno.
 */
function drawAimedTarget(
  ctx: CanvasRenderingContext2D,
  enemy: FighterState,
  box: Rect,
  aimed: Slot,
): void {
  const piece = enemy.pieces[aimed];
  if (!piece) return;
  const partLayout = computeBotLayout(box).slots[aimed];

  // Contorno de objetivo sobre la pieza apuntada.
  ctx.save();
  ctx.strokeStyle = HUD_COLORS.target;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 3]);
  ctx.strokeRect(partLayout.x, partLayout.y, partLayout.width, partLayout.height);
  ctx.restore();

  // HP grande de la pieza apuntada, bajo la caja del enemigo (sobre los estados).
  const cx = box.x + box.width / 2;
  const y = box.y - 28;
  drawLabel(ctx, `◀ ${SLOT_SHORT[aimed]}`, cx, y, {
    size: 12,
    color: HUD_COLORS.target,
    weight: '700',
  });
  drawLabel(ctx, hpText(piece), cx, y - 16, {
    size: 18,
    color: hpColor(piece),
    weight: '800',
  });
}

/**
 * Dibuja el HUD de combate DIEGÉTICO completo (Layout A). Para cada lado:
 *   - HP de la cabeza sobre el bot,
 *   - etiquetas de estado bajo el bot,
 * y para el ENEMIGO, el HP grande + contorno de la pieza apuntada.
 *
 * NO dibuja los bots (eso lo hace drawBot en el controller, antes de esto) ni la
 * barra superior (DOM). Solo LEE el estado; no muta nada.
 *
 * @param state   BattleState de combate/.
 * @param options Escena (cajas de los bots) + pieza apuntada.
 */
export function drawBattle(
  ctx: CanvasRenderingContext2D,
  state: BattleState,
  options: DrawBattleOptions = {},
): void {
  const scene = options.scene ?? defaultScene(ctx.canvas.width, ctx.canvas.height);
  const sides: { side: Side; box: Rect }[] = [
    { side: 'a', box: scene.a },
    { side: 'b', box: scene.b },
  ];
  for (const { side, box } of sides) {
    const fighter = state.fighters[side];
    drawHeadHp(ctx, fighter, box);
    drawStatusTags(ctx, fighter, box);
  }
  // El objetivo apuntado solo aplica al enemigo (lado 'b').
  if (options.aimedTarget) {
    drawAimedTarget(ctx, state.fighters.b, scene.b, options.aimedTarget);
  }
}

/**
 * Hit-test PURO: dada una posición en coordenadas de canvas y la caja del enemigo,
 * devuelve la pieza enemiga bajo el punto (para "tap en pieza = apuntar"), o
 * undefined si el punto cae fuera de toda pieza. Determinista y testeable.
 */
export function pieceAtPoint(
  box: Rect,
  x: number,
  y: number,
): Slot | undefined {
  const layout = computeBotLayout(box);
  for (const slot of ALL_SLOTS) {
    const r = layout.slots[slot];
    if (x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height) {
      return slot;
    }
  }
  return undefined;
}

/** Deriva la escena por defecto para un canvas dado (reexport para la UI/controller). */
export function battleScene(width: number, height: number): BattleSceneLayout {
  return defaultScene(width, height);
}
