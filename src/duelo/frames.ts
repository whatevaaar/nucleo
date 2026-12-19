import type { PieceModel } from './types';

export const frames = ['Felino','Tanque','Mantis','Escarabajo'] as const;
export type Frame = typeof frames[number];

export function assemble(frame: Frame) {
  return { head: frame+'-head', torso: frame+'-torso', legs: frame+'-legs',
    leftArm: frame+'-arm', rightArm: frame+'-arm' };
}

function part(frame: Frame, kind: PieceModel['kind'], name: string, maxHp: number,
  cards: PieceModel['cards'], passive: PieceModel['passive'], armor = 0): PieceModel {
  return {id: frame+'-'+kind, kind, slot:kind === 'arm' ? 'leftArm' : kind,
    name, maxHp, armor, cards, passive};
}

export const modules = [
  part('Felino','head','Radar de lince',49,['analizar','marcar','esquivar'],'scout-mark-bonus'),
  part('Felino','torso','Dínamo',58,['replegarse','guardia','ventilar'],'reactor-store-energy'),
  part('Felino','arm','Zarpa',29,['corte','corte','esquivar'],'blade-evade-bonus'),
  part('Felino','legs','Corvejones',33,['replegarse','esquivar','emboscar'],'legs-free-retreat'),
  part('Tanque','head','Periscopio',56,['perforante','analizar','marcar'],'scout-mark-bonus'),
  part('Tanque','torso','Casamata',69,['guardia','ventilar','blindaje-reactivo'],'fortress-armor',3),
  part('Tanque','arm','Obús',38,['perforante','rafaga','guardia'],'blaster-second-shot'),
  part('Tanque','legs','Cadena doble',50,['embestir','guardia','ventilar'],'tracks-armor-charge',2),
  part('Mantis','head','Ojos compuestos',48,['marcar','marcar','emboscar'],'scout-mark-bonus'),
  part('Mantis','torso','Élitro solar',53,['sobrecarga','ventilar','desviar'],'reactor-store-energy'),
  part('Mantis','arm','Hoz',30,['corte','sujetar','desviar'],'hammer-vs-armor'),
  part('Mantis','legs','Zancos de salto',35,['emboscar','esquivar','replegarse'],'spider-ignore-immobilize'),
  part('Escarabajo','head','Cornamenta',55,['embestir','marcar','aplastar'],'warhead-first-strike'),
  part('Escarabajo','torso','Caparazón',66,['guardia','blindaje-reactivo','guardia'],'fortress-armor',3),
  part('Escarabajo','arm','Tenaza',40,['sujetar','aplastar','corte'],'hammer-vs-armor'),
  part('Escarabajo','legs','Anclas',43,['embestir','embestir','replegarse'],'tracks-armor-charge',2),
];
