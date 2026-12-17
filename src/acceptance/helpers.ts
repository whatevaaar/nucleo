// helpers.ts — fixtures PUROS para la SUITE DE ACEPTACIÓN (S4-2).
//
// Reglas de la suite: ejercita SOLO las APIs públicas de los barrels (no toca
// internals de ningún dominio). Estos helpers construyen Bots/Nucleos de prueba
// a partir de piezas reales del catálogo (createPart) para que los escenarios de
// aceptación reflejen datos de producción, no fixtures inventados.
//
// Comentarios en español; identificadores en inglés (igual que el resto del repo).

import type { Bot, Nucleo, Part, Slot } from '../shared';
import { createNucleo } from '../nucleo';
import { buildBot, createPart } from '../taller';
import type { BattleConfig } from '../combate';

/** Los 5 slots en orden estable (contrato del armado). */
export const SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/**
 * Deriva una seed de pieza distinta por slot a partir de una seed base.
 * Determinista: mismo (seed, slot) ⇒ misma pieza. Mezcla multiplicativa + xor,
 * igual patrón que app/opponents, para no colapsar los 4 slots en el mismo arquetipo.
 */
function partSeedFor(seed: number, slotIndex: number): number {
  return (((seed >>> 0) * 0x01000193) ^ (slotIndex * 0x9e3779b1)) >>> 0;
}

/**
 * Construye un Bot completo y válido a partir de una seed usando piezas reales
 * del catálogo (createPart). Mismo seed ⇒ mismo bot (base de replays).
 */
export function botFromSeed(nucleo: Nucleo, seed: number, name?: string): Bot {
  const parts = {} as Record<Slot, Part>;
  SLOTS.forEach((slot, i) => {
    parts[slot] = createPart(partSeedFor(seed, i + 1), slot);
  });
  return buildBot(nucleo, parts, name);
}

/**
 * Sobrescribe el `hp`/`maxHp` de un slot concreto de un bot, devolviendo un bot
 * NUEVO (no muta el original). Útil para forzar escenarios de aceptación
 * (p.ej. una cabeza frágil que muere rápido, o una pieza ya rota con hp=0).
 */
export function withPartHp(bot: Bot, slot: Slot, hp: number, maxHp?: number): Bot {
  const base = bot.parts[slot];
  const nextPart: Part = {
    ...base,
    hp,
    maxHp: maxHp ?? base.maxHp,
  };
  return {
    ...bot,
    parts: { ...bot.parts, [slot]: nextPart },
  };
}

/** Copia de un núcleo con la energía fijada (sin pasar por crianza). */
export function withNucleoEnergy(nucleo: Nucleo, energy: number): Nucleo {
  return { ...nucleo, energy };
}

/** Copia de un núcleo con una afinidad fijada a un valor absoluto. */
export function withNucleoAffinity(
  nucleo: Nucleo,
  key: keyof Nucleo['affinities'],
  value: number,
): Nucleo {
  return { ...nucleo, affinities: { ...nucleo.affinities, [key]: value } };
}

/** Ensambla un BattleConfig estándar a partir de dos pares (bot, nucleo) + seed. */
export function battleConfig(
  botA: Bot,
  nucleoA: Nucleo,
  botB: Bot,
  nucleoB: Nucleo,
  seed: number,
): BattleConfig {
  return { botA, nucleoA, botB, nucleoB, seed };
}

/** Un par determinista (nucleo + bot) listo para combatir, derivado de una seed. */
export function fighterFromSeed(seed: number, name?: string): { nucleo: Nucleo; bot: Bot } {
  const nucleo = createNucleo(seed >>> 0, name);
  const bot = botFromSeed(nucleo, seed >>> 0, name);
  return { nucleo, bot };
}
