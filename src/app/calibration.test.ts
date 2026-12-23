import { expect,it } from 'vitest';
import { board,connected,inspect,session,tiles,turn } from './calibration';
import {bootstrapNewGame,gameReducer,INITIAL_STATE,repairSeed} from './gameState';
function solve(seed:number){
 let s=session();const goal=board(seed).goal;
 for(let i=0;i<12;i++)for(let j=0;j<4&&tiles(seed,s)[i]!==goal[i];j++)s=turn(seed,s,i);
 return s;
}
it('always generates a reachable circuit; optimal solution earns edge',()=>{
 for(let seed=0;seed<300;seed++){
  expect(connected(tiles(seed,session()))).toBe(false);
  const s=solve(seed);expect(connected(tiles(seed,s))).toBe(true);
  expect(inspect(seed,s)).toMatchObject({done:true,result:'boost'});
 }
});
it('two incorrect checks finish unstable, not repeated farming',()=>{
 const s=inspect(12,session());
 expect(s.done).toBe(false);
 expect(inspect(12,s.session)).toMatchObject({done:true,result:'unstable'});
});
it('persisted moves and faults survive reload; modifier consumed in one real duel',()=>{
 let s=gameReducer(INITIAL_STATE,{type:'hydrate',save:bootstrapNewGame(21,1)});
 s=gameReducer(s,{type:'insertMedal',medal:'Oso',now:2});
 s=gameReducer(s,{type:'rename',name:'Riko',now:3});
 s={...s,save:{...s.save!,damage:['legs'],repairSession:solve(repairSeed(s.save!))}};
 s=gameReducer(s,{type:'repairCheck',now:4});expect(s.save?.nextCalibration).toBe('boost');expect(s.save?.damage).toEqual([]);
 const old=s.save;
 s=gameReducer(s,{type:'repairCheck',now:5});expect(s.save).toBe(old);
 s=gameReducer(s,{type:'practice'});expect(s.practice?.calibration).toBeUndefined();expect(s.save).toBe(old);
 s=gameReducer(s,{type:'leave',now:6});
 s=gameReducer(s,{type:'start',rival:'chatarra-novata',now:7});
 expect(s.save?.arena?.a.pieces.head.shield).toBe(6);
 expect(s.save?.nextCalibration).toBeUndefined();
 s=gameReducer(s,{type:'leave',now:8});s=gameReducer(s,{type:'start',rival:'chatarra-novata',now:9});
 expect(s.save?.arena?.calibration).toBeUndefined();
});
it('safe repair clears any unfinished diagnosis and no advantage',()=>{
 let s=gameReducer(INITIAL_STATE,{type:'hydrate',save:bootstrapNewGame(21,1)});
 s={...s,save:{...s.save!,damage:['legs'],repairSession:{...session(),faults:1}}};
 s=gameReducer(s,{type:'mend',now:4});
 expect(s.save?.damage).toEqual([]);expect(s.save?.repairSession).toBeUndefined();expect(s.save?.nextCalibration).toBeUndefined();
});
it('a failed diagnostic stores +12 heat and neither a second check nor tutorial duplicates it',()=>{
 let s=gameReducer(INITIAL_STATE,{type:'hydrate',save:bootstrapNewGame(21,1)});
 s=gameReducer(s,{type:'insertMedal',medal:'Oso',now:2});
 s=gameReducer(s,{type:'rename',name:'Riko',now:3});
 s={...s,save:{...s.save!,damage:['legs']}};
 s=gameReducer(s,{type:'repairCheck',now:4});
 const persisted=JSON.parse(JSON.stringify(s.save));
 expect(persisted.repairSession.faults).toBe(1);
 s=gameReducer(INITIAL_STATE,{type:'hydrate',save:persisted});
 s=gameReducer(s,{type:'repairCheck',now:5});
 expect(s.save?.nextCalibration).toBe('unstable');
 expect(s.save?.damage).toEqual([]);
 s=gameReducer(s,{type:'start',rival:'chatarra-novata',now:6});
 expect(s.save?.arena?.a.heat).toBe(12);
 expect(s.save?.nextCalibration).toBeUndefined();
});
