// Constantes de diseño del dominio Nucleo (nacimiento + hatching).
// Todas exportadas para que tests y crianza/ puedan referenciarlas sin
// hardcodear números mágicos.

/** Límite inferior universal de los stats clampeables (energy/bond/affinity). */
export const STAT_MIN = 0;
/** Límite superior universal de los stats clampeables. */
export const STAT_MAX = 100;

/** Rango de las afinidades base derivadas al nacer (inclusivo). */
export const AFFINITY_MIN = 10;
export const AFFINITY_MAX = 40;

/** Energía inicial de un núcleo recién creado (lleno). */
export const INITIAL_ENERGY = 100;

/** Vínculo inicial: bajo, sube con el tiempo al "jugar" (crianza, S2-3). */
export const INITIAL_BOND = 10;

/**
 * Duración del hatching, en ms. Corta a propósito (prototipo):
 * el huevo pasa a 'hatching' en `hatchAt` y a 'hatched' en
 * `hatchAt + HATCH_DURATION_MS`.
 */
export const HATCH_DURATION_MS = 10_000;
