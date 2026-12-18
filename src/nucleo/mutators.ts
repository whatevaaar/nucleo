// Mutadores PUROS del núcleo. Todos:
//   - devuelven un Nucleo NUEVO (nunca mutan el input),
//   - clampean a rangos válidos (energy/bond/affinity en [0, 100]).
// Son los puntos de entrada que crianza/ (S2-3) usará para alimentar, entrenar,
// jugar, etc. Aquí viven las INVARIANTES; crianza solo decide el delta.

import type { AttackType, Nucleo, NucleoStage } from '../shared';
import { STAT_MAX, STAT_MIN } from './constants';

/** Afinidades clampeables (coinciden con las claves de Nucleo.affinities). */
export type AffinityKey = AttackType | 'defense';

/** Fija un número dentro de [min, max]. */
function clampStat(value: number, min = STAT_MIN, max = STAT_MAX): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/** Copia con `energy` fijada al valor dado, clampeado a [0, 100]. */
export function withEnergy(nucleo: Nucleo, energy: number): Nucleo {
  return { ...nucleo, energy: clampStat(energy) };
}

/** Copia con `bond` fijado al valor dado, clampeado a [0, 100]. */
export function withBond(nucleo: Nucleo, bond: number): Nucleo {
  return { ...nucleo, bond: clampStat(bond) };
}

/**
 * Copia con una afinidad ajustada por `delta` (positivo o negativo),
 * clampeada a [0, 100]. No muta el `affinities` original (copia nueva).
 */
export function withAffinity(
  nucleo: Nucleo,
  type: AffinityKey,
  delta: number,
): Nucleo {
  const next = clampStat(nucleo.affinities[type] + delta);
  return {
    ...nucleo,
    affinities: { ...nucleo.affinities, [type]: next },
  };
}

/**
 * Copia con el `stage` fijado. No valida transiciones temporales
 * (eso es de hatching.ts); es un setter puro para casos de carga/seed/tests.
 */
export function withStage(nucleo: Nucleo, stage: NucleoStage): Nucleo {
  return { ...nucleo, stage };
}

/**
 * Copia con el `name` fijado (nombre elegido por el jugador en el primer contacto).
 * No valida ni sanea: el saneo (recorte/longitud) vive en names.ts; aquí solo fija.
 */
export function withName(nucleo: Nucleo, name: string): Nucleo {
  return { ...nucleo, name };
}
