import { expect, it } from 'vitest';
import { applyInput, cardDef, createDuel, fighterSetup, STARTER_PLAYER } from './index';
import { opening, opponent, type League } from './league';
import { roundTactic } from './tactics';
import type { DuelState } from './types';

function battle(wins: League['wins'], adaptation: League['adaptation'] = 'head') {
  const r = opponent({ ...opening, wins, adaptation });
  return createDuel({
    seed: 17,
    sideA: fighterSetup('p','a','Luz',STARTER_PLAYER),
    sideB: fighterSetup(r.id,'b',r.name,r.models),
    pattern: r.pattern,
  });
}

function advance(start: DuelState) {
  let state = start;
  for (let i = 0; i < 10 && state.round === start.round; i++)
    state = applyInput(state, { kind:'pass', side:'a' });
  expect(state.round).toBe(start.round + 1);
  return state;
}

it('Yunque paga los ataques anunciados con su mano ampliada en la segunda ronda', () => {
  const initial = battle(1);
  expect(roundTactic(initial)).toBeUndefined();
  const s = advance(initial);
  expect(roundTactic(s)).toBe('Doble martillo');
  const steps = s.intention!.steps;
  expect(steps.length + s.b.hand.length).toBe(6);
  expect(steps.reduce((sum,step) => sum + cardDef(step.cardId).cost, s.b.energy)).toBe(4);
  s.b.pieces.leftArm.disabledTtl = 1;
  expect(roundTactic(s)).toBeUndefined();
  s.b.pieces.leftArm.disabledTtl = 0;
  s.b.pieces.rightArm.broken = true;
  expect(roundTactic(s)).toBeUndefined();
});

it('dañar el brazo quita la coraza, marca la cabeza y corta las recargas', () => {
  const s = battle(2);
  expect(s.b.pieces.head.shield).toBe(6);
  const hit = applyInput(s, {kind:'play',side:'a',uid:'core-pulso-basico',target:'leftArm'});
  expect(hit.b.pieces.head.shield).toBe(0);
  expect(hit.b.pieces.head.marked).toBe(true);
  expect(roundTactic({...hit,round:3})).toBeUndefined();
  expect(roundTactic({...s,round:3})).toBe('Coraza frontal');
  expect(roundTactic({...s,round:2})).toBeUndefined();
});

it('Rastro térmico mide el calor tras enfriarse y necesita las piernas', () => {
  const s = battle(2, 'arms');
  s.a.heat = 39;
  expect(roundTactic(advance(s))).toBeUndefined();
  s.a.heat = 40;
  const hot = advance(s);
  expect(roundTactic(hot)).toBe('Rastro térmico');
  hot.b.pieces.legs.broken = true;
  expect(roundTactic(hot)).toBeUndefined();
  hot.b.botId = 'fantasma-gris';
  hot.b.pieces.legs.broken = false;
  expect(roundTactic(hot)).toBeUndefined();
});
