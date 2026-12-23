import { cardDef, type CardInstance, type DuelState } from '../duelo';

/** Guidance follows real engine phases, not an artificial scripted battle. */
export function practiceHint(duel: DuelState, card: CardInstance | null): string {
  if (duel.phase === 'reactionWindow') return 'El rival ataca. Usa una reacción disponible o deja pasar.';
  if (duel.phase === 'endRound') return 'Conserva hasta dos cartas para la próxima ronda y ciérrala.';
  if (card) {
    const def = cardDef(card.cardId);
    if (def.reaction) return 'Prepara la reacción para interceptar el ataque rival.';
    if (def.needsTarget) return 'Toca una pieza resaltada para ejecutar la carta.';
    return 'Pulsa Jugar. Observa cómo cambia la energía o el calor.';
  }
  if (!duel.log.some(e => e.side === 'a' && e.type === 'card_played')) return 'Elige una carta o Pulso básico. El número amarillo indica energía.';
  if (duel.a.energy === 0) return 'Sin energía: pasa turno o usa Overclock. Vigila el calor: 100 provoca apagado.';
  return 'Rompe la cabeza rival para ganar. Enfriar reduce calor; pasa cuando quieras ceder el turno.';
}
