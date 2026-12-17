// render/pose.ts — dimensión POSE del atlas + helpers PUROS de keying/capas.
// Nada aquí toca el canvas: son funciones deterministas y testeables que el
// compositor por capas (bot.ts) y el atlas (atlas.ts) consumen.
//
// El pipeline objetivo (VISUAL_HANDOFF) compone por capas en orden
//   tinpet → piernas → torso → brazos → cabeza
// y cada pieza se busca en un "atlas" keyed por { slot, variant, pose }.
// Este módulo define esa clave, el orden de capas y cómo se deriva la pose.

import type { Slot } from '../shared';

/**
 * Estado visual (pose) de una pieza o del bot completo.
 * - idle:    reposo (pose por defecto).
 * - attack:  acción en curso (leve offset/flash).
 * - damaged: dañada pero viva (tinte/grietas).
 * - broken:  destruida (hp=0) ⇒ gris/fragmentada.
 */
export type Pose = 'idle' | 'attack' | 'damaged' | 'broken';

/** Todas las poses, en orden estable (útil para pre-generar el atlas). */
export const POSES: readonly Pose[] = ['idle', 'attack', 'damaged', 'broken'];

/**
 * Orden de dibujo de las capas (de atrás hacia delante), por VISUAL_HANDOFF:
 *   tinpet (chasis) → piernas → torso → brazos → cabeza.
 * `tinpet` no es un Slot del modelo (es `bot.tinpet`); se dibuja como capa 0.
 */
export type Layer = 'tinpet' | Slot;

/** Capas en orden de apilado (atrás → frente). No reordenar sin motivo visual. */
export const LAYER_ORDER: readonly Layer[] = [
  'tinpet',
  'legs',
  'torso',
  'leftArm',
  'rightArm',
  'head',
];

/**
 * Umbral de daño (fracción de hp restante) por debajo del cual, aún viva, la
 * pieza pasa a pose `damaged`. Encima de él, `idle` (o `attack` si ataca).
 */
export const DAMAGED_HP_FRACTION = 0.5;

/**
 * Deriva la pose de una pieza a partir de su hp y de si está atacando.
 * Determinista y pura (misma entrada ⇒ misma pose):
 *   - hp <= 0                 ⇒ broken.
 *   - attacking (y viva)      ⇒ attack.
 *   - hp/maxHp < umbral       ⇒ damaged.
 *   - en otro caso            ⇒ idle.
 *
 * @param hp        Vida actual de la pieza.
 * @param maxHp     Vida máxima de la pieza.
 * @param attacking Si la pieza está ejecutando su acción (default false).
 */
export function selectPose(hp: number, maxHp: number, attacking = false): Pose {
  if (hp <= 0) return 'broken';
  if (attacking) return 'attack';
  if (maxHp > 0 && hp / maxHp < DAMAGED_HP_FRACTION) return 'damaged';
  return 'idle';
}

/**
 * Clave estable de una entrada del atlas. Identifica UN sprite:
 * el de un `layer` concreto, con una `variant` visual, en una `pose`.
 *
 * `variant` es el índice de skin de la pieza (headIdx/torsoIdx/…); para el
 * tinpet, codifica la variante de chasis (male/female → 0/1). Es la dimensión
 * "archetypeId/skinIdx" del handoff: distintas variantes ⇒ siluetas distintas.
 */
export interface AtlasKeyParts {
  layer: Layer;
  variant: number;
  pose: Pose;
}

/**
 * Serializa una clave de atlas a string estable (para cachear en un Map).
 * Formato: `layer:variant:pose`. Determinista y colisión-libre por construcción.
 */
export function atlasKey({ layer, variant, pose }: AtlasKeyParts): string {
  return `${layer}:${variant}:${pose}`;
}
