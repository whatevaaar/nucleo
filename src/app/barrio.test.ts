import { prizes } from './gameState';
import { it, expect } from 'vitest';
import {
  bootstrapNewGame,
  gameReducer,
  INITIAL_STATE,
  resolveInitialSave,
  type GameState,
} from './gameState';
import { legalReactions } from '../duelo';

function start(seed: number) {
  const old = { ...bootstrapNewGame(seed, 0), schemaVersion: 3 };
  old.nucleos[0].name = 'Riko';
  const save = resolveInitialSave(old, 99, 60000);
  const ready = gameReducer(INITIAL_STATE, { type: 'hydrate', save });
  expect(ready.screen).toBe('crianza');
  expect(save.nucleos[0].name).toBe('Riko');
  expect(save.nucleos[0].seed).toBe(seed);
  return gameReducer(ready, { type: 'start', rival: 'chatarra-novata', now: 60001 });
}
function reload(state: GameState) {
  return gameReducer(INITIAL_STATE, {
    type: 'hydrate',
    save: resolveInitialSave(structuredClone(state.save), 9, 60004),
  });
}
it('preserva una reacción y rechaza cambiar rival durante el duelo', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const s = gameReducer(start(seed), {
      type: 'move',
      input: { kind: 'pass', side: 'a' },
      now: 60002,
    });
    if (s.save?.arena?.phase !== 'reactionWindow') continue;
    const loaded = reload(s);
    expect(loaded.screen).toBe('arena');
    expect(loaded.save?.arena).toEqual(s.save.arena);
    expect(legalReactions(loaded.save!.arena!).length).toBeGreaterThan(0);
    expect(gameReducer(loaded, { type: 'start', rival: 'fantasma-gris', now: 60005 })).toBe(loaded);
    return;
  }
  throw Error('Falta ventana de reacción');
});
it('una victoria persiste, otorga una sola carta y reparar conserva el informe', () => {
  const s = start(3);
  const duel = s.save!.arena!;
  duel.b.pieces.head.hp = 1;
  duel.a.pieces.leftArm.broken = true;
  duel.a.pieces.leftArm.hp = 0;
  const won = gameReducer(s, {
    type: 'move',
    input: { kind: 'play', side: 'a', uid: 'core-pulso-basico', target: 'head' },
    now: 60002,
  });
  expect(won.save?.arena?.winner).toBe('a');
  expect(won.save?.arena?.rewardDiscovery).toBe(true);
  expect(prizes(won.save!).cards[0].rare).toBe(true);
  expect(prizes(reload(won).save!)).toEqual(prizes(won.save!));
  const claimed = reload(
    gameReducer(won, { type: 'claim', model: prizes(won.save!).cards[0].id, now: 60003 }),
  );
  expect(claimed.save?.reward).toBe(prizes(won.save!).cards[0].id);
  expect(claimed.save?.library?.collection).toHaveLength(31);
  expect(gameReducer(claimed, { type: 'claim', model: 'lanzallamas', now: 60005 })).toBe(claimed);
  expect(claimed.save?.damage).toEqual(['leftArm']);
  const repaired = gameReducer(claimed, { type: 'mend', now: 60006 });
  expect(repaired.save?.damage).toEqual([]);
  expect(repaired.save?.arena?.a.pieces.leftArm.broken).toBe(true);
  expect(repaired.save?.memories?.length).toBe(1);
});
it('repetir el mismo ritmo después de volver no da vínculo extra', () => {
  const s = gameReducer(start(8), { type: 'leave', now: 60002 });
  const play = { type: 'play', level: 1, now: 60003 } as const;
  const after = reload(gameReducer(s, play));
  expect(after.save?.nucleos[0].bond).toBeGreaterThan(s.save!.nucleos[0].bond);
  expect(gameReducer(after, play)).toBe(after);
});

it('el vínculo y la última práctica se mantienen al equipar y recargar', () => {
  let s = gameReducer(start(32), { type: 'leave', now: 60002 });
  expect(gameReducer(s, { type: 'play', level: 3, now: 60002 })).toBe(s);
  s = gameReducer(s, { type: 'play', level: 1, now: 60003 });
  s = gameReducer(s, { type: 'train', attack: 'melee', now: 60004 });
  const loadout = { ...s.save!.loadout!, rightArm: 'martillo-hidraulico' };
  expect(
    gameReducer(s, {
      type: 'setLoadout',
      loadout: { ...loadout, leftArm: 'interceptor' },
      now: 60004,
    }),
  ).toBe(s);
  s = gameReducer(s, { type: 'setLoadout', loadout, now: 60004 });
  s = gameReducer(reload(s), { type: 'start', rival: 'fantasma-gris', now: 60005 });
  expect(s.save!.arena!.signal).toEqual({ focus: 'melee', level: 1 });
  expect(s.save!.arena!.a.pieces.rightArm.modelId).toBe('martillo-hidraulico');
});

it('la señal vuelve en la revancha y queda en el recuerdo tras reparar', () => {
  let s = gameReducer(start(73), { type: 'leave', now: 60002 });
  for (const level of [1, 2, 3]) s = gameReducer(s, { type: 'play', level, now: 60003 });
  s = gameReducer(s, { type: 'train', attack: 'aim', now: 60004 });
  s = gameReducer(s, { type: 'start', rival: 'chatarra-novata', now: 60005 });
  const duel = s.save!.arena!;
  const card = duel.a.deck.find(
    (c) =>
      c.cardId === 'marcar' ||
      c.cardId === 'analizar' ||
      c.cardId === 'perforante' ||
      c.cardId === 'esquivar',
  )!;
  s = gameReducer(s, {
    type: 'move',
    input: { kind: 'signal', side: 'a', uid: card.uid },
    now: 60006,
  });
  s = reload(s);
  expect(s.save!.arena!.signal?.used).toBe(card.cardId);
  s.save!.arena!.b.pieces.head.hp = 1;
  s.save!.arena!.a.pieces.leftArm.broken = true;
  s = gameReducer(s, {
    type: 'move',
    input: { kind: 'play', side: 'a', uid: 'core-pulso-basico', target: 'head' },
    now: 60007,
  });
  s = gameReducer(s, { type: 'claim', model: 'skip', now: 60008 });
  s = gameReducer(s, { type: 'mend', now: 60009 });
  s = gameReducer(s, { type: 'start', rival: 'puno-de-hierro', now: 60010 });
  expect(s.save!.arena!.signal).toEqual({ level: 3, focus: 'aim' });
  expect(s.save!.memories?.[0]).toContain('respondió a tu señal');
});
it('guardar otro mazo conserva el duelo en curso y sobrevive a recargar', () => {
  const s = start(72);
  const deck = { name: 'Personal', cards: ['bunker', 'placa', 'vigia', 'asedio', 'iman'] };
  const t = reload(gameReducer(s, { type: 'saveDeck', deck, now: 60002 }));
  expect(t.save?.library?.active).toBe('Personal');
  expect(t.save?.library?.decks).toHaveLength(4);
  expect(t.save?.arena).toEqual(s.save?.arena);
  const u = gameReducer(t, { type: 'saveDeck', deck: { ...deck, cards: [] }, now: 60003 });
  expect(u).toBe(t);
});
