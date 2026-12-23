import { traits } from './agency';
import type { Nucleo } from '../shared';
import { cardDef, PIECE_BY_ID, type DuelState, type DuelEvent } from '../duelo';

type Rival = { wins:number; losses:number; last:'win'|'loss'|'draw' };
export interface BattleMemory {
  rivals: Record<string,Rival>;
  uses: Record<string,number>;
  favorite?: string;
  cardUses?: Record<string,number>;
  favoriteCard?: string;
  sacrifice?: {name:string;rival:string;count:number};
  closest?: {hp:number;rival:string};
  fusions: number;
  comeback?: string;
}

export function historyOf(n:Nucleo) {
  return n.life?.keepsakes?.battles;
}

function preference(previous:BattleMemory|undefined, duel:DuelState) {
  const uses = {...previous?.uses};
  const models = new Set<string>();
  for (const e of duel.log) {
    if (e.side === 'a' && ((e.type === 'card_played' && !e.text?.startsWith('Preparas ')) || e.type === 'reaction') &&
      e.source && e.source !== 'core') models.add(duel.a.pieces[e.source].modelId);
  }
  let favorite = previous?.favorite;
  for (const model of models) {
    uses[model] = (uses[model] ?? 0) + 1;
    if (uses[model] > (favorite ? uses[favorite] : 1)) favorite = model;
  }
  return {uses,favorite};
}

function technique(previous:BattleMemory|undefined,duel:DuelState) {
  const cardUses={...previous?.cardUses};
  const played=new Set(duel.log.filter(e=> e.side==='a' && e.cardId && e.source &&
    !['pulso-basico','enfriar'].includes(e.cardId) &&
    (e.type==='reaction' || (e.type==='card_played' && !e.text?.startsWith('Preparas '))))
    .map(e=>e.cardId!));
  let favoriteCard=previous?.favoriteCard;
  for(const id of played){
    cardUses[id]=(cardUses[id] ?? 0)+1;
    if(cardUses[id]>(favoriteCard ? cardUses[favoriteCard] ?? 1 : 1)) favoriteCard=id;
  }
  return {cardUses,favoriteCard};
}

export function rememberBattle(previous:BattleMemory|undefined, duel:DuelState):BattleMemory {
  const rival = duel.b.name;
  const last = previous?.rivals[rival];
  const won = duel.winner === 'a';
  const lost = duel.winner === 'b';
  const record:Rival = {
    wins:(last?.wins ?? 0)+Number(won),
    losses:(last?.losses ?? 0)+Number(lost),
    last:won ? 'win' : lost ? 'loss' : 'draw',
  };
  const memory:BattleMemory = {
    ...previous, ...preference(previous,duel), ...technique(previous,duel),
    rivals:{...previous?.rivals,[rival]:record},
    fusions:(previous?.fusions ?? 0) + duel.log.filter(e => e.type === 'overheat_shutdown' && e.side === 'a').length,
  };
  const hp = duel.a.pieces.head.hp;
  if (won && hp > 0 && hp <= 10 && hp < (memory.closest?.hp ?? 11)) memory.closest = {hp,rival};
  if (won && last?.last === 'loss') memory.comeback = rival;
  for (const e of duel.log) {
    if (e.side === 'a' && e.type === 'card_played' && e.cardId === 'despiece' && e.target) {
      memory.sacrifice = {name:duel.a.pieces[e.target].name,rival,count:(memory.sacrifice?.count ?? 0)+1};
    }
  }
  return memory;
}

export function benchLine(n:Nucleo, equipped:string[]) {
  const memory = historyOf(n);
  const id = memory?.favorite;
  if (!id || !PIECE_BY_ID[id]) return memory?.favoriteCard
    ? n.name+' practica su técnica favorita, '+cardDef(memory.favoriteCard).name+'.' : undefined;
  const piece = PIECE_BY_ID[id].name;
  const verb = {Gato:'roza con la frente',Oso:'abraza',Abeja:'le canta tres notas a'}[n.medal ?? 'Oso'];
  return equipped.includes(id)
    ? n.name+' '+verb+' su pieza favorita, '+piece+'.'
    : n.name+' dejó un lugar en el banco para '+piece+'.';
}

