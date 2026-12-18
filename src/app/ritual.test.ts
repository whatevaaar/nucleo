import { it, expect } from 'vitest';
import { act, voice } from './ritual';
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
  expect(act(bot, 0, 1, false)).toBe(pose);
  expect(act(bot, 0, 3, false)).toBe('stretch');
});
it('recuerda y repite la melodía sin mutar la entrada', () => {
  const notes = [0, 2, 1, 0];
  const bot = experience(n, { kind: 'tune', notes }, 500);
  notes[0] = 2;
  expect(voice(bot, 'hum')).toBe('▂ ▇ ▄ ▂');
  expect(act(bot, 600, 0, false)).toBe('hum');
  expect(act(structuredClone(bot), 90000, 5, false)).toBe('hum');
  expect(experience(bot, { kind: 'tune', notes: [9, 0, 2, 1] }, 520)).toBe(bot);
});
it('respeta el espacio incluso al recibir una canción', () => {
  let bot = n;
  for (let i = 1; i <= 3; i++) bot = experience(bot, { kind: 'touch' }, i);
  expect(act(experience(bot, { kind: 'tune', notes: [0, 1, 2, 1] }, 30), 33, 1, false)).toBe(
    'space',
  );
});
it('descansa y después vuelve a sus actividades', () => {
  const bot = experience(n, { kind: 'nap' }, 100);
  expect(bot.energy).toBe(100);
  expect(act(bot, 130, 1, false)).toBe('nap');
  expect(act(bot, 8800, 1, false)).toBe('stalk');
});
it('pide reparación y prueba las piezas al terminar', () => {
  const state = gameReducer(
    { ...INITIAL_STATE, save: { ...save, nucleos: [n], damage: ['legs'] } },
    { type: 'mend', now: 500 },
  );
  expect(act(n, 0, 0, true)).toBe('repair');
  expect(state.save?.damage).toEqual([]);
  expect(act(state.save!.nucleos[0], 501, 0, false)).toBe('test');
});
it('recuerda la señal después de celebrar y prioriza el consuelo tras perder', () => {
  const battle = { rival: 'Sol', won: true, draw: false, assist: 'Pulso' };
  const bot = experience(n, { kind: 'battle', battle }, 400);
  expect(act(bot, 401, 0, false)).toBe('victory');
  expect(voice(bot, act(bot, 9000, 5, false))).toBe('Pulso');
  const sad = experience(
    experience(bot, { kind: 'loss' }, 10000),
    { kind: 'battle', battle: { ...battle, won: false } },
    10000,
  );
  expect(act(sad, 10001, 1, false)).toBe('sad');
});
it('repite el saludo en la siguiente visita', () => {
  const bot = experience(n, { kind: 'greeting' }, 200);
  expect(act(bot, 100000, 0, false)).toBe('salute');
});
