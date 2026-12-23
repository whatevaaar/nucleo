import { expect, it } from 'vitest';
import { applyInput, playableHand } from '../duelo';
import { bootstrapNewGame, gameReducer, INITIAL_STATE } from './gameState';
import { practiceLesson } from './practice';

function practice() {
  let state=gameReducer(INITIAL_STATE,{type:'hydrate',save:bootstrapNewGame(21,1)});
  state=gameReducer(state,{type:'insertMedal',medal:'Oso',now:2});
  state=gameReducer(state,{type:'rename',name:'Riko',now:3});
  return gameReducer(state,{type:'practice'}).practice!;
}
it('coaches a real round from choosing and aiming to passing and keeping',()=>{
  let duel=practice();
  const pulse=playableHand(duel.a).find(c=>c.cardId==='pulso-basico')!;
  expect(practiceLesson(duel,null)).toMatchObject({step:1,focus:'card'});
  expect(practiceLesson(duel,pulse)).toMatchObject({step:2,focus:'target'});
  duel=applyInput(duel,{kind:'play',side:'a',uid:pulse.uid,target:'head'});
  expect(practiceLesson(duel,null)).toMatchObject({step:3,focus:'pass'});
  duel=applyInput(duel,{kind:'pass',side:'a'});
  if(duel.phase==='reactionWindow'){
    expect(practiceLesson(duel,null)).toMatchObject({step:4,focus:'react'});
    duel=applyInput(duel,{kind:'pass',side:'a'});
  }
  expect(duel.phase).toBe('endRound');
  expect(practiceLesson(duel,null)).toMatchObject({step:5,focus:'keep'});
  duel=applyInput(duel,{kind:'keep',side:'a',uids:[]});
  expect(practiceLesson(duel,null)).toMatchObject({step:1,focus:'card'});
});
it('teaches untargeted and reaction cards without changing the state',()=>{
  const duel=practice();
  const before=JSON.stringify(duel);
  const cards=playableHand(duel.a);
  expect(practiceLesson(duel,cards.find(c=>c.cardId==='enfriar')!)).toMatchObject({step:2,focus:'play'});
  expect(JSON.stringify(duel)).toBe(before);
});
