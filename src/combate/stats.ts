// Derivación PURA de stats efectivos a partir de Bot + Nucleo.
// Centraliza la penalización suave de energía y la influencia de las piernas.
// Sin RNG: esto es determinista por construcción (no consume aleatoriedad).

import type { AttackType, Bot, Nucleo, Part, Slot } from '../shared';
import type {
  ActionableSlot,
  EffectiveAction,
  EffectiveStats,
} from './types';

/** Umbral de energía por debajo del cual aplica la penalización suave. */
export const LOW_ENERGY_THRESHOLD = 30;
/** Multiplicador de charge/cooldown bajo penalización de energía. */
export const LOW_ENERGY_TIME_MULT = 1.3;

const ACTIONABLE_SLOTS: ActionableSlot[] = ['head', 'leftArm', 'rightArm'];

/**
 * Factor de poder por energía baja: power * (0.7 + 0.3*energy/100).
 * A energy>=threshold el factor es 1 (sin penalización).
 */
export function energyPowerFactor(energy: number): number {
  if (energy >= LOW_ENERGY_THRESHOLD) return 1;
  return 0.7 + 0.3 * (energy / 100);
}

/** true si la energía está bajo el umbral de penalización. */
export function isLowEnergy(energy: number): boolean {
  return energy < LOW_ENERGY_THRESHOLD;
}

/**
 * Convierte un chargeMod/cooldownMod de piernas (p.ej. +15 = +15%) en un
 * multiplicador. Mod positivo ralentiza; valores en puntos porcentuales.
 */
function modToMultiplier(mod: number): number {
  return 1 + mod / 100;
}

/** Deriva la evasión efectiva (solo de las piernas). */
export function deriveEvasion(bot: Bot): number {
  const legs = bot.parts.legs;
  return legs?.mobility?.evasion ?? 0;
}

/** Base de Velocidad/iniciativa para un bot sin piernas (desempate neutro). */
export const BASE_SPEED = 50;

/**
 * Deriva la Velocidad/iniciativa (combate por turnos). Las piernas la gobiernan:
 * mayor evasión y menor chargeMod (piernas más ágiles) ⇒ más Velocidad. Es un
 * valor de orden (no de tiempo): quien tenga más actúa primero cada ronda.
 * Determinista y entero para un desempate estable.
 */
export function deriveSpeed(bot: Bot): number {
  const legs = bot.parts.legs;
  if (!legs?.mobility) return BASE_SPEED;
  // Piernas ágiles (chargeMod negativo) y evasivas suben la iniciativa.
  return Math.round(BASE_SPEED + legs.mobility.evasion - legs.mobility.chargeMod);
}

/** Deriva la armadura del torso (reduce daño recibido; potencia la Guardia). */
export function deriveArmor(bot: Bot): number {
  return bot.parts.torso?.armor?.armor ?? 0;
}

/**
 * Deriva la acción efectiva de una pieza accionable, aplicando:
 * - modificadores de piernas (charge/cooldown),
 * - penalización de energía (charge/cooldown *1.3, power escalado).
 * Devuelve undefined si la pieza no existe, no tiene acción, o está rota.
 */
export function deriveAction(
  part: Part | undefined,
  legs: Part | undefined,
  energy: number,
): EffectiveAction | undefined {
  if (!part || !part.action) return undefined;
  // Una pieza sin HP arranca rota y no acciona.
  if (part.hp <= 0) return undefined;

  const base = part.action;
  const lowEnergy = isLowEnergy(energy);

  const chargeMult = modToMultiplier(legs?.mobility?.chargeMod ?? 0);
  const cooldownMult = modToMultiplier(legs?.mobility?.cooldownMod ?? 0);
  const energyTimeMult = lowEnergy ? LOW_ENERGY_TIME_MULT : 1;
  const powerFactor = energyPowerFactor(energy);

  return {
    type: base.type,
    power: base.power * powerFactor,
    success: base.success,
    charge: base.charge * chargeMult * energyTimeMult,
    cooldown: base.cooldown * cooldownMult * energyTimeMult,
  };
}

/**
 * Deriva los stats efectivos COMPLETOS del bot para el combate.
 * Es la función pura explícita que pide la spec: todo lo que la sim necesita
 * se congela aquí al inicio de la batalla (afinidades, evasión, acciones).
 */
export function deriveEffectiveStats(bot: Bot, nucleo: Nucleo): EffectiveStats {
  const legs = bot.parts.legs;
  const actions = {} as Record<ActionableSlot, EffectiveAction | undefined>;
  for (const slot of ACTIONABLE_SLOTS) {
    actions[slot] = deriveAction(bot.parts[slot], legs, nucleo.energy);
  }
  return {
    evasion: deriveEvasion(bot),
    speed: deriveSpeed(bot),
    // Copia defensiva para que la sim no mute el núcleo.
    affinities: { ...nucleo.affinities },
    actions,
    armor: deriveArmor(bot),
    lowEnergy: isLowEnergy(nucleo.energy),
  };
}

/** Lista de slots accionables (orden estable para iteración determinista). */
export function actionableSlots(): readonly ActionableSlot[] {
  return ACTIONABLE_SLOTS;
}

/** Todos los slots en orden estable. */
export const ALL_SLOTS: readonly Slot[] = [
  'head',
  'torso',
  'leftArm',
  'rightArm',
  'legs',
];

// Reexport para consumidores que quieran el mapeo tipo→slot por defecto.
export function defaultTypeForSlot(
  slot: ActionableSlot,
  bot: Bot,
): AttackType | undefined {
  return bot.parts[slot]?.action?.type;
}
