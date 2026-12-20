import type { Fighter, PassiveId } from './types';

const definitions = [
  {id:'cat-pounce', name:'Acecho felino', goal:'Muévete para +4 daño esta ronda'},
  {id:'siege', name:'Asedio tanque', goal:'Escudo en cabeza: Obús +5 daño'},
  {id:'mantis-hunt', name:'Caza mantis', goal:'Golpea una marca para robar 1'},
  {id:'shell-salvage', name:'Caparazón', goal:'Al perder brazo: +12 escudo'},
] as const;
export type SignatureId = typeof definitions[number]['id'];

export function signatureLabel(id: SignatureId) {
  return definitions.find(d=>d.id===id)!.name;
}

function condition(id: SignatureId, f: Fighter, rival: Fighter): boolean {
  switch(id) {
    case 'cat-pounce': return f.mobilityUsedThisRound;
    case 'siege': return f.pieces.head.shield > 0;
    case 'mantis-hunt': return Object.values(rival.pieces).some(p=>p.marked && !p.broken);
    case 'shell-salvage': return !f.pieces.leftArm.broken || !f.pieces.rightArm.broken;
  }
}

export function signatureStatus(f: Fighter, rival: Fighter) {
  return definitions.flatMap(def=>{
    const pieces = Object.values(f.pieces).filter(p=>p.passive === def.id);
    if (!pieces.length) return [];
    const online = pieces.some(p=>!p.broken && !p.disabledTtl);
    return [{...def, status: !online ? 'offline' : condition(def.id,f,rival) ? 'ready' : 'prepare'}];
  });
}

export function signatureDamage(f: Fighter, source: PassiveId | null | undefined, usable: boolean) {
  const bonus: {id:SignatureId; damage:number}[] = [];
  if (f.mobilityUsedThisRound && Object.values(f.pieces).some(p=>p.passive==='cat-pounce' && !p.broken && !p.disabledTtl))
    bonus.push({id:'cat-pounce',damage:4});
  if (source === 'siege' && usable && f.pieces.head.shield > 0)
    bonus.push({id:'siege',damage:5});
  return bonus;
}
