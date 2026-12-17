// Constantes de balance del dominio CRIANZA (acople suave).
// Todas exportadas para que tests y UI futura referencien sin hardcodear
// números mágicos. Crianza fija los DELTAS; las invariantes (clamp 0–100)
// viven en los mutadores de nucleo/.

/** Milisegundos en una hora (base para el decaimiento por tiempo). */
export const MS_PER_HOUR = 3_600_000;

/**
 * Tasa de decaimiento de energía: ~1 punto por hora transcurrida desde
 * `lastSeenAt` (ver BUILD_SPEC "Crianza"). Se aplica al cargar, no en segundo
 * plano.
 */
export const ENERGY_DECAY_PER_HOUR = 1;

/** Energía que restaura una sesión de alimentar por defecto. */
export const FEED_AMOUNT = 25;

/**
 * Ganancia de afinidad por sesión de entrenamiento (canal principal de
 * crecimiento). Acción discreta instantánea; el scheduling por tiempo lo
 * envuelve la UI luego.
 */
export const TRAIN_AFFINITY_GAIN = 5;

/** Energía consumida por cada sesión de entrenamiento. */
export const TRAIN_ENERGY_COST = 10;

/** Vínculo (bond) ganado por sesión de jugar. */
export const PLAY_BOND_GAIN = 8;

/**
 * Reparación por defecto (en puntos de HP) cuando `repairPart`/`repairBot` se
 * invocan SIN un `amount` explícito: reparación completa hasta `maxHp`.
 * `Infinity` + el clamp a `maxHp` equivale a "reparar al máximo".
 */
export const REPAIR_AMOUNT = Infinity;