export function arenaLine(n:Nucleo, duel:DuelState, played?:DuelEvent) {
  const memory = historyOf(n);
  const animal = n.medal ?? 'Oso';
  const familiar = !!n.playerName;
  if (played?.cardId === 'despiece') {
    return familiar ? {Oso:'¿Me lo guardas?',Abeja:'Me falta un compás.',Gato:'Ese era mío.'}[animal] : '(…!)';
  }
  if (duel.a.heat >= 90) return memory?.fusions && familiar ? 'Otra vez no…' : '!! >.<';
  if (played?.cardId && played.cardId===memory?.favoriteCard && !played.text?.startsWith('Preparas '))
    return familiar ? {Oso:'¡Nuestra técnica!',Abeja:'¡Me sé ese ritmo!',Gato:'¡Esa es la mía!'}[animal] : '(^.^)!';
  if (played?.source && played.source !== 'core' && !played.text?.startsWith('Preparas ') && duel.a.pieces[played.source].modelId === memory?.favorite)
    return familiar ? {Oso:'¡Mi vieja amiga!',Abeja:'¡Al compás!',Gato:'Esa sí.'}[animal] : '(^.^)!';
  const last = memory?.rivals[duel.b.name]?.last;
  if (last && duel.round === 1 && !duel.log.some(e => e.side === 'a' && e.type === 'card_played')) {
    if (!familiar) return last === 'loss' ? '(ò.ó)' : 'o.o!';
    if (last !== 'loss') return '¡Te conozco!';
    return {Oso:'Juntos esta vez.',Abeja:'Cambié el ritmo.',Gato:'Ahora me toca.'}[animal];
  }
  return '';
}

export function fittingLine(n:Nucleo) {
  const animal = n.medal ?? 'Oso';
  if (!n.playerName) return {Oso:'(o.o)?',Abeja:'o.o ♪',Gato:'(=^.^=)'}[animal];
  return {
    Oso:'¿Me ayudas a ajustarlo?',
    Abeja:'Uno, dos… ¡encaja!',
    Gato:'Déjame probarlo a mí.',
  }[animal];
}

export function resultLine(n:Nucleo,duel:DuelState) {
  const animal = n.medal ?? 'Oso';
  const win = duel.winner === 'a';
  if (!n.playerName) {
    if (duel.draw) return '(o.o)?';
    return win ? {Oso:'(^.^) !',Abeja:'\\o/ ♪',Gato:'(=^.^=)'}[animal]
      : {Oso:'(ó.ò)',Abeja:'>.< …',Gato:'(=._.=)'}[animal];
  }
  const t=traits(n);
  if (!win && t.courage >= 2 && t.courage > t.care && t.courage > t.curiosity) return 'Quiero volver a intentarlo. Esta vez decidiré yo.';
  if (win && t.care >= 2 && t.care > t.courage && t.care > t.curiosity) return 'Me alegra que los dos estemos bien.';
  if (t.curiosity >= 2 && t.curiosity > t.care && t.curiosity > t.courage) return 'Aprendí algo. ¿Y tú?';
  if (duel.draw) return {Oso:'Seguimos aquí.',Abeja:'¡Al mismo tiempo!',Gato:'¿Otra?'}[animal];
  if (!win) return {
    Oso:'Quédate un rato conmigo.',
    Abeja:'Perdí el compás. ¿Me lo marcas?',
    Gato:'No me mires así. Puedo volver.',
  }[animal];
  if (duel.a.pieces.head.hp <= 10) return {
    Oso:'Me temblaron las manos.',
    Abeja:'¡Por una nota!',
    Gato:'Me quedan vidas.',
  }[animal];
  if (duel.signal?.used) return {
    Oso:'Te escuché, '+n.playerName+'.',
    Abeja:'¡Entramos justo a tiempo!',
    Gato:'Esa señal sí me gustó.',
  }[animal];
  return {Oso:'Ven, chocamos las manos.',Abeja:'¡Una vuelta más!',Gato:'¿Viste eso?'}[animal];
}
