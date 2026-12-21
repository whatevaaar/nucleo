import { expect, it } from 'vitest';
import { bootstrapNewGame, gameReducer, INITIAL_STATE } from './gameState';
import { opening } from '../duelo/league';

it('guarda una celebración por copa y descarta eventos atrasados',()=>{
  const save = bootstrapNewGame(12, 10);
  const action = {type:'celebrate',title:1,kind:'echo',now:20} as const;
  const empty = {...INITIAL_STATE,save};
  expect(gameReducer(empty,action)).toBe(empty);
  const state = {...empty,save:{...save,league:{...opening,titles:1}}};
  const first=gameReducer(state,action);
  expect(first.save?.league?.ritual).toEqual({title:1,kind:'echo'});
  expect(gameReducer(first,{...action,kind:'hold'})).toBe(first);
  expect(gameReducer(first,{...action,title:2})).toBe(first);
});
