import { describe, it, expect } from 'vitest';
import { bootstrapNewGame, loadWithDecayAndHatching } from './gameState';
import { decide, proposal, traits } from './agency';
import { experience } from './companion';
import { eligible } from './ritual';
import type { Nucleo } from '../shared';
const save = bootstrapNewGame(22,1000);
const bear:Nucleo={...save.nucleos[0],stage:'hatched',medal:'Oso',playerName:'Emi'};
const loss={kind:'battle' as const,battle:{rival:'Muelle',won:false,draw:false}};
const answer=(n:Nucleo,a:'accept'|'suggest'|'later')=>experience(n,{kind:'agency',id:proposal(n)!.id,answer:a},1001);
describe('personalidad por conversación',()=>{
  it('espera conocer al jugador y tiene voz de medalla',()=>{
    expect(proposal({...bear,playerName:undefined})).toBeUndefined();
    expect(proposal(bear)?.line).not.toEqual(proposal({...bear,medal:'Gato'})?.line);
  });
  it('ramifica, persiste y no cobra vínculo ni permite repetir',()=>{
    const first=answer(bear,'accept');
    expect(proposal(first)?.id).toBe('first:follow');
    const restored=loadWithDecayAndHatching(structuredClone({...save,nucleos:[first]}),1001).nucleos[0];
    const end=answer(restored,'accept');
    expect(traits(end).care).toBe(2);
    expect(proposal(end)).toBeUndefined();
    expect(end.bond).toBe(bear.bond);
    expect(end.energy).toBe(restored.energy);
    expect(decide(end,'first','accept',1002)).toBeUndefined();
  });
  it('dos Osos evolucionan diferente y reaccionan a sus batallas',()=>{
    const kind=answer(answer(bear,'accept'),'accept');
    const brave=answer(answer(bear,'suggest'),'suggest');
    expect(eligible(kind,[]).hand).toBeGreaterThan(eligible(brave,[]).hand!);
    expect(proposal(experience(kind,loss,1002))?.line).not.toEqual(proposal(experience(brave,loss,1002))?.line);
    expect(traits(brave).courage).toBe(2);
  });
  it('descarta un hilo anterior cuando ocurre otro combate y acota rasgos',()=>{
    let n=answer(bear,'later');
    for(let i=0;i<5;i++) n=answer(answer(experience(n,loss,1002+i),'later'),'later');
    expect(traits(n).curiosity).toBe(4);
    expect(n.life?.agency?.timeline?.length).toBeLessThanOrEqual(12);
  });
});
