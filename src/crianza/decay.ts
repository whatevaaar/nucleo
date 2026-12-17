// Decaimiento de energía por tiempo transcurrido.
// Puro: el tiempo entra como parámetro (nada de Date.now() aquí). Se calcula al
// cargar desde `lastSeenAt` (ver BUILD_SPEC: no hay proceso en segundo plano).
// NO reimplementa la penalización energy→stats de combate; solo baja el VALOR
// de energy vía el mutador `withEnergy` de nucleo (que clampea a [0, 100]).

import type { Nucleo } from '../shared';
import { withEnergy } from '../nucleo';
import { ENERGY_DECAY_PER_HOUR, MS_PER_HOUR } from './constants';

/**
 * Horas transcurridas entre `lastSeenAt` y `now` (fraccionarias, nunca < 0).
 * Si `now <= lastSeenAt` devuelve 0 (reloj hacia atrás o sin tiempo nuevo).
 */
export function hoursElapsed(lastSeenAt: number, now: number): number {
  const deltaMs = now - lastSeenAt;
  if (deltaMs <= 0) return 0;
  return deltaMs / MS_PER_HOUR;
}

/**
 * Baja `energy` ~1 pt/h (ENERGY_DECAY_PER_HOUR) según las horas transcurridas
 * desde `lastSeenAt` hasta `now`. El clamp a [0, 100] lo garantiza `withEnergy`.
 * No baja si `now <= lastSeenAt`.
 */
export function applyEnergyDecay(
  nucleo: Nucleo,
  lastSeenAt: number,
  now: number,
): Nucleo {
  const decay = hoursElapsed(lastSeenAt, now) * ENERGY_DECAY_PER_HOUR;
  if (decay === 0) return nucleo;
  return withEnergy(nucleo, nucleo.energy - decay);
}
