import { planReaction } from '../duelo/engine';
import {
  cardDef,
  effectiveCost,
  type CardInstance,
  type DuelState,
} from '../duelo';

// Simula pasar sin gastar energía. Las amenazas anteriores pueden romper
// la pieza que habilitaba esta reacción o invalidar el ataque siguiente.
export function reactionPlan(duel: DuelState, card: CardInstance) {
  const cost = effectiveCost(duel.a, card.cardId);
  if (duel.a.overheatedThisRound) return 'Apagado. No puedes reaccionar.';
  if (cost > duel.a.energy) return 'Falta energía para reaccionar.';
  if (cardDef(card.cardId).mobility && duel.a.immobilized)
    return 'Inmovilizado. No puedes esquivar.';
  const plan = planReaction(duel,card.uid);
  if (!plan) return 'Sin ataques compatibles este turno.';
  const warning = plan.window.resolvingStep > 0 ? ' Dejas pasar lo anterior.' : '';
  return {text: 'Al pasar podrás responder a '+cardDef(plan.threat.cardId).name+' por '+cost+' ϟ.'+warning};
}

export function reactionHint(duel:DuelState, card:CardInstance) {
  const result = reactionPlan(duel,card);
  return typeof result === 'string' ? result : result.text;
}
