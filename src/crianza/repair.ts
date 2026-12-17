// Reparar / mantenimiento: restaura `hp` de las piezas hacia `maxHp`.
// Puro e inmutable. Opera sobre Part/Bot (dominio shared/taller), no sobre el
// núcleo, así que no aplica ningún mutador de nucleo/. El HP no es un stat
// [0, 100]: se clampea contra el `maxHp` propio de cada pieza.
//
// Por defecto (sin `amount`) la reparación es COMPLETA hasta maxHp
// (REPAIR_AMOUNT = Infinity + clamp). Con un `amount` explícito, repara esa
// cantidad de puntos sin exceder maxHp.

import type { Bot, Part, Slot } from '../shared';
import { REPAIR_AMOUNT } from './constants';

/**
 * Repara una pieza: sube `hp` en `amount` sin pasar de `maxHp` (clamp superior).
 * `amount` por defecto = REPAIR_AMOUNT (reparación completa). No baja hp si
 * `amount` es negativo: se clampea también contra el hp actual (no "daña").
 */
export function repairPart(part: Part, amount: number = REPAIR_AMOUNT): Part {
  const target = part.hp + amount;
  const clamped = Math.min(part.maxHp, Math.max(part.hp, target));
  if (clamped === part.hp) return part;
  return { ...part, hp: clamped };
}

/**
 * Repara TODAS las piezas de un bot con la misma política que `repairPart`.
 * Devuelve un bot nuevo con un mapa `parts` nuevo (no muta el input).
 */
export function repairBot(bot: Bot, amount: number = REPAIR_AMOUNT): Bot {
  const parts = {} as Record<Slot, Part>;
  for (const slot of Object.keys(bot.parts) as Slot[]) {
    parts[slot] = repairPart(bot.parts[slot], amount);
  }
  return { ...bot, parts };
}
