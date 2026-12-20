import { it, expect } from 'vitest';
import { createDuel, applyInput, legalReactions } from '../duelo';
import { STARTER_PLAYER, CHATARRA_NOVATA, fighterSetup } from '../duelo/rivals';
import { reactionHint } from './ReactionHint';

function scenario(id = 'esquivar', attack = 'rafaga') {
  const state = createDuel({
    seed: 13,
    sideA: fighterSetup('player', 'nuc-a', 'Momo', STARTER_PLAYER),
    sideB: fighterSetup('rival', 'nuc-b', CHATARRA_NOVATA.name, CHATARRA_NOVATA.models),
    pattern: CHATARRA_NOVATA.pattern,
  });
  const card = {
    cardId: id,
    uid: 'r1',
    source: 'legs' as const,
    sourceModelId: state.a.pieces.legs.modelId,
  };
  state.a.hand = [card];
  state.a.energy = 3;
  state.intention = {
    side: 'b',
    steps: [{ source: 'rightArm', cardId: attack, target: 'head', resolved: false }],
  };
  return { state, card };
}
it.each([
  ['esquivar', 'rafaga'],
  ['blindaje-reactivo', 'misil'],
  ['interferencia', 'misil'],
  ['desviar', 'corte'],
  ['senuelo', 'misil'],
])('permite consultar %s antes de %s sin gastar la carta ni energía', (id, attack) => {
  const { state, card } = scenario(id, attack);
  const before = structuredClone(state);
  expect(reactionHint(state, card)).toContain('podrás responder');
  expect(state).toEqual(before);
  const window = applyInput(state, { kind: 'pass', side: 'a' });
  expect(legalReactions(window)).toContainEqual(card);
  const after = applyInput(window, { kind: 'react', uid: card.uid, side: 'a' });
  expect(after.a.hand).not.toContainEqual(card);
  expect(after.a.energy).toBeLessThan(state.a.energy);
});
it('distingue misil guiado, falta de energía, inmovilización y apagado', () => {
  const { state, card } = scenario('esquivar', 'misil');
  expect(reactionHint(state, card)).toContain('Sin ataques compatibles');
  state.a.immobilized = true;
  expect(reactionHint(state, card)).toContain('Inmovilizado');
  state.a.energy = 0;
  expect(reactionHint(state, card)).toContain('Falta energía');
  state.a.overheatedThisRound = true;
  expect(reactionHint(state, card)).toContain('Apagado');
});

it('una reserva inválida no termina el turno y una válida paga solo una vez',()=>{
  const {state,card}=scenario('esquivar','misil');
  const order={kind:'reserve',uid:card.uid,side:'a'} as const;
  expect(applyInput(state,order)).toBe(state);
  state.intention!.steps.push({...state.intention!.steps[0],cardId:'rafaga'});
  expect(reactionHint(state,card)).toContain('Dejas pasar');
  const next=applyInput(state,order);
  expect(next.phase).toBe('endRound');
  expect(next.log.filter(e=>e.type==='reaction')).toHaveLength(1);
  expect(next.a.energy).toBe(state.a.energy-1);
  expect(state.a.hand).toContainEqual(card);
});
