// Resolución PURA de impacto: hitChance, tirada, daño y crítico.
// Consume el RNG seedeado de forma explícita y ordenada (clave del determinismo).

import type { Rng } from '../shared';
import type { AttackType } from '../shared';
import type { EffectiveAction, EffectiveStats } from './types';

/** Multiplicador de daño en golpe crítico. */
export const CRIT_MULTIPLIER = 1.5;
/** Probabilidad base de crítico (0–1). */
export const CRIT_CHANCE = 0.15;

/** Afinidad extra que recibe `aim` para que sea "casi inesquivable". */
export const AIM_ACCURACY_BONUS = 25;

/** Limita un valor al rango [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Probabilidad de impacto (0–1).
 * hitChance = clamp(success + affinity[type] - targetEvasion) / 100.
 * `aim` suma un bono de precisión (casi inesquivable); `shoot` queda a merced
 * de la evasión; `melee` depende de su baja precisión base.
 */
export function hitChance(
  action: EffectiveAction,
  attackerAffinities: EffectiveStats['affinities'],
  targetEvasion: number,
): number {
  const affinity = attackerAffinities[action.type] ?? 0;
  const aimBonus = action.type === 'aim' ? AIM_ACCURACY_BONUS : 0;
  const raw = action.success + affinity + aimBonus - targetEvasion;
  return clamp(raw, 0, 100) / 100;
}

/**
 * Daño de un impacto confirmado.
 * damage = power * (0.5 + affinity[type]/100) * crit.
 * Más afinidad del tipo ⇒ más daño (verificable).
 */
export function computeDamage(
  action: EffectiveAction,
  attackerAffinities: EffectiveStats['affinities'],
  crit: boolean,
): number {
  const affinity = attackerAffinities[action.type] ?? 0;
  const base = action.power * (0.5 + affinity / 100);
  const critMult = crit ? CRIT_MULTIPLIER : 1;
  // Redondeo a entero: el HP es entero, evita deriva de punto flotante.
  return Math.round(base * critMult);
}

/** Resultado determinista de una resolución de impacto. */
export interface ResolveResult {
  hit: boolean;
  crit: boolean;
  damage: number;
  attackType: AttackType;
}

/**
 * Resuelve un ataque consumiendo EXACTAMENTE dos valores del RNG en orden:
 * 1) tirada de impacto, 2) tirada de crítico. El orden fijo es lo que hace
 * la batalla replayable. Si falla el impacto, el crítico igual se tira para
 * mantener el consumo de RNG constante entre ramas (determinismo estable).
 */
export function resolveAttack(
  rng: Rng,
  action: EffectiveAction,
  attackerAffinities: EffectiveStats['affinities'],
  targetEvasion: number,
): ResolveResult {
  const chanceToHit = hitChance(action, attackerAffinities, targetEvasion);
  const hitRoll = rng();
  const critRoll = rng();
  const hit = hitRoll < chanceToHit;
  const crit = hit && critRoll < CRIT_CHANCE;
  const damage = hit ? computeDamage(action, attackerAffinities, crit) : 0;
  return { hit, crit, damage, attackType: action.type };
}
