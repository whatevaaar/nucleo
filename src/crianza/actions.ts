// Acciones de cuidado sobre el NÚCLEO: alimentar, entrenar, jugar.
// Todas puras e inmutables; delegan las invariantes (clamp 0–100) a los
// mutadores de nucleo/ (withEnergy, withAffinity, withBond). Crianza solo
// decide los DELTAS. No reimplementan la penalización de combate.

import type { AttackType, Nucleo } from '../shared';
import { withAffinity, withBond, withEnergy } from '../nucleo';
import {
  FEED_AMOUNT,
  PLAY_BOND_GAIN,
  TRAIN_AFFINITY_GAIN,
  TRAIN_ENERGY_COST,
} from './constants';

/**
 * Alimentar: sube `energy` en `amount` (por defecto FEED_AMOUNT).
 * El clamp a 100 lo hace `withEnergy`.
 */
export function feed(nucleo: Nucleo, amount: number = FEED_AMOUNT): Nucleo {
  return withEnergy(nucleo, nucleo.energy + amount);
}

/**
 * Entrenar: una sesión discreta e instantánea que sube la afinidad de `type`
 * y CONSUME energía. Modela delta + costo; el scheduling por tiempo se puede
 * envolver en UI luego.
 *   - `gain`: ganancia de afinidad (por defecto TRAIN_AFFINITY_GAIN).
 *   - `cost`: energía consumida (por defecto TRAIN_ENERGY_COST).
 * Ambas invariantes (afinidad y energía en [0, 100]) las aplican los mutadores.
 */
export function train(
  nucleo: Nucleo,
  type: AttackType,
  gain: number = TRAIN_AFFINITY_GAIN,
  cost: number = TRAIN_ENERGY_COST,
): Nucleo {
  const trained = withAffinity(nucleo, type, gain);
  return withEnergy(trained, trained.energy - cost);
}

/**
 * Jugar / vincular: sube `bond` en `amount` (por defecto PLAY_BOND_GAIN).
 * El clamp a 100 lo hace `withBond`.
 */
export function play(nucleo: Nucleo, amount: number = PLAY_BOND_GAIN): Nucleo {
  return withBond(nucleo, nucleo.bond + amount);
}
