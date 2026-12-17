// Fábrica de piezas determinista.
// `createPart(seed, slot)` combina un arquetipo de stats (catalog.ts) con una skin
// procedural (skin.ts). Misma seed/slot ⇒ Part equivalente (clave para replays/drops).
//
// El output encaja TAL CUAL en el combate:
//   - piezas accionables (head/brazos) llevan `action` y NO `mobility`.
//   - las piernas llevan `mobility` y NO `action`.
//   - `hp` arranca en `maxHp` (pieza intacta).

import type { Part, Slot } from '../shared';
import { createRng, intRange } from '../shared';
import {
  ARCHETYPE_BY_ID,
  ARCHETYPES_BY_SLOT,
  isLegsArchetype,
  isTorsoArchetype,
  type Archetype,
} from './catalog';
import { generateSkin } from './skin';

/**
 * Mezcla seed + slot en un entero de 32 bits estable y determinista.
 * Así el mismo seed produce elecciones distintas por slot (sin colisiones triviales),
 * y la skin de cada pieza diverge de la elección de arquetipo.
 */
function mixSeed(seed: number, salt: number): number {
  // xorshift-ish de un paso sobre (seed ^ salt); suficiente para decorrelacionar.
  let h = (seed ^ (salt * 0x9e3779b1)) >>> 0;
  h ^= h << 13;
  h ^= h >>> 17;
  h ^= h << 5;
  return h >>> 0;
}

/** Salt por slot (orden estable; parte del contrato determinista). */
const SLOT_SALT: Record<Slot, number> = {
  head: 1,
  leftArm: 2,
  rightArm: 3,
  legs: 4,
  torso: 5,
};

/** Construye una Part concreta a partir de un arquetipo + una skin ya generada. */
function assemblePart(
  archetype: Archetype,
  id: string,
  skin: Part['skin'],
): Part {
  if (isLegsArchetype(archetype)) {
    return {
      id,
      slot: 'legs',
      name: archetype.name,
      skin,
      maxHp: archetype.maxHp,
      hp: archetype.maxHp, // intacta al crearse.
      mobility: { ...archetype.mobility },
    };
  }
  if (isTorsoArchetype(archetype)) {
    return {
      id,
      slot: 'torso',
      name: archetype.name,
      skin,
      maxHp: archetype.maxHp,
      hp: archetype.maxHp, // intacta al crearse.
      armor: { ...archetype.armor },
    };
  }
  return {
    id,
    slot: archetype.slot,
    name: archetype.name,
    skin,
    maxHp: archetype.maxHp,
    hp: archetype.maxHp, // intacta al crearse.
    action: { ...archetype.action },
  };
}

/**
 * Crea una Part determinista para un slot a partir de una seed.
 *
 * Determinismo: elige un arquetipo del catálogo de ese slot con un RNG derivado de
 * (seed, slot), y genera su skin con una seed también derivada. Mismo (seed, slot)
 * ⇒ Part equivalente en valor.
 *
 * @param seed Entero que define la pieza.
 * @param slot Slot para el que se crea la pieza.
 */
export function createPart(seed: number, slot: Slot): Part {
  const candidates = ARCHETYPES_BY_SLOT[slot];
  const salt = SLOT_SALT[slot];

  // Elección de arquetipo con RNG derivado de (seed, slot).
  const pickSeed = mixSeed(seed, salt);
  const rng = createRng(pickSeed);
  const index = intRange(rng, 0, candidates.length - 1);
  const archetype = candidates[index];

  // Skin derivada de otra mezcla para decorrelacionarla de la elección de arquetipo.
  const skin = generateSkin(mixSeed(seed, salt * 101 + 7));

  // Id determinista y legible: arquetipo + seed normalizada (sin crypto/Date).
  const id = `${archetype.id}-${(pickSeed >>> 0).toString(16)}`;

  return assemblePart(archetype, id, skin);
}

/**
 * Crea una Part a partir de un archetypeId concreto (determinista).
 * Útil para drops guionados o para forzar una pieza específica.
 * La skin sigue derivándose de la seed.
 *
 * @throws si el archetypeId no existe en el catálogo.
 */
export function createPartFromArchetype(archetypeId: string, seed: number): Part {
  const archetype = ARCHETYPE_BY_ID[archetypeId];
  if (!archetype) {
    throw new Error(`createPartFromArchetype: archetypeId desconocido "${archetypeId}"`);
  }
  const skin = generateSkin(mixSeed(seed, SLOT_SALT[archetype.slot] * 101 + 7));
  const id = `${archetype.id}-${(seed >>> 0).toString(16)}`;
  return assemblePart(archetype, id, skin);
}
