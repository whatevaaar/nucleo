// combatLog.ts — traducción PURA del log del motor a texto legible en español.
//
// El motor (combate/) emite un `BattleEvent[]` determinista y neutro (tipos +
// slots + daño). La UI necesita leerlo en el turno del rival, sobre todo, para
// entender QUÉ pasó. Esta capa traduce cada evento a una línea corta en español
// desde el punto de vista del JUGADOR (lado 'a'): "Tu Disparo → cabeza rival (−7)"
// vs "Rival usa Guardia".
//
// Es una función pura y determinista (sin React, sin DOM, sin reloj): recibe el
// log + el lado del jugador y devuelve las últimas N líneas listas para pintar.
// Testeable de forma aislada (ver combatLog.test.ts).
// Comentarios en español; identificadores en inglés.

import type { Slot } from '../shared';
import type { BattleEvent, Side } from '../combate';

/** Cuántas líneas recientes conserva la UI por defecto. */
export const COMBAT_LOG_LINES = 6;

/** Etiquetas cortas de pieza para el log (en minúscula, van dentro de una frase). */
const SLOT_WORD: Record<Slot, string> = {
  head: 'cabeza',
  torso: 'torso',
  leftArm: 'brazo izq.',
  rightArm: 'brazo der.',
  legs: 'piernas',
};

/** Una línea de log ya traducida, con una clave estable para React. */
export interface CombatLogLine {
  /** Clave estable (índice del evento en el log global). */
  key: number;
  /** Texto legible en español, desde el punto de vista del jugador. */
  text: string;
  /** true si la línea pertenece a una acción del jugador (para resaltar). */
  mine: boolean;
}

/** Sujeto de una frase según el lado que la origina: "Tu" (jugador) / "Rival". */
function subject(side: Side, playerSide: Side): string {
  return side === playerSide ? 'Tu' : 'Rival';
}

/**
 * Traduce UN evento a una línea de texto, o null si es un evento "de plomería"
 * que no aporta al jugador (turn_start/round_start/turn_end). Determinista.
 */
function describe(ev: BattleEvent, playerSide: Side): string | null {
  const mine = ev.side === playerSide;
  const who = subject(ev.side, playerSide);
  switch (ev.type) {
    case 'ability': {
      // El golpe real se narra en 'hit'/'miss'; aquí solo utilidades sin impacto.
      // (attack genera además un hit/miss, que es la línea informativa.)
      return null;
    }
    case 'hit': {
      const part = ev.target ? SLOT_WORD[ev.target] : 'objetivo';
      const dmg = ev.damage ?? 0;
      const crit = ev.crit ? ' ¡crítico!' : '';
      const target = mine ? `${part} rival` : `tu ${part}`;
      return `${who} ataque → ${target} (−${dmg})${crit}`;
    }
    case 'miss': {
      const part = ev.target ? SLOT_WORD[ev.target] : 'objetivo';
      const target = mine ? `${part} rival` : `tu ${part}`;
      return `${who} ataque → ${target}: falló`;
    }
    case 'guard':
      return `${who} usa Guardia`;
    case 'evade':
      return `${who} se prepara para evadir`;
    case 'refund':
      return `${who} recupera 1 Cycle`;
    case 'piece_broken': {
      const part = ev.part ?? ev.target;
      const word = part ? SLOT_WORD[part] : 'pieza';
      const owner = mine ? `tu ${word}` : `${word} rival`;
      return `¡${owner} rota!`;
    }
    case 'overclock_ready':
      return `${who} Overclock listo`;
    case 'overclock_release':
      return `${who} Overclock: aturde + escudo`;
    case 'stun':
      return `${who} aturdido: pierde el turno`;
    case 'defeat':
      // 'defeat' marca al PERDEDOR (cabeza destruida).
      return ev.side === playerSide ? 'Fuiste derrotado' : 'Rival derrotado';
    case 'round_start':
    case 'turn_start':
    case 'turn_end':
      return null;
    default:
      return null;
  }
}

/**
 * Traduce el log completo a las últimas `limit` líneas legibles (orden cronológico,
 * la más reciente al final). Filtra los eventos de plomería. Pura y determinista.
 *
 * @param log         Log de eventos del motor (state.log), de más viejo a más nuevo.
 * @param playerSide  Lado del jugador (para redactar "Tu" vs "Rival").
 * @param limit       Máximo de líneas a devolver (por defecto COMBAT_LOG_LINES).
 */
export function translateCombatLog(
  log: readonly BattleEvent[],
  playerSide: Side,
  limit: number = COMBAT_LOG_LINES,
): CombatLogLine[] {
  const lines: CombatLogLine[] = [];
  for (let i = 0; i < log.length; i += 1) {
    const text = describe(log[i], playerSide);
    if (text === null) continue;
    lines.push({ key: i, text, mine: log[i].side === playerSide });
  }
  // Las últimas `limit` (las más recientes), conservando el orden cronológico.
  return lines.slice(Math.max(0, lines.length - limit));
}
