import { expect, it } from 'vitest';
import { energyPercent } from './energyPercent';

it.each([[26.39229250000001, 26], [99.999, 99], [100, 100], [-0.1, 0], [103, 100]])
  ('shows charge %s as %s without rounding a not-yet-full battery to 100', (raw, label) => {
    expect(energyPercent(raw)).toBe(label);
  });
