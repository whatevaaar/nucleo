import {
  applyInput,
  cardDef,
  currentThreat,
  effectiveCost,
  legalReactions,
  type CardInstance,
  type DuelState,
} from '../duelo';

// Simula pasar sin gastar energía. Las amenazas anteriores pueden romper
// la pieza que habilitaba esta reacción o invalidar el ataque siguiente.
export function reactionHint(duel: DuelState, card: CardInstance) {
  const cost = effectiveCost(duel.a, card.cardId);
  if (duel.a.overheatedThisRound) return 'Apagado. No puedes reaccionar.';
  if (cost > duel.a.energy) return 'Falta energía para reaccionar.';
  if (cardDef(card.cardId).mobility && duel.a.immobilized)
    return 'Inmovilizado. No puedes esquivar.';
  let next = applyInput(duel, { kind: 'pass', side: 'a' });
  while (next.phase === 'reactionWindow') {
    const threat = currentThreat(next);
    if (!threat) break;
    if (legalReactions(next).some((c) => c.uid === card.uid)) {
      return (
        'Reserva ' + cost + ' ϟ. Al pasar podrás responder a ' + cardDef(threat.cardId).name + '.'
      );
    }
    next = applyInput(next, { kind: 'pass', side: 'a' });
  }
  return 'Sin ataques compatibles este turno.';
}
