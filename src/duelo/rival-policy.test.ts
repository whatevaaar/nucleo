import {it,expect} from 'vitest';
import {decideIntention,buildFighter,fighterSetup,STARTER_PLAYER,type CardInstance} from './index';
import {opponent,opening} from './league';
function board(wins:0|1|2,adaptation:'head'|'arms'='head'){
 const r=opponent({...opening,wins,adaptation}),a=buildFighter(fighterSetup(r.id,'r',r.name,r.models),'b');
 const d=buildFighter(fighterSetup('a','a','Kibo',STARTER_PLAYER),'a');
 a.hand=[{uid:'1',cardId:'rafaga',source:'core',sourceModelId:'core'} as CardInstance];
 a.energy=3;return {r,a,d};
}
it('Remache switches from weapon to pilot when disarmed',()=>{
 const {a,d,r}=board(0);
 expect(decideIntention(a,d,r.pattern,1).steps[0].target).toBe('rightArm');
 d.pieces.rightArm.broken=true;
 expect(decideIntention(a,d,r.pattern,2).steps[0].target).toBe('head');
});
it('Yunque alternates assault targets when charging',()=>{
 const {a,d,r}=board(1);
 expect(decideIntention(a,d,r.pattern,1).steps[0].target).toBe('head');
 expect(decideIntention(a,d,r.pattern,2).steps[0].target).toBe('torso');
});
it('thermal rival attacks the reactor of a hot bot, ignoring hidden hand',()=>{
 const {a,d,r}=board(2,'arms');d.heat=60;
 const expected=decideIntention(a,d,r.pattern,2);
 expect(expected.steps[0].target).toBe('torso');
 d.hand=[...a.hand];
 expect(decideIntention(a,d,r.pattern,2)).toEqual(expected);
});

it('la final térmica concentra el daño y pierde el rastreo al inutilizar las piernas',()=>{
  const {a,d,r}=board(2,'arms');
  const target=()=>decideIntention(a,d,r.pattern,1).steps[0].target;
  d.heat=29;
  expect(target()).toBe('head');
  d.heat=30;
  expect(target()).toBe('torso');
  a.pieces.legs.disabledTtl=1;
  expect(target()).toBe('head');
  a.pieces.legs.disabledTtl=0;
  a.pieces.legs.broken=true;
  expect(target()).toBe('head');
});

it('Remache no sacrifica un impacto por marcar ni marca el torso',()=>{
  const {a,d,r}=board(2,'arms');
  a.hand=['marcar','perforante','corte'].map((cardId,i)=>({
    uid:String(i),cardId,source:i===2?'rightArm':'head',sourceModelId:i===2?'hoja':'visor-guerra'
  }));
  const cards=()=>decideIntention(a,d,r.pattern).steps.map(step=>step.cardId);
  expect(cards()).toEqual(['perforante','corte']);
  a.hand[2].cardId='perforante';
  expect(cards()).toEqual(['marcar','perforante']);
  a.hand[2].cardId='corte';
  a.energy=4;
  expect(cards()).toEqual(['marcar','perforante','corte']);
  d.heat=40;
  expect(cards()).toEqual(['perforante','corte']);
  d.pieces.torso.broken=true;
  expect(cards()).toEqual(['perforante','corte']);
});
