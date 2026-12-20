import { expect,it } from 'vitest';
import {applyInput,canPrepareReaction,createDuel,fighterSetup,STARTER_PLAYER,type DuelState} from './index';
const side=fighterSetup('p','n','Kibo',STARTER_PLAYER);
function setup(cardId='esquivar',attack='misil') {
  const s=createDuel({seed:5,sideA:side,sideB:side});
  s.a.hand=[{uid:'prep',source:'legs',sourceModelId:'piernas-zancudas',cardId},...s.a.hand];
  s.intention={side:'b',steps:[{cardId:attack,source:'core',target:'head',resolved:false}]};
  return s;
}
const prepare=(s:DuelState)=>applyInput(s,{kind:'prepare',side:'a',uid:'prep'});
it('allows wasted preparation, consumes resources immediately, keeps turn active',()=>{
  const s=setup(), p=prepare(s);
  expect(canPrepareReaction(s,'prep').ok).toBe(true);
  expect(p.phase).toBe('playerAction'); expect(p.a.energy).toBe(s.a.energy-1);
  expect(p.a.hand.some(c=>c.uid==='prep')).toBe(false);
  expect(p.a.prepared?.map(c=>c.uid)).toEqual(['prep']);
  const shot=applyInput(p,{kind:'play',side:'a',uid:'core-pulso-basico',target:'head'});
  expect(shot.b.pieces.head.hp).toBeLessThan(p.b.pieces.head.hp);
  const n=applyInput(shot,{kind:'finishTurn',side:'a',uids:[]});
  expect(n.round).toBe(s.round+1);
  expect(n.a.prepared).toEqual([]);
  expect(n.log.some(e=>e.text?.includes('expira sin efecto'))).toBe(true);
  expect(n.log.some(e=>e.type==='reaction' && e.cardId==='esquivar')).toBe(false);
  expect(s.a.energy).toBe(3);
});
it('fires only once on a compatible threat and does not pay again',()=>{
  const s=setup('esquivar','rafaga'); const p=prepare(s);
  p.intention!.steps.push({...p.intention!.steps[0]});
  const n=applyInput(p,{kind:'finishTurn',side:'a',uids:[p.a.hand[0].uid]});
  expect(n.log.filter(e=>e.type==='reaction' && e.cardId==='esquivar')).toHaveLength(1);
  expect(n.a.hand.some(c=>c.uid===p.a.hand[0].uid)).toBe(true);
  expect(n.phase).toBe('playerAction');
  expect(n.a.prepared).toEqual([]);
});
it('rejects truly illegal preparation',()=>{
  const s=setup();s.a.energy=0;expect(prepare(s)).toBe(s);
  s.a.energy=3;s.a.pieces.legs.disabledTtl=1;expect(prepare(s)).toBe(s);
});
