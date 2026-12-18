import { it, expect } from 'vitest';
import { advance, choose, eligible, immediate, voice } from './ritual';
import { experience } from './companion';
import { bootstrapNewGame, gameReducer, INITIAL_STATE } from './gameState';
import type { Nucleo } from '../shared';
const save = bootstrapNewGame(190, 100);
const n: Nucleo = { ...save.nucleos[0], stage: 'hatched', medal: 'Gato', energy: 96 };
it.each([
  ['Oso', 'warm'],
  ['Abeja', 'juggle'],
  ['Gato', 'stalk'],
] as const)('iniciativa de %s', (medal, pose) => {
  const bot = { ...n, medal };
  expect(eligible(bot, [])[pose]).toBeGreaterThan(0);
  expect(eligible(bot, []).stretch).toBeGreaterThan(0);
});
it('recuerda y repite la melodía sin mutar la entrada', () => {
  const notes = [0, 2, 1, 0];
  const bot = experience(n, { kind: 'tune', notes }, 500);
  notes[0] = 2;
  expect(voice(bot, 'hum')).toBe('▂ ▇ ▄ ▂');
  expect(immediate(bot, 600, [])).toBe('hum');
  expect(eligible(structuredClone(bot), []).hum).toBeGreaterThan(0);
  expect(experience(bot, { kind: 'tune', notes: [9, 0, 2, 1] }, 520)).toBe(bot);
});
it('respeta el espacio incluso al recibir una canción', () => {
  let bot = n;
  for (let i = 1; i <= 3; i++) bot = experience(bot, { kind: 'touch' }, i);
  expect(immediate(experience(bot, { kind: 'tune', notes: [0, 1, 2, 1] }, 30), 33, [])).toBe(
    'space',
  );
});
it('descansa y después vuelve a sus actividades', () => {
  const bot = experience(n, { kind: 'nap' }, 100);
  expect(bot.energy).toBe(100);
  expect(immediate(bot, 130, [])).toBe('nap');
  expect(immediate(bot, 8800, [])).toBeUndefined();
});
it('pide reparación y prueba las piezas al terminar', () => {
  const state = gameReducer(
    { ...INITIAL_STATE, save: { ...save, nucleos: [n], damage: ['legs'] } },
    { type: 'mend', now: 500 },
  );
  expect(eligible(n, ['legs']).repair).toBeGreaterThan(0);
  expect(state.save?.damage).toEqual([]);
  expect(immediate(state.save!.nucleos[0], 501, [])).toBe('test');
});
it('recuerda la señal después de celebrar y prioriza el consuelo tras perder', () => {
  const battle = { rival: 'Sol', won: true, draw: false, assist: 'Pulso' };
  const bot = experience(n, { kind: 'battle', battle }, 400);
  expect(immediate(bot, 401, [])).toBe('victory');
  expect(voice(bot, 'practice')).toBe('Pulso');
  const sad = experience(
    experience(bot, { kind: 'loss' }, 10000),
    { kind: 'battle', battle: { ...battle, won: false } },
    10000,
  );
  expect(immediate(sad, 10001, [])).toBe('sad');
});
it('repite el saludo en la siguiente visita', () => {
  const bot = experience(n, { kind: 'greeting' }, 200);
  expect(eligible(bot, []).salute).toBeGreaterThan(0);
});

it('stores four choices without advancing energy decay or duplicating timer events', () => {
  let state = { ...INITIAL_STATE, save: { ...save, nucleos: [n] } };
  for (let count = 0; count < 20; count++) {
    const event = { type: 'observed' as const, count, now: 900 + count };
    const before = state.save.nucleos[0];
    const d = choose(before, []);
    expect(d.pose).not.toEqual(before.life?.history?.recent[0]);
    expect(d).toEqual(choose(structuredClone(before), []));
    const next = gameReducer(state, event);
    expect(gameReducer(next, event)).toBe(next);
    state = { ...next, save: next.save! };
  }
  expect(state.save.lastSeenAt).toBe(save.lastSeenAt);
  expect(state.save.nucleos[0].life?.history?.recent).toHaveLength(4);
  expect(advance(undefined, 'watch').count).toBe(1);
});
