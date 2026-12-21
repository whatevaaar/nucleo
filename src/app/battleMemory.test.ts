import { describe, expect, it } from 'vitest';
import { createDuel, fighterSetup, STARTER_PLAYER } from '../duelo';
import { resultLine, fittingLine, arenaLine, benchLine, historyOf, rememberBattle } from './battleMemory';
import { bootstrapNewGame, gameReducer, INITIAL_STATE, resolveInitialSave } from './gameState';
import { experience } from './companion';

function bout() {
  const a = fighterSetup('p','n','Tilo',STARTER_PLAYER);
  return createDuel({seed:48, sideA:a, sideB:{...a,name:'Yunque',botId:'b'}});
}
const n = bootstrapNewGame(7,0).nucleos[0];
describe('memoria del compañero',()=>{
  it('cuenta duelos, no repeticiones, y reacciona al quitar y devolver su favorita',()=>{
    const duel = bout();
    duel.log.push(...Array(3).fill({type:'card_played',round:1,side:'a',source:'rightArm',cardId:'corte'}));
    const one = rememberBattle(undefined,duel);
    expect(one.favorite).toBeUndefined();
    const history = rememberBattle(one,duel);
    expect(history.uses.hoja).toBe(2);
    expect(one.uses.hoja).toBe(1);
    const pet = experience(n,{kind:'battle',battle:{history,rival:'Yunque',won:false,draw:true}},10);
    expect(benchLine(pet,[])).toContain('lugar');
    expect(benchLine(pet,['hoja'])).toContain('Hoja');
    expect(arenaLine(pet,duel,duel.log.at(-1))).toBe('(^.^)!');
  });
  it('recuerda la derrota, la revancha y la victoria más cerrada',()=>{
    const duel = bout();
    duel.winner = 'b';
    const first = rememberBattle(undefined,duel);
    const pet = experience({...n,medal:'Gato',playerName:'Emi'}, {kind:'battle',
      battle:{history:first,rival:'Yunque',won:false,draw:false}},50);
    expect(arenaLine(pet,bout())).toBe('Ahora me toca.');
    duel.winner='a';
    duel.a.pieces.head.hp=3;
    const second=rememberBattle(first,duel);
    expect(second.comeback).toBe('Yunque');
    expect(second.closest?.hp).toBe(3);
    expect(second.rivals.Yunque).toMatchObject({wins:1,losses:1});
  });
  it('distingue el sacrificio voluntario de una rotura y guarda el origen al recargar',()=>{
    const save = bootstrapNewGame(7,0);
    save.nucleos[0].name='Tilo';
    const ready=gameReducer(INITIAL_STATE,{type:'hydrate',save:resolveInitialSave(save,7,60000)});
    const state=gameReducer(ready,{type:'leagueStart',now:60001});
    const duel=state.save!.arena!;
    duel.a.hand.push({uid:'swap',source:'core',sourceModelId:'program',cardId:'despiece'});
    duel.b.pieces.head.hp=1;
    const stripped=gameReducer(state,{type:'move',now:60002,input:{kind:'play',uid:'swap',target:'rightArm',side:'a'}});
    const finished=gameReducer(stripped,{type:'move',now:60003,input:{kind:'play',uid:'core-pulso-basico',target:'head',side:'a'}});
    const loaded=resolveInitialSave(structuredClone(finished.save),7,60004);
    const history=historyOf(loaded.nucleos[0]);
    expect(history?.sacrifice).toEqual({name:'Hoja',rival:'Remache',count:1});
    expect(history?.rivals.Remache.wins).toBe(1);
    expect(loaded.nucleos[0].life?.keepsakes?.battle).toMatchObject({
      damage:['Hoja'],won:true,rival:'Remache',
    });
    const repaired=gameReducer({...finished,save:loaded},{type:'mend',now:60005});
    expect(repaired.save?.nucleos[0].life?.keepsakes?.battle).toMatchObject({
      damage:['Hoja'],repaired:true,
    });
    expect(historyOf(state.save!.nucleos[0])).toBeUndefined();
  });
});

it('respeta la etapa de lenguaje y recuerda el contexto al terminar',()=>{
  const duel = bout();
  duel.winner='a';
  const cat={...n,medal:'Gato' as const};
  const familiar={...cat,playerName:'Emi'};
  expect(resultLine(cat,duel)).toBe('(=^.^=)');
  expect(fittingLine(cat)).not.toEqual(fittingLine(familiar));
  expect(resultLine(familiar,duel)).toBe('¿Viste eso?');
  duel.a.pieces.head.hp=4;
  expect(resultLine(familiar,duel)).toContain('vidas');
  duel.winner='b';
  expect(resultLine(familiar,duel)).toContain('volver');
  duel.draw=true;
  expect(resultLine(familiar,duel)).toBe('¿Otra?');
});

it('conserva técnicas de programa por duelo y no confunde preparaciones fallidas con uso',()=>{
  const duel=bout();
  duel.log.push({type:'card_played',side:'a',round:1,source:'core',cardId:'inyeccion',text:'Juegas Inyección.'});
  duel.log.push({type:'card_played',side:'a',round:2,source:'core',cardId:'inyeccion',text:'Juegas Inyección.'});
  duel.log.push({type:'card_played',side:'a',round:1,source:'legs',cardId:'esquivar',text:'Preparas Esquivar.'});
  const first=rememberBattle(undefined,duel);
  expect(first.cardUses).toEqual({inyeccion:1});
  expect(first.favoriteCard).toBeUndefined();
  const history=rememberBattle(first,duel);
  expect(history.favoriteCard).toBe('inyeccion');
  const pet=experience({...n,playerName:'Emi'}, {kind:'battle',battle:{history,rival:'Yunque',won:false,draw:true}},10);
  expect(benchLine(pet,[])).toContain('Inyección');
  expect(arenaLine(pet,duel,duel.log.at(-2))).toBe('¡Nuestra técnica!');
});
