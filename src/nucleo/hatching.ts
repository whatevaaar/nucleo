// Máquina de hatching PURA, basada en tiempo.
// Modelo temporal:
//   - stage 'egg'      mientras  now <  hatchAt
//   - stage 'hatching' mientras  hatchAt <= now < hatchAt + HATCH_DURATION_MS
//   - stage 'hatched'  cuando    now >= hatchAt + HATCH_DURATION_MS
//
// Todo es puro: getStage no muta; advanceHatching/skipHatch devuelven Nucleo nuevo.

import type { Nucleo, NucleoStage } from '../shared';
import { HATCH_DURATION_MS } from './constants';

/**
 * Calcula el stage temporal esperado de un núcleo en el instante `now`.
 * No lee `nucleo.stage`: es función pura de `hatchAt` + `now`.
 * (El campo persistido se actualiza con `advanceHatching`.)
 */
export function getStage(nucleo: Nucleo, now: number): NucleoStage {
  if (now < nucleo.hatchAt) return 'egg';
  if (now < nucleo.hatchAt + HATCH_DURATION_MS) return 'hatching';
  return 'hatched';
}

/**
 * Devuelve una copia del núcleo con `stage` sincronizado al instante `now`.
 * Inmutable: si el stage ya está al día devuelve el mismo objeto (sin copia),
 * lo que facilita comparaciones por identidad en consumidores.
 */
export function advanceHatching(nucleo: Nucleo, now: number): Nucleo {
  const stage = getStage(nucleo, now);
  if (stage === nucleo.stage) return nucleo;
  return { ...nucleo, stage };
}

/**
 * Atajo para prototipo/tests: lleva el núcleo directo a 'hatched'.
 * No toca `hatchAt` (su valor histórico se conserva); solo fuerza el stage.
 */
export function skipHatch(nucleo: Nucleo): Nucleo {
  if (nucleo.stage === 'hatched') return nucleo;
  return { ...nucleo, stage: 'hatched' };
}
