import { describe, it, expect } from 'vitest';
import { createRng, intRange, chance } from './rng';

// Determinismo: la piedra angular de las peleas fantasma y los replays.

function take(seed: number, n: number): number[] {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => rng());
}

describe('createRng — determinismo', () => {
  it('produce la misma secuencia dos veces para el mismo seed', () => {
    const a = take(42, 16);
    const b = take(42, 16);
    expect(a).toEqual(b);
  });

  it('diverge entre dos seeds distintos', () => {
    const a = take(42, 16);
    const b = take(1337, 16);
    expect(a).not.toEqual(b);
  });

  it('devuelve floats en [0, 1)', () => {
    const rng = createRng(7);
    for (let i = 0; i < 1000; i += 1) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('helpers deterministas', () => {
  it('intRange respeta los límites y es reproducible', () => {
    const run = () => {
      const rng = createRng(99);
      return Array.from({ length: 50 }, () => intRange(rng, 3, 9));
    };
    const first = run();
    expect(run()).toEqual(first);
    for (const v of first) {
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(9);
      expect(Number.isInteger(v)).toBe(true);
    }
  });

  it('chance es reproducible para el mismo seed', () => {
    const run = () => {
      const rng = createRng(2024);
      return Array.from({ length: 50 }, () => chance(rng, 0.5));
    };
    expect(run()).toEqual(run());
  });
});

it('conserva el vector mulberry32 incluso al cruzar el límite de 32 bits', () => {
  expect(take(4294967295, 8)).toEqual([0.8964226141106337,0.189478256739676,0.7156526781618595,0.9440599093213677,0.8452364315744489,0.5391399988438934,0.6804977387655526,0.4755720964167267]);
});
