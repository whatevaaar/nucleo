import { expect, it } from 'vitest';
import { gameReducer, bootstrapNewGame, resolveInitialSave, INITIAL_STATE } from './gameState';
import { opening, finishLeague } from '../duelo/league';
import { startRoute } from '../duelo/routes';

function ready() {
  const save=bootstrapNewGame(7,0);
  save.nucleos[0].name='Tilo';
  save.league={...opening,wins:1,adaptation:'arms'};
  return gameReducer(INITIAL_STATE,{type:'hydrate',save:resolveInitialSave(save,7,60000)});
}
const fight={type:'leagueStart',now:60002} as const;
const hot={type:'route',route:'foundry',now:60001} as const;
const shelter={...hot,route:'bunker'} as const;

it('fija la ruta al entrar, incluso al abandonar y recargar',()=>{
  const started=gameReducer(gameReducer(ready(),hot),fight);
  expect(started.save?.arena?.a).toMatchObject({energy:4,heat:30});
  expect(gameReducer(started,shelter)).toBe(started);
  const left=gameReducer(started,{type:'leave',now:60003});
  const loaded=gameReducer(INITIAL_STATE,{type:'hydrate',save:resolveInitialSave(structuredClone(left.save),7,60004)});
  expect(gameReducer(loaded,shelter)).toBe(loaded);
  expect(gameReducer(loaded,fight).save?.arena?.a.heat).toBe(30);
});
it('el refugio cede energía por escudo solo en la primera ronda',()=>{
  const duel=gameReducer(gameReducer(ready(),shelter),fight).save!.arena!;
  expect(duel.a.energy).toBe(2);
  expect(duel.a.pieces.head.shield).toBe(12);
  expect(duel.a.pieces.torso.shield).toBe(12);
  duel.round=2;
  startRoute(duel);
  expect(duel.a.energy).toBe(2);
});
it('la fundición activa el rastreo de la final y expira al reiniciar',()=>{
  const state=gameReducer(gameReducer(ready(),hot),fight);
  const save=state.save!;
  const league=finishLeague(save.league!,{...save.arena!,winner:'a'});
  const final=gameReducer({...state,save:{...save,league,arena:undefined}},fight);
  expect(final.save?.arena?.log.some(e=>e.text?.includes('Rastro térmico'))).toBe(true);
  const next=gameReducer({...state,save:{...save,league:{...league,wins:3},arena:undefined}},fight);
  expect(next.save?.league?.route).toBeUndefined();
  expect(next.save?.arena?.a.heat).toBe(0);
});
