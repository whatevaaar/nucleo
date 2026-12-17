// Máquina de hatching: transiciones egg→hatching→hatched en los tiempos correctos.

import { describe, expect, it } from 'vitest';
import type { Nucleo } from '../shared';
import { createNucleo } from './birth';
import { HATCH_DURATION_MS } from './constants';
import { advanceHatching, getStage, skipHatch } from './hatching';

/** Núcleo base con un hatchAt controlado para probar la línea de tiempo. */
function eggAt(hatchAt: number): Nucleo {
  return { ...createNucleo(1), stage: 'egg', hatchAt };
}

describe('getStage', () => {
  const start = 1_000_000;
  const n = eggAt(start);

  it('es egg antes de hatchAt', () => {
    expect(getStage(n, start - 1)).toBe('egg');
  });

  it('es hatching en [hatchAt, hatchAt + duración)', () => {
    expect(getStage(n, start)).toBe('hatching');
    expect(getStage(n, start + HATCH_DURATION_MS - 1)).toBe('hatching');
  });

  it('es hatched en hatchAt + duración y después', () => {
    expect(getStage(n, start + HATCH_DURATION_MS)).toBe('hatched');
    expect(getStage(n, start + HATCH_DURATION_MS + 999)).toBe('hatched');
  });

  it('no muta el núcleo (pura)', () => {
    const snapshot = JSON.stringify(n);
    getStage(n, start + 5);
    expect(JSON.stringify(n)).toBe(snapshot);
  });
});

describe('advanceHatching', () => {
  const start = 2_000_000;

  it('sincroniza el stage al instante now', () => {
    const egg = eggAt(start);
    expect(advanceHatching(egg, start - 1).stage).toBe('egg');
    expect(advanceHatching(egg, start).stage).toBe('hatching');
    expect(advanceHatching(egg, start + HATCH_DURATION_MS).stage).toBe(
      'hatched',
    );
  });

  it('devuelve copia nueva al cambiar de stage, sin mutar el input', () => {
    const egg = eggAt(start);
    const next = advanceHatching(egg, start);
    expect(next).not.toBe(egg);
    expect(egg.stage).toBe('egg'); // input intacto
    expect(next.stage).toBe('hatching');
  });

  it('devuelve el mismo objeto si el stage ya está al día', () => {
    const egg = eggAt(start);
    expect(advanceHatching(egg, start - 10)).toBe(egg);
  });
});

describe('skipHatch', () => {
  it('lleva cualquier stage a hatched', () => {
    const egg = eggAt(5_000_000);
    const hatched = skipHatch(egg);
    expect(hatched.stage).toBe('hatched');
    expect(egg.stage).toBe('egg'); // no muta el input
  });

  it('conserva hatchAt y demás campos', () => {
    const egg = eggAt(5_000_000);
    const hatched = skipHatch(egg);
    expect(hatched.hatchAt).toBe(egg.hatchAt);
    expect(hatched.seed).toBe(egg.seed);
  });

  it('es idempotente sobre un núcleo ya hatched', () => {
    const already = { ...eggAt(0), stage: 'hatched' as const };
    expect(skipHatch(already)).toBe(already);
  });
});
