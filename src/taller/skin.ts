// Generación de skin procedural determinista.
// Estilo del "generador de referencia": índices por parte (head/body/arms/legs)
// + una paleta temática elegida de una lista fija.
//
// Misma seed ⇒ misma skin (byte-idéntica). Base del compositor pixel-art (render/, S5).

import type { PartSkin } from '../shared';
import { createRng, intRange, type Rng } from '../shared';

/**
 * Paletas temáticas disponibles, en orden ESTABLE.
 * El orden es parte del contrato determinista: cambiarlo cambia la skin derivada
 * de cada seed. No reordenar. Añadir al final es seguro.
 */
export const PALETTES: readonly string[] = [
  'Deep Sea',
  'Rust Bucket',
  'Neon Circuit',
  'Forest Camo',
  'Magma Core',
  'Arctic Frost',
  'Royal Violet',
  'Gold Rush',
];

/**
 * Cantidad de variantes visuales por parte (índices 0..N-1).
 * Placeholder de v1: el compositor pixel compondrá `index` de cada parte.
 */
export const SPRITE_VARIANTS_PER_PART = 8;

/**
 * Genera una skin procedural determinista a partir de una seed.
 *
 * Orden de consumo del RNG (NO reordenar los existentes sin romper determinismo):
 *   1. headIdx, 2. bodyIdx, 3. armsIdx, 4. legsIdx, 5. palette, 6. torsoIdx.
 * `torsoIdx` se consume AL FINAL (5ª pieza, V-1) para no desplazar los draws
 * previos: las skins derivadas de una seed conservan sus índices head/body/arms/legs.
 *
 * @param seed Entero que define por completo la skin.
 */
export function generateSkin(seed: number): PartSkin {
  const rng: Rng = createRng(seed);
  const headIdx = intRange(rng, 0, SPRITE_VARIANTS_PER_PART - 1);
  const bodyIdx = intRange(rng, 0, SPRITE_VARIANTS_PER_PART - 1);
  const armsIdx = intRange(rng, 0, SPRITE_VARIANTS_PER_PART - 1);
  const legsIdx = intRange(rng, 0, SPRITE_VARIANTS_PER_PART - 1);
  const palette = PALETTES[intRange(rng, 0, PALETTES.length - 1)];
  const torsoIdx = intRange(rng, 0, SPRITE_VARIANTS_PER_PART - 1);
  return { headIdx, bodyIdx, torsoIdx, armsIdx, legsIdx, palette };
}
