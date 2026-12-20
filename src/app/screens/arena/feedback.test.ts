import { it, expect } from 'vitest';
import { applyInput, createDuel, fighterSetup, STARTER_PLAYER } from '../../../duelo';
import { availability } from './ArenaCards';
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
it('baraja al cerrar ronda aunque el robo agote la pila reciclada',()=>{
  const s = duel();
  s.phase = 'endRound';
  s.a.deck = [];
  const keep = [s.a.hand[0].uid];
  const next = applyInput(s,{kind:'keep',side:'a',uids:keep});
  const cue = feedback(s,next,keep);
  expect(cue.shuffle).toBe(true);
  expect(cue.dealt).toHaveLength(4);
  expect(cue.recovered).toEqual([]);
  expect(cue.buried).not.toContain(keep[0]);
  expect(cue.dealDelay).toBeGreaterThan(cue.mixDelay);
});

it.each(['grua','signal'])('recupera desde el cementerio sin barajar con %s',kind=>{
  const s = duel();
  s.a.hand[0].cardId = 'grua';
  s.signal = {focus:'aim',level:2};
  const card = s.a.deck.pop()!;
  card.cardId = 'marcar';
  s.a.discard.push(card);
  const next = applyInput(s,kind === 'grua'
    ? {kind:'play',side:'a',uid:s.a.hand[0].uid}
    : {kind:'signal',side:'a',uid:card.uid});
  expect(next.a.deck).toEqual(s.a.deck);
  expect(feedback(s,next)).toMatchObject({shuffle:false,recovered:[card.uid],draw:1,exiled:kind==='grua'?1:0});
});

it('permite apuntar sin energía solo mientras se pueda usar Overclock',()=>{
  const s = duel();
  s.a.heat = 80;
  s.a.energy = 0;
  const card = s.a.hand[0];
  card.cardId = 'pulso-basico';
  expect(availability(s,card)).toMatchObject({free:true,off:false});
  const next = applyInput(s,{kind:'overclock',side:'a',uid:card.uid,target:'head'});
  expect(next.a.overclockUsed).toBe(true);
  s.a.overclockUsed = true;
  expect(availability(s,card).off).toBe(true);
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

import { fighterBeat } from './feedback';
it('sequences mixed attacks by fighter and distinguishes burst, EM and cooling', () => {
  const before = duel();
  const after = structuredClone(before);
  after.log.push(
    {type:'hit', round:1, side:'a', cardId:'rafaga'},
    {type:'hit', round:1, side:'b', cardId:'pulso-em'},
    {type:'piece_broken', round:1, side:'a', target:'torso'},
    {type:'overheat_shutdown', round:1, side:'b'},
  );
  const cue = feedback(before, after);
  expect(fighterBeat(cue,'a')).toMatchObject({pose:'burst', attack:0, impact:1, broken:1, shutdown:false});
  expect(fighterBeat(cue,'b')).toMatchObject({pose:'em', attack:1, impact:0, broken:-1, shutdown:true});
  expect(actionKind('enfriar')).toBe('cool');
  expect(pose(undefined,{type:'card_played',side:'a',round:1,cardId:'disipador'})).toBe('cool');
});

import { impactTier } from './feedback';
it('weights impacts by resolved damage rather than printed damage',()=>{
 expect(impactTier({damage:0})).toBe('blocked');
 expect(impactTier({damage:2,redirected:3})).toBe('light');
 expect(impactTier({damage:12})).toBe('medium');
 expect(impactTier({damage:12,redirected:10})).toBe('heavy');
});
