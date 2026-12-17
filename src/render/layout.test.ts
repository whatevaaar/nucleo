// Helpers puros de layout: fracción de barra clampeada a [0,1] y determinismo del layout.

import { describe, expect, it } from 'vitest';
import {
  fraction,
  barFillRect,
  computeBotLayout,
  type Rect,
} from './layout';

describe('fraction', () => {
  it('fracción normal part/whole', () => {
    expect(fraction(25, 50)).toBe(0.5);
    expect(fraction(50, 50)).toBe(1);
    expect(fraction(0, 50)).toBe(0);
  });

  it('clampea a [0,1]', () => {
    expect(fraction(80, 50)).toBe(1); // sobre 100% ⇒ 1
    expect(fraction(-10, 50)).toBe(0); // negativo ⇒ 0
  });

  it('robusto a divisor <= 0 o NaN ⇒ 0', () => {
    expect(fraction(10, 0)).toBe(0);
    expect(fraction(10, -5)).toBe(0);
    expect(fraction(10, NaN)).toBe(0);
  });
});

describe('barFillRect', () => {
  const track: Rect = { x: 10, y: 20, width: 100, height: 8 };

  it('ancho proporcional a la fracción', () => {
    expect(barFillRect(track, 0.25).width).toBe(25);
    expect(barFillRect(track, 0).width).toBe(0);
    expect(barFillRect(track, 1).width).toBe(100);
  });

  it('clampea fracciones fuera de rango', () => {
    expect(barFillRect(track, 2).width).toBe(100);
    expect(barFillRect(track, -1).width).toBe(0);
  });

  it('conserva x/y/height de la pista', () => {
    const fill = barFillRect(track, 0.5);
    expect(fill.x).toBe(10);
    expect(fill.y).toBe(20);
    expect(fill.height).toBe(8);
  });
});

describe('computeBotLayout', () => {
  const bounds: Rect = { x: 0, y: 0, width: 120, height: 160 };

  it('es determinista: mismos bounds ⇒ mismo layout', () => {
    const a = computeBotLayout(bounds);
    const b = computeBotLayout(bounds);
    expect(a).toEqual(b);
  });

  it('asigna un rect a cada uno de los 5 slots', () => {
    const layout = computeBotLayout(bounds);
    for (const slot of ['head', 'torso', 'leftArm', 'rightArm', 'legs'] as const) {
      const r = layout.slots[slot];
      expect(r.width).toBeGreaterThan(0);
      expect(r.height).toBeGreaterThan(0);
    }
  });

  it('coloca head arriba de legs y los brazos a los lados', () => {
    const { slots } = computeBotLayout(bounds);
    expect(slots.head.y).toBeLessThan(slots.legs.y);
    expect(slots.leftArm.x).toBeLessThan(slots.rightArm.x);
  });

  it('todas las piezas caben dentro de la caja', () => {
    const { slots } = computeBotLayout(bounds);
    for (const slot of ['head', 'torso', 'leftArm', 'rightArm', 'legs'] as const) {
      const r = slots[slot];
      expect(r.x).toBeGreaterThanOrEqual(bounds.x);
      expect(r.y).toBeGreaterThanOrEqual(bounds.y);
      expect(r.x + r.width).toBeLessThanOrEqual(bounds.x + bounds.width + 0.001);
      expect(r.y + r.height).toBeLessThanOrEqual(bounds.y + bounds.height + 0.001);
    }
  });
});
