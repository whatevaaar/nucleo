// Integración ligera con combate/: un Bot armado por el taller es consumible
// por simulateBattle sin lanzar, y la batalla es determinista desde su seed.

import { describe, expect, it } from 'vitest';
import type { Part, Slot } from '../shared';
import { createNucleo } from '../nucleo';
import { simulateBattle } from '../combate';
import { buildBot } from './build';
import { seedStarterInventory, partsForSlot, type Inventory } from './inventory';

const ALL_SLOTS: Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Toma la primera pieza de cada slot del inventario para armar un bot. */
function firstOfEachSlot(inventory: Inventory): Record<Slot, Part> {
  const picks = {} as Record<Slot, Part>;
  for (const slot of ALL_SLOTS) {
    const forSlot = partsForSlot(inventory, slot);
    expect(forSlot.length).toBeGreaterThanOrEqual(1);
    picks[slot] = forSlot[0];
  }
  return picks;
}

describe('taller ↔ combate', () => {
  it('un Bot armado con seedStarterInventory corre una batalla corta sin lanzar', () => {
    const nucleoA = createNucleo(111);
    const nucleoB = createNucleo(222);
    const botA = buildBot(nucleoA, firstOfEachSlot(seedStarterInventory(111)), 'A', {
      id: 'bot-a',
    });
    const botB = buildBot(nucleoB, firstOfEachSlot(seedStarterInventory(222)), 'B', {
      id: 'bot-b',
    });

    const result = simulateBattle(
      { botA, nucleoA, botB, nucleoB, seed: 1234 },
      { aiSides: { a: true, b: true }, maxTicks: 60 * 30 }, // batalla corta (≤30 s sim).
    );

    expect(result.ticks).toBeGreaterThan(0);
    // Debe haber producido eventos (las IAs accionan sus piezas).
    expect(result.log.length).toBeGreaterThan(0);
    // El resultado está bien formado: HP por pieza presente en ambos lados.
    for (const side of ['a', 'b'] as const) {
      for (const slot of ALL_SLOTS) {
        expect(typeof result.finalHp[side][slot]).toBe('number');
      }
    }
  });

  it('la batalla es determinista desde su seed (mismo resultado)', () => {
    const nucleoA = createNucleo(111);
    const nucleoB = createNucleo(222);
    const botA = buildBot(nucleoA, firstOfEachSlot(seedStarterInventory(111)), 'A', {
      id: 'bot-a',
    });
    const botB = buildBot(nucleoB, firstOfEachSlot(seedStarterInventory(222)), 'B', {
      id: 'bot-b',
    });
    const config = { botA, nucleoA, botB, nucleoB, seed: 7 };
    const opts = { aiSides: { a: true, b: true }, maxTicks: 60 * 20 };

    const r1 = simulateBattle(config, opts);
    const r2 = simulateBattle(config, opts);
    expect(r1.finalHp).toEqual(r2.finalHp);
    expect(r1.ticks).toBe(r2.ticks);
    expect(r1.winner).toBe(r2.winner);
  });
});
