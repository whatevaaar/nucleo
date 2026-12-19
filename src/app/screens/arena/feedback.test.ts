import { it, expect } from 'vitest';
import { applyInput, createDuel, fighterSetup, STARTER_PLAYER } from '../../../duelo';
import { feedback, pose, actionKind } from './feedback';

function duel() {
  const side = fighterSetup('p','n','Riel',STARTER_PLAYER);
  return createDuel({seed:45,sideA:side,sideB:side});
}
it('solo reproduce los impactos de la entrada actual',()=>{
  const s = duel();
  const hit = applyInput(s,{kind:'play',uid:'core-pulso-basico',target:'head',side:'a'});
  expect(feedback(s,hit).hits).toHaveLength(1);
  expect(feedback(hit,hit).hits).toHaveLength(0);
  expect(pose(undefined)).toBe('');
  expect(actionKind('corte')).toBe('slash');
  expect(actionKind('aplastar')).toBe('hammer');
});
it('detecta reciclaje incluso si se vacía el mazo al robar y hay exilio',()=>{
  const s = duel();
  const next = structuredClone(s);
  s.a.discard = s.a.deck.splice(0,1);
  next.a.deck = [];
  next.a.hand.push(...s.a.discard);
  next.a.exile = [next.a.hand.shift()!];
  expect(feedback(s,next)).toMatchObject({shuffle:true,draw:1,exiled:1});
});
