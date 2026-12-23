import type { SaveState, Slot } from '../shared';
import { DUEL_SLOTS, STARTER_PLAYER } from '../duelo';
export type Scene = 'home'|'battle'|'bench'|'cup';
export type Photo = {id:string; scene:Scene; caption:string; at:number; name:string; seed:number; parts:Record<Slot,string>; damage:Slot[]; happy:boolean};
export function photograph<S extends SaveState>(save:S,id:string,scene:Scene,caption:string,now:number,happy=true):S {
  const n=save.nucleos[0];
  if(!n || save.photos?.some(p=>p.id===id)) return save;
  const parts=Object.fromEntries(DUEL_SLOTS.map(s=>[s,save.loadout?.[s]??STARTER_PLAYER[s].id])) as Record<Slot,string>;
  const photo:Photo={id,scene,caption,at:now,name:n.name,seed:n.seed,parts,damage:[...(save.damage??[])],happy};
  return {...save,photos:[photo,...(save.photos??[])].slice(0,30)};
}
