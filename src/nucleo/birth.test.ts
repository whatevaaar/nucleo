// Determinismo del nacimiento: misma seed ⇒ idéntico; seeds distintas divergen.

import { describe, expect, it } from 'vitest';
import { createNucleo } from './birth';
import {
  AFFINITY_MAX,
  AFFINITY_MIN,
  INITIAL_BOND,
  INITIAL_ENERGY,
} from './constants';

const TEMPERAMENTS = new Set([
  'aggressive',
  'defensive',
  'balanced',
  'erratic',
]);

describe('createNucleo', () => {
  it('es determinista: misma seed ⇒ Nucleo idéntico', () => {
    const a = createNucleo(12345);
    const b = createNucleo(12345);
    expect(a).toEqual(b);
    // Idéntico también en estructuras anidadas (no referencia compartida pero igual valor).
    expect(a.affinities).toEqual(b.affinities);
  });

  it('seeds distintas divergen (temperament o afinidades)', () => {
    const a = createNucleo(1);
    const b = createNucleo(999999);
    // Al menos un campo derivado difiere.
    const diverges =
      a.temperament !== b.temperament ||
      JSON.stringify(a.affinities) !== JSON.stringify(b.affinities);
    expect(diverges).toBe(true);
    // Ids derivados de seed también difieren.
    expect(a.id).not.toBe(b.id);
  });

  it('respeta los valores iniciales de diseño', () => {
    const n = createNucleo(42);
    expect(n.energy).toBe(INITIAL_ENERGY);
    expect(n.bond).toBe(INITIAL_BOND);
    expect(n.stage).toBe('egg');
    expect(n.seed).toBe(42);
  });

  it('deriva un temperament válido del conjunto permitido', () => {
    for (const seed of [0, 1, 2, 3, 7, 100, 2 ** 31]) {
      expect(TEMPERAMENTS.has(createNucleo(seed).temperament)).toBe(true);
    }
  });

  it('afinidades base dentro del rango de diseño [MIN, MAX]', () => {
    for (const seed of [0, 1, 55, 1234, 987654]) {
      const n = createNucleo(seed);
      for (const key of ['shoot', 'aim', 'melee', 'defense'] as const) {
        const v = n.affinities[key];
        expect(v).toBeGreaterThanOrEqual(AFFINITY_MIN);
        expect(v).toBeLessThanOrEqual(AFFINITY_MAX);
        expect(Number.isInteger(v)).toBe(true);
      }
    }
  });

  it('usa el nombre dado o deriva uno del id', () => {
    expect(createNucleo(7, 'Rusty').name).toBe('Rusty');
    const auto = createNucleo(7);
    expect(auto.name).toBe(auto.id);
  });

  it('deriva stats idénticos para seeds equivalentes mod 2^32', () => {
    // El RNG usa `>>> 0`; seed y seed + 2^32 producen el mismo estado interno,
    // así que todos los campos DERIVADOS coinciden (el `seed` crudo persistido
    // conserva el valor original tal cual, por eso se compara aparte).
    const a = createNucleo(5);
    const b = createNucleo(5 + 2 ** 32);
    expect(a.temperament).toBe(b.temperament);
    expect(a.affinities).toEqual(b.affinities);
    expect(a.id).toBe(b.id);
  });
});
