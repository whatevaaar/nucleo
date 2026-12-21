import { tracksHeat } from './thermal';
import { startRoute } from './routes';
import { respond } from './counters';
import type { DuelState, DuelPiece } from './types';

function online(piece: DuelPiece) {
  return !piece.broken && !piece.disabledTtl;
}

export function roundTactic({ b, a, round, aiPattern }: DuelState) {
  const { leftArm, rightArm, torso } = b.pieces;
  if (b.botId === 'liga-yunque' && round % 2 === 0 && online(leftArm) && online(rightArm))
    return 'Doble martillo';
  if (b.botId !== 'liga-final') return;
  if (aiPattern.id === 'fantasma' && tracksHeat(b, a)) return 'Rastro térmico';
  const intact = online(leftArm) && leftArm.hp === leftArm.maxHp;
  if (aiPattern.id === 'puno' && online(torso) && intact && round % 2 === 1)
    return 'Coraza frontal';
}

export function prepareTactic(state: DuelState) {
  startRoute(state);
  respond(state, roundTactic(state));
  const tactic = roundTactic(state);
  if (!tactic) return { extraDraw: 0 };
  const shield = tactic === 'Coraza frontal';
  if (shield) state.b.pieces.head.shield += 6;
  else state.b.energy++;
  const text = tactic + (shield ? ' · +6 escudo de cabeza' : ' · +1 energía y +1 carta');
  const source = shield ? 'leftArm' as const : undefined;
  return { extraDraw: shield ? 0 : 1, text, source };
}

export function activeTactic(state: DuelState) {
  const bonus = state.log.find(e => e.round === state.round && e.type === 'tactic');
  const arm = state.b.pieces.leftArm;
  if (bonus?.source === 'leftArm' && arm.hp < arm.maxHp) return;
  return bonus;
}

export function breachCoraza(state: DuelState) {
  const head = state.b.pieces.head;
  head.shield = Math.max(0, head.shield - 6);
  head.marked = true;
  head.markTtl = 2;
  state.log.push({round:state.round, side:'b', type:'guard', source:'leftArm',
    text:'Coraza rota · cabeza marcada.'});
}
