import {it,expect} from 'vitest';
import {applyInput,buildFighter,cardDef,createDuel,fighterSetup,STARTER_PLAYER,CHATARRA_NOVATA,canMulligan} from './index';
import {starters,catalog,library,validDeck,programs} from './programs';
const a=fighterSetup('a','n','Kibo',STARTER_PLAYER);
const b=fighterSetup('b','r','Rival',CHATARRA_NOVATA.models);
it.each(starters)('opening: 1000 seeds of $name always contain an attack and chosen family',starter=>{
  expect(starter.cards).toHaveLength(10);expect(validDeck(library(),starter)).toBe(true);
  for(let seed=1;seed<=1000;seed++){
    const s=createDuel({seed,sideA:{...a,programs:starter.cards},sideB:b});
    expect(s.a.hand).toHaveLength(5);
    expect(s.a.hand.some(c=>cardDef(c.cardId).effect?.damage)).toBe(true);
    expect(s.a.hand.some(c=>c.sourceModelId==='program'&&catalog[c.cardId]?.family===starter.name)).toBe(true);
  }
});
it('12 programs plus 10 hardware; selection deterministic and attack source remains',()=>{
  const cards=programs.slice(0,12).map(c=>c.id);
  const kit={...a,programs:cards,hardwareOmit:{head:0}};
  const f=buildFighter(kit,'a');
  expect(f.deck).toHaveLength(22);
  expect(f.deck.filter(c=>c.sourceModelId==='program')).toHaveLength(12);
  expect(f.deck.filter(c=>c.source==='head').map(c=>c.cardId)).toEqual(STARTER_PLAYER.head.cards.slice(1));
  expect(f.deck.filter(c=>c.source==='rightArm').some(c=>cardDef(c.cardId).effect?.damage)).toBe(true);
});
it('mulligan swaps at most two real cards without duplicating or spending energy',()=>{
  const s=createDuel({seed:1,sideA:{...a,programs:starters[0].cards},sideB:b});
  const old=s.a.hand[0].uid;
  const p=applyInput(s,{kind:'mulligan',side:'a',uid:old});
  expect(p.a.hand.some(c=>c.uid===old)).toBe(false);
  expect(p.a.deck.some(c=>c.uid===old)).toBe(true);
  expect(p.a.energy).toBe(s.a.energy);
  const q=applyInput(p,{kind:'mulligan',side:'a',uid:p.a.hand[0].uid});
  expect(canMulligan(q,q.a.hand[0].uid)).toBe(false);
  const used=applyInput(s,{kind:'play',side:'a',uid:'core-pulso-basico',target:'head'});
  expect(canMulligan(used,used.a.hand[0].uid)).toBe(false);
});
