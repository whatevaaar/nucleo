// Inventario: helpers puros y starter determinista con una pieza por slot.

import { describe, expect, it } from 'vitest';
import type { Slot } from '../shared';
import {
  EMPTY_INVENTORY,
  addPart,
  removePart,
  partsForSlot,
  findPart,
  seedStarterInventory,
} from './inventory';
import { createPart } from './part';

const ALL_SLOTS: Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

describe('addPart / removePart (puros)', () => {
  it('addPart no muta la entrada y devuelve un array nuevo', () => {
    const part = createPart(1, 'head');
    const next = addPart(EMPTY_INVENTORY, part);
    expect(EMPTY_INVENTORY).toHaveLength(0);
    expect(next).toHaveLength(1);
    expect(next[0]).toBe(part);
  });

  it('addPart es idempotente por id (no duplica)', () => {
    const part = createPart(1, 'head');
    const once = addPart(EMPTY_INVENTORY, part);
    const twice = addPart(once, part);
    expect(twice).toBe(once);
    expect(twice).toHaveLength(1);
  });

  it('removePart quita por id sin mutar', () => {
    const part = createPart(1, 'head');
    const inv = addPart(EMPTY_INVENTORY, part);
    const next = removePart(inv, part.id);
    expect(inv).toHaveLength(1);
    expect(next).toHaveLength(0);
  });

  it('removePart con id inexistente devuelve el mismo inventario', () => {
    const inv = addPart(EMPTY_INVENTORY, createPart(1, 'head'));
    expect(removePart(inv, 'ghost')).toBe(inv);
  });
});

describe('partsForSlot / findPart', () => {
  it('filtra por slot y encuentra por id', () => {
    const inv = seedStarterInventory(123);
    for (const slot of ALL_SLOTS) {
      const forSlot = partsForSlot(inv, slot);
      expect(forSlot.length).toBeGreaterThanOrEqual(1);
      expect(forSlot.every((p) => p.slot === slot)).toBe(true);
      expect(findPart(inv, forSlot[0].id)).toBe(forSlot[0]);
    }
    expect(findPart(inv, 'ghost')).toBeUndefined();
  });
});

describe('seedStarterInventory', () => {
  it('es determinista: misma seed ⇒ mismo inventario', () => {
    expect(seedStarterInventory(42)).toEqual(seedStarterInventory(42));
  });

  it('entrega al menos una pieza por slot (bot armable)', () => {
    const inv = seedStarterInventory(7);
    for (const slot of ALL_SLOTS) {
      expect(partsForSlot(inv, slot).length).toBeGreaterThanOrEqual(1);
    }
  });

  it('todos los ids son únicos', () => {
    const inv = seedStarterInventory(7, 3);
    const ids = new Set(inv.map((p) => p.id));
    expect(ids.size).toBe(inv.length);
  });
});
