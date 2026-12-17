// abilities.ts — HABILIDADES DATA-DRIVEN del combate por turnos v2.
//
// Cada pieza expone 1 habilidad activable, modelada como un AbilityDef (objeto de
// datos). El motor despacha por `effectTags`, NO por slot: ese indirección es el
// hook de expansión "tipo-MTG" (mañana estas defs son cartas). Función pura: la
// habilidad se deriva del Bot (tipo de acción de la pieza) y del estado vivo
// (pieza rota ⇒ sin habilidad).
//
// Reparto por slot (coherente con el catálogo del taller):
//   head     -> 'aim'  fuerte y preciso (cuesta 2 Cycles, cooldown 1 turno)
//   leftArm  -> 'shoot' esquivable      (cuesta 1 Cycle,  sin cooldown)
//   rightArm -> 'melee' pega duro       (cuesta 2 Cycles, cooldown 1 turno)
//   legs     -> 'Reposición': utilidad  (cuesta 1 Cycle,  evade + refund)
//   torso    -> 'Guardia': defensa      (cuesta 1 Cycle,  cooldown 1 turno)

import type { Bot, Slot } from '../shared';
import type { AbilityDef, FighterState } from './types';

/** Costo/cooldown por slot ofensivo (los demás se fijan abajo). */
const OFFENSIVE_PROFILE: Record<
  'head' | 'leftArm' | 'rightArm',
  { cost: number; cooldown: number; name: string }
> = {
  head: { cost: 2, cooldown: 1, name: 'Disparo de Precisión' },
  leftArm: { cost: 1, cooldown: 0, name: 'Ráfaga' },
  rightArm: { cost: 2, cooldown: 1, name: 'Golpe Pesado' },
};

/**
 * Deriva la AbilityDef de una pieza a partir del Bot. Devuelve undefined si la
 * pieza no existe o (para ofensivas) no trae acción. Es PURA y determinista.
 *
 * - head/leftArm/rightArm ⇒ habilidad 'attack' con el tipo nativo de la pieza.
 * - legs ⇒ 'Reposición' (evade + refund de Cycle), utilidad defensiva.
 * - torso ⇒ 'Guardia' (reduce daño el próximo turno, usa armor).
 */
export function deriveAbility(bot: Bot, slot: Slot): AbilityDef | undefined {
  const part = bot.parts[slot];
  if (!part) return undefined;

  if (slot === 'legs') {
    return {
      id: `${part.id}-reposition`,
      slot: 'legs',
      name: 'Reposición',
      cost: 1,
      cooldown: 2,
      effectTags: ['evade', 'refund'],
      needsTarget: false,
    };
  }

  if (slot === 'torso') {
    return {
      id: `${part.id}-guard`,
      slot: 'torso',
      name: 'Guardia',
      cost: 1,
      cooldown: 1,
      effectTags: ['guard'],
      needsTarget: false,
    };
  }

  // Ofensivas: requieren una acción en la pieza.
  const action = part.action;
  if (!action) return undefined;
  const profile = OFFENSIVE_PROFILE[slot];
  return {
    id: `${part.id}-${action.type}`,
    slot,
    name: profile.name,
    cost: profile.cost,
    cooldown: profile.cooldown,
    effectTags: ['attack'],
    needsTarget: true,
    attackType: action.type,
  };
}

/** Los 5 slots en orden estable (determinista). */
const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Deriva el set completo de habilidades (una por pieza) de un bot. */
export function deriveAbilities(bot: Bot): Record<Slot, AbilityDef | undefined> {
  const out = {} as Record<Slot, AbilityDef | undefined>;
  for (const slot of ALL_SLOTS) out[slot] = deriveAbility(bot, slot);
  return out;
}

/**
 * true si la habilidad de `slot` puede usarse YA por `fighter`:
 * existe, la pieza no está rota, no está en cooldown y hay Cycles suficientes.
 */
export function canUseAbility(
  fighter: FighterState,
  slot: Slot,
  cyclesLeft: number,
): boolean {
  const ability = fighter.abilities[slot];
  if (!ability) return false;
  if (fighter.pieces[slot].broken) return false;
  if (fighter.cooldowns[slot] > 0) return false;
  return cyclesLeft >= ability.cost;
}
