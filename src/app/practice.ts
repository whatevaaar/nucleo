import { cardDef, type CardInstance, type DuelState } from '../duelo';

export type Lesson = { step: number; focus: 'card' | 'target' | 'play' | 'pass' | 'react' | 'keep'; title: string; detail: string };

/** The coach follows the actual turn and never consumes inputs or alters the duel. */
export function practiceLesson(duel: DuelState, card: CardInstance | null): Lesson {
  if (duel.phase === 'reactionWindow') return {
    step: 4, focus: 'react', title: 'Defiende a tu robot',
    detail: 'El rival ataca. Elige una reacción disponible o deja pasar.',
  };
  if (duel.phase === 'endRound') return {
    step: 5, focus: 'keep', title: 'Conserva hasta dos cartas',
    detail: 'Toca las que quieras guardar y cierra la ronda. Recuperarás energía.',
  };
  if (card) {
    const def = cardDef(card.cardId);
    if (def.needsTarget) return {
      step: 2, focus: 'target', title: 'Apunta a una pieza',
      detail: def.selfTarget ? 'Toca una pieza resaltada de tu robot.' : 'Toca una pieza resaltada. Rompe la cabeza para ganar.',
    };
    return {
      step: 2, focus: 'play', title: def.reaction ? 'Prepara ' + def.name : 'Ejecuta ' + def.name,
      detail: def.reaction ? 'Pulsa Preparar para activarla ante el ataque rival.' : 'Pulsa Jugar y observa el cambio de energía o calor.',
    };
  }
  const played = duel.log.some(e => e.round === duel.round && e.side === 'a' && e.type === 'card_played');
  if (!played) return {
    step: 1, focus: 'card', title: 'Elige una carta',
    detail: 'Prueba Pulso básico. El número amarillo es su coste de energía.',
  };
  const hit = duel.log.filter(e => e.round === duel.round && e.type === 'hit' && e.side === 'a').at(-1);
  const result = hit?.damage ? 'Causaste ' + hit.damage + ' de daño. ' : '';
  return {
    step: 3, focus: 'pass', title: duel.a.energy ? 'Ataca otra vez o pasa turno' : 'Pasa el turno',
    detail: result + (duel.a.energy ? 'Reserva energía si quieres reaccionar al ataque rival.' : 'Sin energía. Overclock añade calor; a 100 tu robot se apaga.'),
  };
}
