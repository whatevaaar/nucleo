import { expect, it } from 'vitest';
import { applyInput, playableHand } from '../duelo';
import { bootstrapNewGame, gameReducer, INITIAL_STATE } from './gameState';
import { practiceLesson, practiceMove } from './practice';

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
  expect(practiceLesson(duel,pulse)).toMatchObject({step:1,focus:'target'});
  duel=applyInput(duel,{kind:'play',side:'a',uid:pulse.uid,target:'head'});
  expect(practiceLesson(duel,null)).toMatchObject({step:1,focus:'pass'});
  duel=applyInput(duel,{kind:'pass',side:'a'});
  if(duel.phase==='reactionWindow'){
    expect(practiceLesson(duel,null)).toMatchObject({step:1,focus:'react'});
    duel=applyInput(duel,{kind:'pass',side:'a'});
  }
  expect(duel.phase).toBe('endRound');
  expect(practiceLesson(duel,null)).toMatchObject({step:1,focus:'keep'});
  duel=practiceMove(duel,{kind:'keep',side:'a',uids:[]});
  expect(practiceLesson(duel,null)).toMatchObject({step:2,focus:'card'});
});
it('teaches untargeted and reaction cards without changing the state',()=>{
  const duel=practice();
  const before=JSON.stringify(duel);
  const cards=playableHand(duel.a);
  expect(practiceLesson(duel,cards.find(c=>c.cardId==='enfriar')!)).toMatchObject({step:1,focus:'play'});
  expect(JSON.stringify(duel)).toBe(before);
});

it('caps practice at three lessons, grants training heat and never changes real gear',()=>{
  let s=gameReducer(INITIAL_STATE,{type:'hydrate',save:bootstrapNewGame(21,1)});
  s=gameReducer(s,{type:'insertMedal',medal:'Oso',now:2});
  s=gameReducer(s,{type:'rename',name:'Riko',now:3});
  const save=s.save!;
  expect(gameReducer(s,{type:'navigate',screen:'taller'})).toBe(s);
  s=gameReducer(s,{type:'practice'});
  for(let i=0;i<3;i++){
    s=gameReducer(s,{type:'move',input:{kind:'finishTurn',uids:[],side:'a'},now:4+i});
    if(i===0) expect(s.practice?.a.heat).toBe(80);
  }
  expect(s.practice).toMatchObject({phase:'finished',round:3});
  expect(s.save).toMatchObject({tutorialCompleted:true,loadout:save.loadout,nucleos:save.nucleos});
  expect(s.save?.matches).toBe(save.matches);
  expect(gameReducer(s,{type:'navigate',screen:'taller'}).screen).toBe('taller');
});
