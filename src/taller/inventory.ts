// Inventario del taller: colección de piezas del jugador.
// Estructura simple y serializable (array de Parts, encaja con SaveState.inventory).
// Helpers PUROS: no mutan la entrada, devuelven un inventario nuevo.

import type { Part, Slot } from '../shared';
import { createPart } from './part';

/**
 * Inventario = lista de piezas disponibles en el taller.
 * Se mantiene como alias de `Part[]` a propósito: es lo que persiste SaveState.inventory,
 * así que no inventamos un wrapper nuevo que luego haya que serializar aparte.
 */
export type Inventory = readonly Part[];

/** Inventario vacío (constante reutilizable). */
export const EMPTY_INVENTORY: Inventory = [];

/**
 * Añade una pieza al inventario. Puro: devuelve un array nuevo.
 * Si ya existe una pieza con ese id, la entrada es idempotente (no duplica).
 */
export function addPart(inventory: Inventory, part: Part): Inventory {
  if (inventory.some((p) => p.id === part.id)) return inventory;
  return [...inventory, part];
}

/**
 * Quita la pieza con el id dado. Puro: devuelve un array nuevo.
 * Si el id no existe, devuelve el mismo inventario (sin cambios).
 */
export function removePart(inventory: Inventory, partId: string): Inventory {
  if (!inventory.some((p) => p.id === partId)) return inventory;
  return inventory.filter((p) => p.id !== partId);
}

/** Devuelve todas las piezas de un slot dado (no muta). */
export function partsForSlot(inventory: Inventory, slot: Slot): Part[] {
  return inventory.filter((p) => p.slot === slot);
}

/** Busca una pieza por id, o undefined si no está. */
export function findPart(inventory: Inventory, partId: string): Part | undefined {
  return inventory.find((p) => p.id === partId);
}

/** Todos los slots en orden estable (para sembrar el inventario inicial). */
const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/**
 * Siembra un inventario inicial determinista con AL MENOS una pieza por slot,
 * suficiente para armar un bot completo. Más de una por slot para dar elección.
 *
 * Determinismo: cada pieza se deriva de la seed maestra mezclada con el slot y un
 * índice de variante, de modo que misma seed ⇒ mismo inventario starter.
 *
 * @param seed Seed maestra del jugador/partida.
 * @param variantsPerSlot Cuántas piezas sembrar por slot (por defecto 2).
 */
export function seedStarterInventory(seed: number, variantsPerSlot = 2): Inventory {
  const parts: Part[] = [];
  for (const slot of ALL_SLOTS) {
    for (let v = 0; v < variantsPerSlot; v++) {
      // Seed por pieza: combina seed maestra + offset de variante de forma estable.
      const partSeed = (seed + v * 0x1000193) >>> 0;
      const part = createPart(partSeed, slot);
      // Garantiza unicidad de id si dos variantes cayeran en el mismo arquetipo.
      const unique = parts.some((p) => p.id === part.id)
        ? { ...part, id: `${part.id}-v${v}` }
        : part;
      parts.push(unique);
    }
  }
  return parts;
}
