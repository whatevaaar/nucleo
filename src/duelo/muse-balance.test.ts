// @vitest-environment node
import { expect, it } from 'vitest';
import { createDuel, applyInput, canPlayCard, playableHand, legalTargets, cardDef, legalReactions, STARTER_PLAYER, type DuelInput, type DuelState } from './index';
import { starters } from './programs';
import { opponent, opening } from './league';
import type { Nucleo } from '../shared';

function impact(s:DuelState,next:DuelState) {
  const damage=Object.values(s.b.pieces).reduce((sum,p)=>sum+p.hp-next.b.pieces[p.slot].hp,0);
  const broken=Object.values(s.b.pieces).filter(p=>!p.broken&&next.b.pieces[p.slot].broken).length;
  const threats=s.intention?.steps.filter(i=>i.source!=='core'&&!s.b.pieces[i.source].broken&&next.b.pieces[i.source].broken).length??0;
  const shield=next.a.pieces.head.shield-s.a.pieces.head.shield;
  return (next.winner==='a'?1000:0)+damage+broken*5+threats*16+shield*.45+(next.a.hand.length-s.a.hand.length)*2+(next.a.energy-s.a.energy)*3-(next.a.overheatedThisRound?12:0);
}
function play(s:DuelState) {
  if(s.phase==='reactionWindow') {
    const react=legalReactions(s)[0];
    if(react) return applyInput(s,{kind:'react',uid:react.uid,side:'a'});
  }
  if(s.phase==='playerAction') {
    const actions=playableHand(s.a).flatMap(c=>{
      if(!canPlayCard(s,c.uid).ok)return [];
      const def=cardDef(c.cardId);
      const targets=def.needsTarget?legalTargets(s,c.uid):[undefined];
      return targets.map(target=>{
        const input:DuelInput={kind:'play',side:'a',uid:c.uid,target};
        const next=applyInput(s,input);
        return {next,value:impact(s,next)};
      });
    }).sort((a,b)=>b.value-a.value);
    if(actions[0]?.value>0)return actions[0].next;
  }
  return applyInput(s,{kind:'pass',side:'a'});
}
const rivals=[opponent(opening),opponent({...opening,wins:1}),opponent({...opening,wins:2,adaptation:'arms'})];
const n=12;
const medals:NonNullable<Nucleo['medal']>[]=['Oso','Abeja','Gato'];
const cases=medals.flatMap(medal=>starters.map(deck=>({medal, deck, name:deck.name})));
it.each(cases)('$medal · $name: 36 duelos terminan y usan cartas innatas',({medal,deck})=>{
  let wins=0,draws=0,rounds=0,innate=0;
  const byRival:number[]=[];
  for(const rival of rivals){
    let rivalWins=0;
    for(let seed=1;seed<=n;seed++){
      let s=createDuel({seed,sideA:{botId:'a',nucleoId:'a',name:medal,models:STARTER_PLAYER,medal,programs:deck.cards},sideB:{botId:rival.id,nucleoId:rival.id,name:rival.name,models:rival.models},pattern:rival.pattern});
      if(!s.a.hand.some(c=>c.sourceModelId==='medal'))throw Error('Medal missing');
      for(let step=0;s.phase!=='finished';step++){
        if(step>=400)throw Error('Duelo sin terminar '+medal+' '+seed);
        const next=play(s);
        if(next===s)throw Error('Input sin progreso');
        s=next;
      }
      const win=Number(s.winner==='a');
      wins+=win;rivalWins+=win;draws+=Number(s.draw);rounds+=s.round;
      innate+=s.log.filter(e=>e.type==='card_played'&&e.side==='a'&&e.cardId?.startsWith(medal.toLowerCase()+'-')).length;
    }
    byRival.push(rivalWins);
  }
  expect(wins).toBeGreaterThan(0);
  expect(innate).toBeGreaterThan(0);
  expect(wins + draws).toBeLessThanOrEqual(3*n);
  expect(byRival.reduce((sum,value)=>sum+value,0)).toBe(wins);
  console.log(JSON.stringify({medal,deck:deck.name,runs:3*n,wins,draws,rounds:(rounds/(3*n)).toFixed(1),innate,byRival}));
},30000);
