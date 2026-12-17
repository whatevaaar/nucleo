// Nacimiento determinista del núcleo.
// De una `seed` se derivan temperament, afinidades base, energy, bond y hatchAt.
// Invariante innegociable: misma seed ⇒ Nucleo idéntico (base de replays/fantasmas).

import type { AttackType, Nucleo, Temperament } from '../shared';
import { createRng, intRange } from '../shared';
import {
  AFFINITY_MAX,
  AFFINITY_MIN,
  INITIAL_BOND,
  INITIAL_ENERGY,
} from './constants';

/**
 * Temperamentos en orden ESTABLE. El orden es parte del contrato determinista:
 * cambiarlo cambiaría el núcleo derivado de cada seed. No reordenar.
 */
const TEMPERAMENTS: readonly Temperament[] = [
  'aggressive',
  'defensive',
  'balanced',
  'erratic',
];

/**
 * Afinidades en orden ESTABLE de consumo del RNG. Deben coincidir con las
 * claves que consume el combate (shoot/aim/melee/defense). No reordenar.
 */
const AFFINITY_KEYS: readonly (AttackType | 'defense')[] = [
  'shoot',
  'aim',
  'melee',
  'defense',
];

/** Prefijo estable de los ids derivados de seed (ids deterministas, sin RNG host). */
const NUCLEO_ID_PREFIX = 'nucleo';

/**
 * Deriva un id estable y legible a partir de la seed.
 * Determinista a propósito: no usa crypto.randomUUID ni Date.now, de modo que
 * dos núcleos con la misma seed son byte-idénticos (clave para fantasmas/replays).
 * `>>> 0` normaliza a entero sin signo de 32 bits (consistente con el RNG).
 */
function deriveId(seed: number): string {
  return `${NUCLEO_ID_PREFIX}-${(seed >>> 0).toString(16)}`;
}

/**
 * Crea un núcleo determinista a partir de una seed.
 *
 * Orden de consumo del RNG (NO alterar sin romper determinismo):
 *   1. temperament (1 tirada)
 *   2. affinities: shoot, aim, melee, defense (4 tiradas, en ese orden)
 *
 * El resto de campos son constantes de diseño (energy/bond/stage) o derivados
 * directos de la seed (id, hatchAt), sin consumir RNG.
 *
 * @param seed  Entero de 32 bits que define por completo al núcleo.
 * @param name  Nombre opcional; por defecto deriva uno del id.
 */
export function createNucleo(seed: number, name?: string): Nucleo {
  const rng = createRng(seed);

  // 1) Temperamento: índice uniforme sobre la lista estable.
  const temperament = TEMPERAMENTS[intRange(rng, 0, TEMPERAMENTS.length - 1)];

  // 2) Afinidades base: cada clave en orden estable, rango de diseño [MIN, MAX].
  const affinities = {} as Nucleo['affinities'];
  for (const key of AFFINITY_KEYS) {
    affinities[key] = intRange(rng, AFFINITY_MIN, AFFINITY_MAX);
  }

  const id = deriveId(seed);

  return {
    id,
    name: name ?? id,
    seed,
    temperament,
    affinities,
    bond: INITIAL_BOND,
    energy: INITIAL_ENERGY,
    stage: 'egg',
    // El huevo "existe" desde t=0; el reloj de hatching lo gestiona hatching.ts.
    // hatchAt marca el INICIO del hatching; por defecto es inmediato (0).
    hatchAt: 0,
  };
}
