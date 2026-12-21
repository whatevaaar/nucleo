import type { DuelState } from './types';

const scout = { slot: 'head', model: 'Mantis-head', hint: 'Ojos compuestos · Marca el lanzador al empezar.' } as const;
const brace = { slot: 'legs', model: 'Tanque-legs', hint: 'Cadena doble · +12 escudo de torso contra Doble martillo.' } as const;
const vent = { slot: 'legs', model: 'Felino-legs', hint: 'Corvejones · Enfrían 10 antes del rastreo térmico.' } as const;
const aim = { slot: 'head', model: 'Tanque-head', hint: 'Periscopio · Marca el brazo izquierdo si hay coraza.' } as const;

export function counter(id: string, pattern: string) {
  if (id === 'liga-remache') return scout;
  if (id === 'liga-yunque') return brace;
  if (id === 'liga-final') return pattern === 'fantasma' ? vent : aim;
}

export function respond(state: DuelState, tactic?: string) {
  const { a, b, aiPattern, round } = state;
  const plan = counter(b.botId, aiPattern.id);
  if (!plan) return;
  const part = a.pieces[plan.slot];
  if (part.broken || part.disabledTtl || part.modelId !== plan.model) return;
  if (plan === brace && tactic === 'Doble martillo') a.pieces.torso.shield += 12;
  else if (plan === vent && tactic === 'Rastro térmico') a.heat -= 10;
  else if (plan === scout && round === 1) mark(b.pieces.rightArm);
  else if (plan === aim && tactic === 'Coraza frontal') mark(b.pieces.leftArm);
  else return;
  state.log.push({ type: 'guard', side: 'a', source: plan.slot, round, text: plan.hint });
}

function mark(piece: DuelState['b']['pieces']['head']) {
  piece.marked = true;
  piece.markTtl = 1;
}
