// Generador de sprites placeholder ORIGINALES: determinismo, variedad por
// variante/slot y diferencia por pose. Opera sobre la grilla de tonos (sin canvas).

import { describe, expect, it } from 'vitest';
import { generateSprite, gridSizeFor, defaultArmKind } from './sprites';
import type { Layer } from './pose';

const LAYERS: Layer[] = ['tinpet', 'legs', 'torso', 'leftArm', 'rightArm', 'head'];

/** Serializa una grilla a string para comparaciones estructurales. */
function serialize(layer: Layer, variant: number, pose: 'idle' | 'attack' | 'damaged' | 'broken') {
  return JSON.stringify(generateSprite(layer, variant, pose).cells);
}

describe('generateSprite — determinismo', () => {
  it('misma entrada ⇒ misma grilla (byte-idéntica)', () => {
    for (const layer of LAYERS) {
      expect(serialize(layer, 3, 'idle')).toBe(serialize(layer, 3, 'idle'));
    }
  });

  it('respeta el tamaño de grilla declarado por capa', () => {
    for (const layer of LAYERS) {
      const { rows, cols } = gridSizeFor(layer);
      const prog = generateSprite(layer, 0, 'idle');
      expect(prog.rows).toBe(rows);
      expect(prog.cols).toBe(cols);
      expect(prog.cells.length).toBe(rows);
      expect(prog.cells[0].length).toBe(cols);
    }
  });

  it('no produce grillas vacías (hay silueta pintada)', () => {
    for (const layer of LAYERS) {
      const prog = generateSprite(layer, 0, 'idle');
      const painted = prog.cells.flat().filter((t) => t !== 0).length;
      expect(painted).toBeGreaterThan(0);
    }
  });
});

describe('generateSprite — variedad por variante (identidad visual)', () => {
  it('cabezas: las 3 familias (variant 0/1/2) tienen siluetas distintas', () => {
    const a = serialize('head', 0, 'idle');
    const b = serialize('head', 1, 'idle');
    const c = serialize('head', 2, 'idle');
    expect(new Set([a, b, c]).size).toBe(3);
  });

  it('piernas: rueda/pata/oruga (variant 0/1/2) son distintas', () => {
    const a = serialize('legs', 0, 'idle');
    const b = serialize('legs', 1, 'idle');
    const c = serialize('legs', 2, 'idle');
    expect(new Set([a, b, c]).size).toBe(3);
  });

  it('torsos: los 3 volúmenes (variant 0/1/2) son distintos', () => {
    const a = serialize('torso', 0, 'idle');
    const b = serialize('torso', 1, 'idle');
    const c = serialize('torso', 2, 'idle');
    expect(new Set([a, b, c]).size).toBe(3);
  });

  it('brazos: shoot vs melee vs aim producen perfiles distintos', () => {
    const shoot = JSON.stringify(generateSprite('leftArm', 0, 'idle', 'shoot').cells);
    const melee = JSON.stringify(generateSprite('leftArm', 0, 'idle', 'melee').cells);
    const aim = JSON.stringify(generateSprite('leftArm', 0, 'idle', 'aim').cells);
    expect(new Set([shoot, melee, aim]).size).toBe(3);
  });

  it('defaultArmKind: izq=shoot, der=melee', () => {
    expect(defaultArmKind('leftArm')).toBe('shoot');
    expect(defaultArmKind('rightArm')).toBe('melee');
  });
});

describe('generateSprite — poses', () => {
  it('damaged y broken alteran la geometría respecto a idle', () => {
    const idle = serialize('torso', 1, 'idle');
    const damaged = serialize('torso', 1, 'damaged');
    const broken = serialize('torso', 1, 'broken');
    expect(damaged).not.toBe(idle);
    expect(broken).not.toBe(idle);
    expect(broken).not.toBe(damaged);
  });

  it('broken vacía más celdas que idle (fragmentado)', () => {
    const idle = generateSprite('torso', 1, 'idle').cells.flat().filter((t) => t !== 0).length;
    const broken = generateSprite('torso', 1, 'broken').cells.flat().filter((t) => t !== 0).length;
    expect(broken).toBeLessThan(idle);
  });

  it('idle y attack comparten geometría (el flash es de color, no de forma)', () => {
    expect(serialize('head', 2, 'idle')).toBe(serialize('head', 2, 'attack'));
  });

  it('variantes negativas/no enteras no rompen (se normalizan)', () => {
    expect(() => generateSprite('head', -3.7, 'idle')).not.toThrow();
    expect(generateSprite('head', -3, 'idle').rows).toBeGreaterThan(0);
  });
});
