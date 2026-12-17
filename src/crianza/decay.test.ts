// Decaimiento de energía: ~1 pt/h, clamp a 0, sin bajar si now <= lastSeenAt.

import { describe, expect, it } from 'vitest';
import { applyEnergyDecay, hoursElapsed } from './decay';
import { ENERGY_DECAY_PER_HOUR, MS_PER_HOUR } from './constants';
import { makeNucleo } from './fixtures';

const atHour = (h: number) => h * MS_PER_HOUR;

describe('hoursElapsed', () => {
  it('cuenta horas fraccionarias', () => {
    expect(hoursElapsed(0, atHour(2.5))).toBe(2.5);
  });

  it('es 0 cuando now <= lastSeenAt', () => {
    expect(hoursElapsed(atHour(5), atHour(5))).toBe(0);
    expect(hoursElapsed(atHour(5), atHour(3))).toBe(0);
  });
});

describe('applyEnergyDecay', () => {
  it('baja N puntos tras N horas (a la tasa)', () => {
    const n = makeNucleo({ energy: 100 });
    const decayed = applyEnergyDecay(n, 0, atHour(10));
    expect(decayed.energy).toBe(100 - 10 * ENERGY_DECAY_PER_HOUR);
  });

  it('baja fraccionario en horas fraccionarias', () => {
    const n = makeNucleo({ energy: 50 });
    const decayed = applyEnergyDecay(n, 0, atHour(2.5));
    expect(decayed.energy).toBeCloseTo(50 - 2.5 * ENERGY_DECAY_PER_HOUR, 10);
  });

  it('clampea a 0 (nunca negativo)', () => {
    const n = makeNucleo({ energy: 5 });
    const decayed = applyEnergyDecay(n, 0, atHour(1000));
    expect(decayed.energy).toBe(0);
  });

  it('no baja si now <= lastSeenAt', () => {
    const n = makeNucleo({ energy: 80 });
    expect(applyEnergyDecay(n, atHour(5), atHour(5)).energy).toBe(80);
    expect(applyEnergyDecay(n, atHour(5), atHour(1)).energy).toBe(80);
  });

  it('no muta el input', () => {
    const n = makeNucleo({ energy: 90 });
    const before = n.energy;
    const next = applyEnergyDecay(n, 0, atHour(3));
    expect(next).not.toBe(n);
    expect(n.energy).toBe(before);
  });
});
