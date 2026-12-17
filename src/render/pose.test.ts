// Helpers PUROS de pose/atlas: selección de pose desde hp, clave del atlas,
// orden de capas. Sin canvas: deterministas y testeables.

import { describe, expect, it } from 'vitest';
import {
  selectPose,
  atlasKey,
  LAYER_ORDER,
  POSES,
  DAMAGED_HP_FRACTION,
} from './pose';

describe('selectPose', () => {
  it('hp<=0 ⇒ broken (aunque esté atacando)', () => {
    expect(selectPose(0, 50)).toBe('broken');
    expect(selectPose(-5, 50)).toBe('broken');
    expect(selectPose(0, 50, true)).toBe('broken');
  });

  it('viva y atacando ⇒ attack', () => {
    expect(selectPose(50, 50, true)).toBe('attack');
    expect(selectPose(10, 50, true)).toBe('attack');
  });

  it('viva, hp bajo el umbral ⇒ damaged', () => {
    // umbral 0.5: 24/50 = 0.48 < 0.5
    expect(selectPose(24, 50)).toBe('damaged');
    expect(DAMAGED_HP_FRACTION).toBe(0.5);
  });

  it('viva y por encima del umbral ⇒ idle', () => {
    expect(selectPose(50, 50)).toBe('idle');
    expect(selectPose(25, 50)).toBe('idle'); // 0.5 no es < 0.5
  });

  it('maxHp<=0 no rompe y no marca damaged', () => {
    expect(selectPose(10, 0)).toBe('idle');
  });

  it('es determinista (misma entrada ⇒ misma pose)', () => {
    expect(selectPose(24, 50)).toBe(selectPose(24, 50));
  });
});

describe('atlasKey', () => {
  it('serializa { layer, variant, pose } a una clave estable', () => {
    expect(atlasKey({ layer: 'head', variant: 2, pose: 'idle' })).toBe('head:2:idle');
    expect(atlasKey({ layer: 'legs', variant: 7, pose: 'broken' })).toBe('legs:7:broken');
  });

  it('claves distintas para entradas distintas (sin colisión)', () => {
    const k1 = atlasKey({ layer: 'leftArm', variant: 1, pose: 'attack' });
    const k2 = atlasKey({ layer: 'rightArm', variant: 1, pose: 'attack' });
    const k3 = atlasKey({ layer: 'leftArm', variant: 1, pose: 'idle' });
    expect(new Set([k1, k2, k3]).size).toBe(3);
  });
});

describe('LAYER_ORDER', () => {
  it('apila en orden tinpet → legs → torso → arms → head', () => {
    expect([...LAYER_ORDER]).toEqual([
      'tinpet',
      'legs',
      'torso',
      'leftArm',
      'rightArm',
      'head',
    ]);
  });

  it('la cabeza se dibuja al final (al frente) y el tinpet primero (al fondo)', () => {
    expect(LAYER_ORDER[0]).toBe('tinpet');
    expect(LAYER_ORDER[LAYER_ORDER.length - 1]).toBe('head');
  });

  it('POSES cubre las 4 poses', () => {
    expect([...POSES]).toEqual(['idle', 'attack', 'damaged', 'broken']);
  });
});
