import {it,expect} from 'vitest';
import {applyInput,buildFighter,cardDef,createDuel,fighterSetup,STARTER_PLAYER,CHATARRA_NOVATA,type DuelInput} from './index';
import {rngSeed,shuffle} from './rng';
import {starters,library,validDeck,programs} from './programs';
const a=fighterSetup('a','n','Kibo',STARTER_PLAYER);
const b=fighterSetup('b','r','Rival',CHATARRA_NOVATA.models);
it.each(starters)('opening: $name draws the first five cards of the seeded shuffle without correction',starter=>{
  const sideA={...a,programs:starter.cards};
  let noAttack=0, noProgram=0;
  expect(starter.cards).toHaveLength(10);expect(validDeck(library(),starter)).toBe(true);
  for(let seed=1;seed<=1000;seed++){
    const shuffled=shuffle(buildFighter(sideA,'a').deck,rngSeed(seed)).items;
    const s=createDuel({seed,sideA,sideB:b});
    expect(s.a.hand).toEqual(shuffled.slice(-5).reverse());
    expect(s.a.deck).toEqual(shuffled.slice(0,-5));
    noAttack+=Number(!s.a.hand.some(c=>cardDef(c.cardId).effect?.damage));
    noProgram+=Number(!s.a.hand.some(c=>c.sourceModelId==='program'));
  }
  expect(noAttack).toBeGreaterThan(0);
  expect(noProgram).toBeGreaterThan(0);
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
it('rejects obsolete hand replacement inputs and permits core attacks on a poor hand',()=>{
  const s=createDuel({seed:1,sideA:{...a,programs:starters[0].cards},sideB:b});
  const legacy={kind:'mulligan',side:'a',uid:s.a.hand[0].uid} as unknown as DuelInput;
  expect(applyInput(s,legacy)).toBe(s);
  const used=applyInput(s,{kind:'play',side:'a',uid:'core-pulso-basico',target:'head'});
  expect(used.a.energy).toBe(s.a.energy-1);
  expect(used.a.hand).toEqual(s.a.hand);
});
