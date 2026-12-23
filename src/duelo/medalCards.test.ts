import { expect, it } from 'vitest';
import { cardsOfMedal, medalKits } from './medalCards';
import { createDuel, applyInput } from './engine';
import { buildFighter, removeCardsOfSource } from './setup';
import { STARTER_PLAYER, CHATARRA_NOVATA } from './rivals';
import { starters, programs } from './programs';

const setup = {botId:'a',nucleoId:'a',name:'Suki',models:STARTER_PLAYER};
it('every medal adds exactly three unique innate cards, independent of program family', ()=>{
  const ids = new Set<string>();
  for(const medal of ['Oso','Abeja','Gato'] as const) {
    for(const card of cardsOfMedal(medal)) ids.add(card.id);
    for(const deck of starters) {
      const f = buildFighter({...setup,medal,programs:deck.cards},'a');
      expect(f.deck.filter(c=>c.sourceModelId==='medal').map(c=>c.cardId)).toEqual(medalKits[medal].cards.map(c=>c.id));
      removeCardsOfSource(f,'leftArm');
      expect(f.deck.filter(c=>c.sourceModelId==='medal')).toHaveLength(3);
      expect(f.deck.filter(c=>c.sourceModelId==='program')).toHaveLength(deck.cards.length);
      const duel = createDuel({seed:3,sideA:{...setup,medal,programs:deck.cards},sideB:{...setup,models:CHATARRA_NOVATA.models}});
      expect(duel.a.hand.some(c=>c.sourceModelId==='medal')).toBe(true);
    }
  }
  expect(ids.size).toBe(9);
  expect(programs.some(c=>ids.has(c.id))).toBe(false);
});
it('innate cards are consumed normally rather than becoming repeatable backup moves',()=>{
  let s=createDuel({seed:5,sideA:{...setup,medal:'Oso'},sideB:setup});
  const card=s.a.hand.find(c=>c.sourceModelId==='medal')!;
  s=applyInput(s,{kind:'play',side:'a',uid:card.uid,target:card.cardId==='oso-zarpazo'?'leftArm':'head'});
  expect(s.a.hand.some(c=>c.uid===card.uid)).toBe(false);
  expect(s.a.discard.some(c=>c.uid===card.uid)).toBe(true);
});

it('a trusted companion offers innate cards independent of training focus, once per duel',async()=>{
  const { signalChoices }=await import('./signal');
  let s=createDuel({seed:5,sideA:{...setup,medal:'Oso'},sideB:setup});
  s.signal={focus:'aim',level:1};
  const card=signalChoices(s).find(c=>c.sourceModelId==='medal')!;
  expect(card).toBeTruthy();
  const energy=s.a.energy;
  s=applyInput(s,{kind:'signal',side:'a',uid:card.uid});
  expect(s.a.energy).toBe(energy);
  expect(s.a.hand).toContainEqual(card);
  expect(signalChoices(s)).toEqual([]);
});

it('puts a newly equipped reward in the next opening hand without duplicating it',()=>{
  const cards=[...starters[0].cards,'latido'];
  const s=createDuel({seed:42,featuredCard:'latido',sideA:{...setup,medal:'Oso',programs:cards},sideB:setup});
  expect(s.a.hand.some(c=>c.cardId==='latido')).toBe(true);
  expect([...s.a.hand,...s.a.deck].filter(c=>c.cardId==='latido')).toHaveLength(1);
  expect(s.a.hand.some(c=>c.sourceModelId==='medal')).toBe(true);
  const notOwned=createDuel({seed:42,featuredCard:'latido',sideA:{...setup,medal:'Oso',programs:starters[0].cards},sideB:setup});
  expect([...notOwned.a.hand,...notOwned.a.deck].some(c=>c.cardId==='latido')).toBe(false);
});
