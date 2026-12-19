import type { DuelState } from './types';

type Blueprint = {
  model: string;
  place: string;
  rivals: string[];
  instruction: string;
  meets: (duel:DuelState) => boolean;
};

export const blueprints: Blueprint[] = [
  { model:'torso-reactor', place:'El tianguis', rivals:['liga-remache'],
    instruction:'Gana tu primer duelo contra Remache.', meets:()=>true },
  { model:'interceptor', place:'El viaducto o Puño de Hierro', rivals:['liga-yunque','puno-de-hierro'],
    instruction:'Rompe un martillo y gana el duelo.',
    meets:d => d.b.pieces.leftArm.broken || d.b.pieces.rightArm.broken },
  { model:'lanzador-barrio', place:'Las azoteas', rivals:['liga-final'],
    instruction:'Gana la copa del barrio.', meets:()=>true },
  { model:'piernas-aracnidas', place:'Fantasma Gris', rivals:['fantasma-gris'],
    instruction:'Gana con las piernas intactas.', meets:d => !d.a.pieces.legs.broken },
  { model:'lanzallamas', place:'Chatarra Novata', rivals:['chatarra-novata'],
    instruction:'Gana con al menos 70 de calor sin fundirte.',
    meets:d => d.a.heat >= 70 && d.a.heat < 100 && !d.log.some(e => e.side === 'a' && e.type === 'overheat_shutdown') },
];

export function available(rival:string, owned:string[]) {
  return blueprints.find(p => p.rivals.includes(rival) && !owned.includes(p.model));
}
export function earned(duel:DuelState | undefined, owned:string[]) {
  if (duel?.phase !== 'finished' || duel.winner !== 'a') return;
  const plan = available(duel.b.botId,owned);
  return plan?.meets(duel) ? plan.model : undefined;
}
