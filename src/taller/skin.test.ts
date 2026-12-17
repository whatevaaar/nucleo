// Determinismo y rango de la skin procedural.

import { describe, expect, it } from 'vitest';
import { generateSkin, PALETTES, SPRITE_VARIANTS_PER_PART } from './skin';

describe('generateSkin', () => {
  it('es determinista: misma seed ⇒ skin idéntica', () => {
    const a = generateSkin(12345);
    const b = generateSkin(12345);
    expect(a).toEqual(b);
  });

  it('seeds distintas divergen', () => {
    const a = generateSkin(1);
    const b = generateSkin(999999);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });

  it('índices dentro del rango de variantes y paleta de la lista', () => {
    for (const seed of [0, 1, 7, 42, 100, 2 ** 31]) {
      const s = generateSkin(seed);
      for (const idx of [s.headIdx, s.bodyIdx, s.torsoIdx, s.armsIdx, s.legsIdx]) {
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThan(SPRITE_VARIANTS_PER_PART);
        expect(Number.isInteger(idx)).toBe(true);
      }
      expect(PALETTES).toContain(s.palette);
    }
  });

  it('expone una lista de paletas no vacía con "Deep Sea"', () => {
    expect(PALETTES.length).toBeGreaterThan(0);
    expect(PALETTES).toContain('Deep Sea');
  });
});
