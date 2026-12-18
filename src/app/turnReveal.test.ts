// Tests PUROS del planificador del revelado del turno del rival. Aquí probamos la
// lógica "¿sigo revelando?" y "¿qué fase muestro?" aislada del setTimeout/React,
// para que el pacing NO quede atrapado solo en el timer sin test.

import { describe, expect, it } from 'vitest';
import { shouldRevealAiTurn, turnPhaseFor } from './turnReveal';

describe('shouldRevealAiTurn (puro)', () => {
  it('sí cuando el testigo está en el enemigo y la batalla sigue', () => {
    expect(shouldRevealAiTurn({ over: false, activeSide: 'b' }, 'b')).toBe(true);
  });

  it('no cuando el testigo volvió al jugador', () => {
    expect(shouldRevealAiTurn({ over: false, activeSide: 'a' }, 'b')).toBe(false);
  });

  it('no cuando la batalla terminó (aunque el testigo esté en el enemigo)', () => {
    expect(shouldRevealAiTurn({ over: true, activeSide: 'b' }, 'b')).toBe(false);
  });
});

describe('turnPhaseFor (puro)', () => {
  it("fase 'over' si la batalla terminó (prioridad máxima)", () => {
    expect(turnPhaseFor({ over: true, activeSide: 'a' }, 'a', false)).toBe('over');
    expect(turnPhaseFor({ over: true, activeSide: 'b' }, 'a', true)).toBe('over');
  });

  it("fase 'player' en el turno del jugador sin revelado en vuelo", () => {
    expect(turnPhaseFor({ over: false, activeSide: 'a' }, 'a', false)).toBe('player');
  });

  it("fase 'enemy' si el testigo está en el enemigo", () => {
    expect(turnPhaseFor({ over: false, activeSide: 'b' }, 'a', false)).toBe('enemy');
  });

  it("fase 'enemy' mientras hay un revelado en vuelo aunque el testigo ya volvió", () => {
    // Entre pasos del revelado el motor puede haber devuelto el testigo al jugador,
    // pero la UI sigue mostrando "Turno del rival" hasta que el timer se asiente.
    expect(turnPhaseFor({ over: false, activeSide: 'a' }, 'a', true)).toBe('enemy');
  });
});
