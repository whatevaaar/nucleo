import { expect, it } from 'vitest';
import { chassis } from './chassis';
import { bootstrapNewGame, gameReducer, INITIAL_STATE, primaryNucleo } from './gameState';
import { HATCH_DURATION_MS } from '../nucleo';

it('el reloj, acelerar la eclosión y recargar producen el mismo chasis', () => {
  const state = { ...INITIAL_STATE, save: bootstrapNewGame(83, 100) };
  const n = primaryNucleo(state.save)!;
  const now = n.hatchAt + HATCH_DURATION_MS;
  const timed = gameReducer(state, { type: 'advanceHatching', now });
  const skipped = gameReducer(state, { type: 'skipHatch', now: 101 });
  for (const result of [timed, skipped]) {
    const born = primaryNucleo(JSON.parse(JSON.stringify(result.save)))!;
    expect(born.stage).toBe('hatched');
    expect(chassis(born.seed)).toEqual(chassis(n.seed));
  }
});

it('todas las variantes caben en el lienzo y usan la paleta de Riko', () => {
  const looks = Array.from({ length: 512 }, (_, seed) => chassis(seed));
  expect(new Set(looks.map((look) => look.helmet)).size).toBe(8);
  expect(new Set(looks.map((look) => look.colors.y)).size).toBe(8);
  for (const helmet of new Set(looks.map((look) => look.helmet))) {
    expect(helmet.y).toBeGreaterThan(0);
    expect(helmet.y + helmet.sprite.split('\n').length).toBe(23);
  }
  for (const key of ['shoulder', 'boot', 'chest', 'scarf', 'eye'] as const) {
    for (const sprite of new Set(looks.map((look) => look[key]))) {
      expect(sprite.trim()).toMatch(/^[.#bscwyort\n]+$/);
    }
  }
});
