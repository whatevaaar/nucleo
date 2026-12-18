import { describe, expect, it } from 'vitest';
import {
  bootstrapNewGame, gameReducer, INITIAL_STATE, resolveInitialSave, type GameState,
} from '../app/gameState';
import {
  canPlayCard, coreHand, finalHp, legalReactions, legalTargets, type DuelInput, type DuelState,
} from '../duelo';
import { damageByTarget, incomingDamage, previewTurn } from '../app/screens/arena/preview';

function start(rival: string) {
  const old = bootstrapNewGame(1, 0);
  old.nucleos[0].name = 'Tuerca';
  const save = resolveInitialSave(old, 1, 60000);
  const home = gameReducer(INITIAL_STATE, { type: 'hydrate', save });
  return gameReducer(home, { type: 'start', rival, now: 60001 });
}

const pulse = coreHand().find(c => c.cardId === 'pulso-basico')!;
function decide(duel: DuelState): DuelInput {
  if (canPlayCard(duel, pulse.uid).ok) {
    return { kind: 'play', side: 'a', uid: pulse.uid, target: 'head' };
  }
  if (duel.phase === 'reactionWindow') {
    return { kind: 'react', side: 'a', uid: legalReactions(duel)[0].uid };
  }
  return { kind: 'pass', side: 'a' };
}

function move(state: GameState, input: DuelInput, index: number) {
  return gameReducer(state, { type: 'move', input, now: 60002 + index });
}

// Referencias capturadas antes de retirar el motor anterior en aa79bd5.
describe.each([
  ['chatarra-novata', 5, 22, 10],
  ['puno-de-hierro', 5, 34, 72],
  ['fantasma-gris', 4, 38, 19],
] as const)('%s', (rival, round, head, torso) => {
  it('reproduce el registro y la partida completa tras interrumpir el duelo', () => {
    let state = start(rival);
    const inputs: DuelInput[] = [];
    while (state.save!.arena!.phase !== 'finished' && inputs.length < 100) {
      const input = decide(state.save!.arena!);
      state = move(state, input, inputs.length);
      inputs.push(input);
    }
    const end = state.save!.arena!;
    expect(end).toMatchObject({ phase: 'finished', round, winner: 'b' });
    expect(finalHp(end)).toMatchObject({ a: { head: 0 }, b: { head, torso } });
    expect(state.save!.memories?.[0]).toContain('Derrota ante ' + end.b.name);
    expect(move(state, inputs[0], inputs.length)).toBe(state);

    const split = Math.floor(inputs.length / 2);
    const partial = inputs.slice(0, split).reduce(move, start(rival));
    const save = resolveInitialSave(structuredClone(partial.save), 99, 60000);
    const restored = gameReducer(INITIAL_STATE, { type: 'hydrate', save });
    expect(restored.screen).toBe('arena');
    const replay = inputs.slice(split).reduce((s, input, i) => move(s, input, split + i), restored);
    expect(replay.save).toEqual(state.save);
  });

  it('la proyección por pieza coincide con el turno confirmado y no cambia el original', () => {
    const state = start(rival);
    const duel = state.save!.arena!;
    const before = structuredClone(duel);
    const amounts = damageByTarget(duel, pulse, false);
    for (const target of legalTargets(duel, pulse.uid)) {
      const input: DuelInput = { kind: 'play', side: 'a', uid: pulse.uid, target };
      const prediction = previewTurn(duel, input);
      const actual = move(state, input, 0).save!.arena!;
      expect(prediction.after).toEqual(actual);
      expect(prediction.lines).toContain('Energía -1');
      expect(amounts[target]).toBe(duel.b.pieces[target].hp - actual.b.pieces[target].hp);
    }
    expect(Object.keys(amounts)).toHaveLength(5);
    expect(duel).toEqual(before);
  });
});

it('deja de anunciar daño al salir de la fase de acción', () => {
  const state = start('chatarra-novata');
  const after = move(state, { kind: 'pass', side: 'a' }, 0);
  expect(incomingDamage(after.save!.arena!)).toEqual({});
});
