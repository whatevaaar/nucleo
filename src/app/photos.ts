import type { SaveState, Slot } from '../shared';
import { DUEL_SLOTS, STARTER_PLAYER } from '../duelo';
export type Scene = 'home'|'battle'|'bench'|'cup';
type RivalPhoto = { name:string; id:string; parts:Record<Slot,string>; damage:Slot[] };
export type Photo = {rival?:RivalPhoto; id:string; scene:Scene; caption:string; at:number; name:string; seed:number; parts:Record<Slot,string>; damage:Slot[]; happy:boolean};
export function photograph<S extends SaveState>(save:S,id:string,scene:Scene,caption:string,now:number,happy=true):S {
  const n=save.nucleos[0];
  if(!n || save.photos?.some(p=>p.id===id)) return save;
  const battle=scene==='battle'?save.arena:undefined;
  const parts=Object.fromEntries(DUEL_SLOTS.map(s=>[s,battle?.a.pieces[s].modelId??save.loadout?.[s]??STARTER_PLAYER[s].id])) as Record<Slot,string>;
  const rival=battle?{name:battle.b.name,id:battle.b.botId,parts:Object.fromEntries(DUEL_SLOTS.map(s=>[s,battle.b.pieces[s].modelId])) as Record<Slot,string>,damage:DUEL_SLOTS.filter(s=>battle.b.pieces[s].broken)}:undefined;
  const photo:Photo={rival,id,scene,caption,at:now,name:n.name,seed:n.seed,parts,damage:[...(save.damage??[])],happy};
  const all=[photo,...(save.photos??[])];
  const milestones=all.filter(p=>p.id==='first'||p.id==='introduce');
  const latest=all.filter(p=>!milestones.includes(p)).slice(0,30-milestones.length);
  return {...save,photos:all.filter(p=>latest.includes(p)||milestones.includes(p))};
}
