import {it,expect} from 'vitest';
import {bootstrapNewGame,DEFAULT_LOADOUT,gameReducer,INITIAL_STATE} from './gameState';
import {photograph} from './photos';
import {readable} from '../persistence/format';
it('freezes the bot and damage, deduplicates events, and survives roundtrip',()=>{
  const old={...bootstrapNewGame(12,1),loadout:{...DEFAULT_LOADOUT},damage:['head' as const]};
  const captured=photograph(old,'first','home','Hola',2);
  old.loadout.head='visor-guerra';old.damage.length=0;
  expect(captured.photos?.[0].parts.head).toBe(DEFAULT_LOADOUT.head);
  expect(captured.photos?.[0].damage).toEqual(['head']);
  expect(photograph(captured,'first','home','Otra',3)).toBe(captured);
  expect(readable(JSON.parse(JSON.stringify(captured)))).toBe(true);
});
it('captures first meeting, retains 30, and rejects malformed photos on import',()=>{
  let s=gameReducer(INITIAL_STATE,{type:'hydrate',save:bootstrapNewGame(12,1)});
  s=gameReducer(s,{type:'insertMedal',medal:'Oso',now:2});
  s=gameReducer(s,{type:'rename',name:'Tornillo',now:3});
  expect(s.save?.photos?.[0].name).toBe('Tornillo');
  let save=s.save!;
  for(let i=0;i<35;i++)save=photograph(save,String(i),'home','Foto',4+i);
  expect(save.photos).toHaveLength(30);
  expect(save.photos?.some(p=>p.id==='first')).toBe(true);
  expect(readable({...save,photos:[{...save.photos![0],parts:{}}]})).toBe(false);
});
