// Resolución de paleta (helper puro): nombre conocido ⇒ colores; desconocido ⇒ fallback.

import { describe, expect, it } from 'vitest';
import { PALETTES } from '../taller';
import { resolvePalette, FALLBACK_PALETTE, PALETTE_COLORS } from './palette';

describe('resolvePalette', () => {
  it('nombre conocido ⇒ sus colores concretos', () => {
    const colors = resolvePalette('Deep Sea');
    expect(colors).toBe(PALETTE_COLORS['Deep Sea']);
    expect(colors.base).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it('cubre TODOS los nombres de paleta de taller', () => {
    for (const name of PALETTES) {
      expect(PALETTE_COLORS[name]).toBeDefined();
      // No cae al fallback para un nombre conocido.
      expect(resolvePalette(name)).not.toBe(FALLBACK_PALETTE);
    }
  });

  it('nombre desconocido ⇒ fallback seguro (no lanza)', () => {
    expect(resolvePalette('No Such Palette')).toBe(FALLBACK_PALETTE);
    expect(resolvePalette('')).toBe(FALLBACK_PALETTE);
  });

  it('todas las entradas tienen los 4 tonos en hex', () => {
    for (const colors of Object.values(PALETTE_COLORS)) {
      for (const tone of [colors.dark, colors.base, colors.light, colors.accent]) {
        expect(tone).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
    }
  });
});
