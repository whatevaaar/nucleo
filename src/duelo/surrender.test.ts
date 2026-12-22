import { describe, expect, it } from 'vitest';
import { applyInput, createDuel } from './engine';
import { opponent, opening } from './league';
import { CHATARRA_NOVATA, STARTER_PLAYER, fighterSetup } from './rivals';
import { removeCardsOfSource } from './setup';
import type { DuelState } from './types';
import type { Slot } from '../shared';

function match(rival = CHATARRA_NOVATA) {
  return createDuel({
    seed: 21,
    sideA: fighterSetup('player', 'a', 'Riko', STARTER_PLAYER),
    sideB: fighterSetup(rival.id, 'b', rival.name, rival.models),
    pattern: rival.pattern,
  });
}
function breakPieces(s: DuelState, slots: Slot[]) {
  for (const slot of slots) {
    s.b.pieces[slot].hp = 0;
    s.b.pieces[slot].broken = true;
    removeCardsOfSource(s.b, slot);
  }
}
const pass = (s: DuelState) => applyInput(s, { kind: 'finishTurn', side: 'a', uids: [] });

describe('rendición por incapacidad permanente', () => {
  it('termina Chatarra en la misma ronda cuando pierde todo ataque, sin destruir su cabeza', () => {
    const s = match();
    breakPieces(s, ['leftArm', 'rightArm']);
    s.b.pieces.legs.hp = 1;
    const cut = applyInput(s, { kind: 'play', side: 'a', uid: 'core-pulso-basico', target: 'legs' });
    expect(cut.b.pieces.legs.broken).toBe(true);
    const next = pass(cut);
    expect(next.phase).toBe('finished');
    expect(next.round).toBe(s.round);
    expect(next.winner).toBe('a');
    expect(next.finishReason).toBe('surrender');
    expect(next.b.pieces.head.hp).toBeGreaterThan(0);
    expect(s.phase).toBe('playerAction');
  });

  it('Yunque todavía puede atacar desde la cabeza', () => {
    const s = match(opponent({...opening, wins: 1}));
    breakPieces(s, ['leftArm', 'rightArm', 'legs']);
    const next = pass(s);
    expect(next.phase).not.toBe('finished');
    expect(next.finishReason).toBeUndefined();
  });

  it('no confunde desactivación temporal o cartas fuera de mano con incapacidad', () => {
    const s = match();
    breakPieces(s, ['rightArm', 'legs']);
    s.b.pieces.leftArm.disabledTtl = 2;
    s.b.discard.push(...s.b.hand);
    s.b.hand = [];
    const next = pass(s);
    expect(next.phase).not.toBe('finished');
  });

  it('prioriza la derrota del jugador por calor al cierre', () => {
    const s = match();
    breakPieces(s, ['leftArm', 'rightArm', 'legs']);
    s.a.pieces.head.hp = 5;
    s.a.heat = 95;
    const next = pass(s);
    expect(next.winner).toBe('b');
    expect(next.finishReason).toBeUndefined();
  });
});
