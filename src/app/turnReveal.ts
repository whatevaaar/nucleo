// turnReveal.ts — lógica PURA del "revelado paso a paso" del turno del rival.
//
// El motor (combate/) resuelve un turno de IA ENTERO en una sola llamada a `tick()`.
// Si la UI encadena todos los `tick()` de IA de golpe (como hacía `advanceAiTurns`),
// el jugador NO VE lo que hizo el rival: salta directo a su turno. Esta capa NO
// cambia la lógica del motor; solo decide CUÁNDO llamar al siguiente `tick()` para
// REVELAR cada acción enemiga con un respiro.
//
// Se extrae aquí lo testeable (qué lado actúa ahora, si hay que seguir revelando,
// cuándo parar) para no dejar el pacing atrapado solo en `setTimeout`. El controller
// (useBattleController) usa estas funciones + un `setTimeout` para el delay visual.
//
// Pura/determinista: recibe un snapshot mínimo del estado y responde sí/no; no toca
// React, ni el reloj, ni el motor. Comentarios en español; identificadores en inglés.

import type { Side } from '../combate';

/** Delay por defecto (ms) entre revelaciones de turnos de la IA. */
export const AI_REVEAL_DELAY_MS = 750;

/** Snapshot mínimo del estado que necesita el planificador de revelado. */
export interface TurnRevealSnapshot {
  /** true si la batalla ya terminó. */
  over: boolean;
  /** Lado cuyo turno está activo ahora mismo. */
  activeSide: Side;
}

/**
 * ¿Debe la UI revelar (ejecutar) OTRO turno de IA?
 * Sí mientras la batalla siga viva y el testigo esté en el lado enemigo. En cuanto
 * el turno vuelve al jugador (o la batalla termina), se detiene el revelado.
 *
 * @param snap       Snapshot del estado actual.
 * @param enemySide  Lado controlado por la IA.
 */
export function shouldRevealAiTurn(
  snap: TurnRevealSnapshot,
  enemySide: Side,
): boolean {
  return !snap.over && snap.activeSide === enemySide;
}

/**
 * Fase de turno para el banner de la UI. Se deriva del snapshot + de si hay un
 * revelado de IA en curso:
 *   - 'player':  es el turno del jugador (puede actuar).
 *   - 'enemy':   se está revelando el turno del rival (animación en curso).
 *   - 'over':    la batalla terminó.
 */
export type TurnPhase = 'player' | 'enemy' | 'over';

/**
 * Deriva la fase de turno para el banner. `revealing` indica que el controller
 * tiene un `setTimeout` de revelado en vuelo (aunque el testigo ya haya vuelto al
 * jugador en el estado del motor, la UI sigue "mostrando" al rival hasta que el
 * último paso se asiente). Pura.
 */
export function turnPhaseFor(
  snap: TurnRevealSnapshot,
  playerSide: Side,
  revealing: boolean,
): TurnPhase {
  if (snap.over) return 'over';
  if (revealing || snap.activeSide !== playerSide) return 'enemy';
  return 'player';
}
