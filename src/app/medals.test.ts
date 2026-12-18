import { expect, it } from 'vitest';
import { animals } from './medals';
import { bootstrapNewGame, gameReducer, INITIAL_STATE, resolveInitialSave } from './gameState';

it.each(animals)('la medalla %s y los dos nombres sobreviven a una recarga', (medal) => {
  const save = bootstrapNewGame(42, 10);
  const initial = gameReducer(INITIAL_STATE, { type: 'hydrate', save });
  const awake = gameReducer(initial, { type: 'insertMedal', medal, now: 20 });
  const resume = gameReducer(INITIAL_STATE, {
    type: 'hydrate',
    save: resolveInitialSave(awake.save!, 1, 90000),
  });
  expect(resume.screen).toBe('incubadora');
  expect(resume.save!.nucleos[0]).toMatchObject({ medal, seed: 42, stage: 'hatched' });
  expect(gameReducer(resume, { type: 'insertMedal', medal: 'Gato', now: 90001 })).toBe(resume);
  const home = gameReducer(resume, { type: 'rename', name: 'Luz', now: 90002 });
  const answer = { type: 'introduce', name: '  Emi ', now: 90004 } as const;
  expect(gameReducer(home, answer)).toBe(home);
  const learned = gameReducer(home, { type: 'play', level: 1, now: 90003 });
  expect(gameReducer(learned, { ...answer, name: ' ' })).toBe(learned);
  const friends = gameReducer(learned, answer);
  expect(gameReducer(friends, { ...answer, name: 'otro' })).toBe(friends);
  const restored = resolveInitialSave(friends.save!, 1, 95000);
  expect(restored.nucleos[0]).toMatchObject({ medal, name: 'Luz', playerName: 'Emi', bond: 18 });
});

it('no cambia la identidad de un compañero anterior', () => {
  const save = bootstrapNewGame(20, 10);
  save.nucleos[0].name = 'Luna';
  const home = gameReducer(INITIAL_STATE, {
    type: 'hydrate',
    save: resolveInitialSave(save, 1, 90000),
  });
  expect(home.screen).toBe('crianza');
  expect(gameReducer(home, { type: 'insertMedal', medal: 'Oso', now: 90001 })).toBe(home);
});
