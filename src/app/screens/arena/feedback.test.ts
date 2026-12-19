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

it('reparte solo las nuevas y distingue una carta reciclada de una conservada',()=>{
  const s = duel();
  s.phase = 'endRound';
  const next = structuredClone(s);
  next.a.hand = [s.a.hand[0],s.a.hand[2]];
  next.a.deck = [];
  const cue = feedback(s,next,[s.a.hand[0].uid]);
  expect(cue.shuffle).toBe(true);
  expect(cue.dealt).toEqual([s.a.hand[2].uid]);
  expect(cue.buried).not.toContain(s.a.hand[0].uid);
  expect(cue.dealDelay).toBeGreaterThan(cue.mixDelay);
});

it('sincroniza las roturas con el golpe que las provocó',()=>{
  const s=duel();
  const next=structuredClone(s);
  next.log.push(
    {type:'hit',round:1,side:'b',target:'head'},
    {type:'hit',round:1,side:'b',target:'legs'},
    {type:'piece_broken',round:1,side:'a',target:'legs'},
  );
  expect(feedback(s,next).breakBeats).toEqual([1]);
});
