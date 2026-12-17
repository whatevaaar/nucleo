// render/bot.ts — COMPOSITOR de bot por capas (sprite-atlas) + poses por estado.
// Apila las capas en orden `tinpet → piernas → torso → brazos → cabeza`, buscando
// cada pieza en el atlas por { slot/layer, variant, pose } (ver pose.ts). Los
// sprites son placeholders ORIGINALES generados por código (sprites.ts) y
// cacheados offscreen (atlas.ts). Mismo bot+pose ⇒ mismo dibujo (determinista).
//
// Este módulo SÍ toca el canvas (recibe un CanvasRenderingContext2D) pero NO
// contiene lógica de juego ni muta estado: solo LEE el Bot y compone. Toda la
// matemática de posiciones vive en layout.ts; el keying/pose en pose.ts.
//
// V-4: reemplazará la GENERACIÓN de sprites por imágenes cargadas con la misma
// clave de atlas; este compositor NO cambia.

import type { Bot, Part, PartSkin, Slot } from '../shared';
import { resolvePalette } from './palette';
import { computeBotLayout, type BotLayout, type Rect } from './layout';
import { LAYER_ORDER, selectPose, type Pose } from './pose';
import { drawSprite } from './atlas';
import { defaultArmKind, type ArmKind } from './sprites';

/** Opciones de dibujo del bot. */
export interface DrawBotOptions {
  /** Caja donde encajar el bot (coordenadas de canvas). */
  bounds: Rect;
  /** Espeja el bot horizontalmente (útil para el lado 'b' encarado). */
  flip?: boolean;
  /**
   * Pose FORZADA para TODO el bot (idle/attack/damaged/broken). Opcional: si se
   * omite, cada pieza deriva su pose de su hp (pieza con hp=0 ⇒ broken). Mantiene
   * la firma retrocompatible: los llamadores actuales (taller) no la pasan.
   */
  pose?: Pose;
  /**
   * Slots que están atacando ahora mismo (para pose `attack` por pieza). Opcional;
   * se ignora si `pose` fuerza una pose global.
   */
  attacking?: readonly Slot[];
}

/** Atenuación de una pieza rota, para que se distinga de las vivas. */
const BROKEN_ALPHA = 0.4;

/** Índice de variante visual (skinIdx) de cada slot. */
function variantFor(slot: Slot, skin: PartSkin): number {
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

/** Variante del tinpet (chasis) por su tipo: male=0, female=1. */
function tinpetVariant(bot: Bot): number {
  return bot.tinpet === 'female' ? 1 : 0;
}

/**
 * Perfil visual del brazo según su acción (cañón/garra/emisor). Si la pieza no
 * tiene acción, cae al perfil canónico por slot (shoot izq / melee der).
 */
function armKindFor(slot: Extract<Slot, 'leftArm' | 'rightArm'>, part: Part): ArmKind {
  return part.action?.type ?? defaultArmKind(slot);
}

/** Resuelve la pose de UNA pieza: global forzada, o derivada de su hp/ataque. */
function poseForPart(
  part: Part,
  forced: Pose | undefined,
  attacking: boolean,
): Pose {
  if (part.hp <= 0) return 'broken'; // hp=0 SIEMPRE rompe, aun con pose forzada.
  if (forced) return forced;
  return selectPose(part.hp, part.maxHp, attacking);
}

/**
 * Dibuja un bot completo (placeholder pixel-art por capas) dentro de `opts.bounds`.
 * - Resuelve la paleta por-bot (skin de la cabeza, estable; todas coinciden).
 * - Apila capas en orden tinpet → legs → torso → arms → head.
 * - Cada capa se compone desde el atlas por { layer, variant, pose }.
 * - Pieza con hp=0 ⇒ pose broken + atenuada.
 *
 * Framework-agnóstico: recibe el ctx, LEE el bot, no muta nada. DETERMINISTA.
 */
export function drawBot(
  ctx: CanvasRenderingContext2D,
  bot: Bot,
  opts: DrawBotOptions,
): void {
  const layout: BotLayout = computeBotLayout(opts.bounds);
  const flip = opts.flip ?? false;
  const forced = opts.pose;
  const attackingSet = new Set(opts.attacking ?? []);
  // La paleta es por-bot; la skin de la cabeza la define (todas coinciden).
  // Defensa en profundidad: un bot malformado (sin cabeza o sin skin) NO debe
  // dejar la pantalla negra; caemos a una paleta por defecto resuelta por nombre
  // undefined (resolvePalette ya devuelve un fallback estable).
  const paletteName = bot.parts.head?.skin?.palette;
  const palette = resolvePalette(paletteName);

  for (const layer of LAYER_ORDER) {
    if (layer === 'tinpet') {
      // Capa 0: chasis base. Deriva su pose del estado global forzado (o idle).
      drawSprite(ctx, {
        layer,
        variant: tinpetVariant(bot),
        pose: forced && forced !== 'broken' ? forced : 'idle',
        palette,
        paletteName,
        rect: tinpetRect(layout, opts.bounds),
        flip,
        alpha: 1,
      });
      continue;
    }

    const slot: Slot = layer;
    const part = bot.parts[slot];
    // Defensa en profundidad: si la pieza no existe o no tiene skin (bot
    // malformado, p.ej. save viejo sin `torso`), SALTAMOS esa capa en vez de
    // crashear toda la escena. El bot degrada (le falta una capa) pero se dibuja.
    if (!part || !part.skin) continue;
    const rect = layout.slots[slot];
    const pose = poseForPart(part, forced, attackingSet.has(slot));
    const armKind =
      slot === 'leftArm' || slot === 'rightArm' ? armKindFor(slot, part) : undefined;

    drawSprite(ctx, {
      layer,
      variant: variantFor(slot, part.skin),
      pose,
      palette,
      paletteName,
      rect,
      flip,
      alpha: pose === 'broken' ? BROKEN_ALPHA : 1,
      armKind,
    });
  }
}

/**
 * Rectángulo del tinpet: una franja baja bajo las piernas, dentro de la caja.
 * No está en el layout de slots (el tinpet no es una Part); se deriva aquí de
 * la caja de piernas para anclar el chasis bajo el bot.
 */
function tinpetRect(layout: BotLayout, bounds: Rect): Rect {
  const legs = layout.slots.legs;
  const h = layout.cell * 3;
  return {
    x: bounds.x + bounds.width * 0.1,
    y: legs.y + legs.height - layout.cell,
    width: bounds.width * 0.8,
    height: h,
  };
}
