// render/scene.ts — helpers PUROS de ESCENA para las pantallas (V-3).
// Nada aquí toca el canvas: son funciones deterministas y testeables que las
// pantallas (taller/combate/incubadora) consumen para decidir QUÉ dibujar y
// DÓNDE. El dibujo real vive en bot.ts (compositor) y egg.ts (huevo/núcleo).
//
// Comentarios en español; identificadores en inglés.

import type { Bot, Slot } from '../shared';
import type { Rect } from './layout';

/**
 * Fase VISUAL de la eclosión, derivada del stage del núcleo + la cuenta regresiva.
 * - 'egg':      huevo entero (aún no empieza a romper).
 * - 'hatching': el huevo vibra y se agrieta progresivamente.
 * - 'hatched':  el huevo se abrió y revela el núcleo.
 * Es la misma terna que NucleoStage, pero aquí es un dato de RENDER (no toca el
 * dominio) y se acompaña de un `progress` continuo para animar las grietas.
 */
export type HatchPhase = 'egg' | 'hatching' | 'hatched';

/** Resultado del mapeo stage/tiempo → fase visual + progreso de grietas 0..1. */
export interface HatchVisual {
  phase: HatchPhase;
  /**
   * Progreso 0..1 DENTRO de la fase 'hatching' (0 = recién empieza a romper,
   * 1 = a punto de abrir). En 'egg' es 0; en 'hatched' es 1. Determinista.
   */
  progress: number;
}

/**
 * Mapea el stage del núcleo (dominio) + los ms restantes para eclosionar + la
 * duración de la ventana de 'hatching' a una fase visual con progreso continuo.
 *
 * Modelo (coherente con nucleo/hatching.ts):
 *   - stage 'egg'      ⇒ phase 'egg', progress 0.
 *   - stage 'hatching' ⇒ phase 'hatching'; durante esta ventana `remainingMs` cae
 *     de `hatchDurationMs` a 0, así que progress = 1 - remaining/duration.
 *   - stage 'hatched'  ⇒ phase 'hatched', progress 1.
 *
 * Puro y determinista: mismas entradas ⇒ misma salida. `remainingMs` se clampa.
 *
 * @param stage          Stage del núcleo ('egg' | 'hatching' | 'hatched').
 * @param remainingMs    Ms restantes para pasar a 'hatched' (de hatchRemainingMs).
 * @param hatchDurationMs Duración total de la ventana de 'hatching' (HATCH_DURATION_MS).
 */
export function hatchVisual(
  stage: HatchPhase,
  remainingMs: number,
  hatchDurationMs: number,
): HatchVisual {
  if (stage === 'egg') return { phase: 'egg', progress: 0 };
  if (stage === 'hatched') return { phase: 'hatched', progress: 1 };
  // 'hatching': progreso = cuánto de la ventana ya transcurrió.
  const dur = hatchDurationMs > 0 ? hatchDurationMs : 1;
  const rem = remainingMs < 0 ? 0 : remainingMs > dur ? dur : remainingMs;
  const progress = 1 - rem / dur;
  return { phase: 'hatching', progress };
}

/**
 * Entrada mínima que la escena necesita de un combatiente para derivar poses:
 * el hp/maxHp por pieza (del BattleState.fighters[side].pieces). No importa
 * combate/ para no acoplar render a sus tipos: basta esta forma estructural.
 */
export interface SlotHp {
  hp: number;
  maxHp: number;
}
export type FighterPieces = Record<Slot, SlotHp>;

/** Las 5 piezas en orden estable. */
const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/**
 * Superpone el HP EN VIVO de combate sobre un Bot para dibujarlo con drawBot.
 *
 * El compositor (drawBot) deriva la pose de cada pieza de `part.hp/part.maxHp`.
 * En combate, el HP vivo vive en el BattleState, NO en el Bot ensamblado (que
 * tiene el HP "de taller"). Esta función devuelve un CLON superficial del Bot
 * con `parts[slot].hp` = hp vivo, para que drawBot muestre damaged/broken reales
 * sin que haya que cambiar su firma. Puro: no muta el Bot original.
 *
 * Robusto ante bots malformados (p.ej. save viejo sin `torso`): si una pieza no
 * existe en `bot.parts`, se OMITE el slot en vez de spreadear `undefined` (lo que
 * producía un part `{ hp }` SIN skin → crash en drawBot). Defensa #2 del hotfix.
 *
 * @param bot    Bot ensamblado (identidad/variantes/paleta).
 * @param pieces HP vivo por pieza (del fighter del BattleState).
 */
export function withBattleHp(bot: Bot, pieces: FighterPieces): Bot {
  const parts = {} as Bot['parts'];
  for (const slot of ALL_SLOTS) {
    const part = bot.parts[slot];
    // Nunca spreadear un part inexistente: eso fabricaba un part sin `skin`.
    if (!part) continue;
    const live = pieces[slot];
    parts[slot] = live ? { ...part, hp: live.hp } : part;
  }
  return { ...bot, parts };
}

/**
 * Calcula las cajas (Rect) de los dos bots en el campo de combate: jugador a la
 * izquierda, enemigo a la derecha, dejando una banda superior libre para el HUD.
 * Determinista y puro (no toca el canvas): mismo tamaño ⇒ mismas cajas.
 *
 * @param canvasWidth  Ancho del canvas de combate.
 * @param canvasHeight Alto del canvas de combate.
 * @param hudFraction  Fracción superior reservada al HUD (0..1). Default 0.5.
 */
export function combatBotBounds(
  canvasWidth: number,
  canvasHeight: number,
  hudFraction = 0.5,
): { a: Rect; b: Rect } {
  const frac = hudFraction < 0 ? 0 : hudFraction > 0.9 ? 0.9 : hudFraction;
  const top = canvasHeight * frac;
  const fieldH = canvasHeight - top;
  const pad = canvasWidth * 0.04;
  // Cada bot ocupa ~44% del ancho; el centro queda libre para el "choque".
  const botW = canvasWidth * 0.44;
  const botH = fieldH * 0.92;
  const y = top + (fieldH - botH) / 2;
  return {
    a: { x: pad, y, width: botW, height: botH },
    b: { x: canvasWidth - pad - botW, y, width: botW, height: botH },
  };
}

/**
 * Deriva qué slots de un lado están "atacando" ESTE turno a partir del último
 * evento de habilidad ofensiva en el log. Puro: lee una lista de eventos (forma
 * mínima) y devuelve el conjunto de slots del `side` que acaban de accionar.
 *
 * Se usa para la pose `attack` y un flash de golpe: el turno que un bot ataca,
 * su pieza accionante se dibuja en pose de ataque.
 *
 * @param events Log de eventos (forma mínima: type/side/part), más reciente al final.
 * @param side   Lado cuyo ataque buscamos ('a' = jugador, 'b' = enemigo).
 * @param lookback Cuántos eventos recientes inspeccionar (default 1 = el último).
 */
export function attackingSlots(
  events: readonly { type: string; side: string; part?: Slot }[],
  side: string,
  lookback = 1,
): Slot[] {
  const out = new Set<Slot>();
  const start = Math.max(0, events.length - lookback);
  for (let i = events.length - 1; i >= start; i--) {
    const e = events[i];
    if (e.side === side && (e.type === 'ability' || e.type === 'hit') && e.part) {
      out.add(e.part);
    }
  }
  return ALL_SLOTS.filter((s) => out.has(s));
}
