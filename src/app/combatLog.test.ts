// Tests PUROS de la traducción del log de combate a español legible.
// El log del motor es neutro (tipos + slots); aquí verificamos que cada evento se
// redacta desde el punto de vista del JUGADOR ("Tu" vs "Rival") y que el recorte a
// las últimas N líneas conserva el orden cronológico.

import { describe, expect, it } from 'vitest';
import type { BattleEvent } from '../combate';
import { translateCombatLog, COMBAT_LOG_LINES } from './combatLog';

/** Helper: arma un evento con lo mínimo + overrides. */
function ev(partial: Partial<BattleEvent> & { type: BattleEvent['type']; side: BattleEvent['side'] }): BattleEvent {
  return { tick: 0, round: 1, ...partial };
}

describe('translateCombatLog (puro)', () => {
  it('un golpe del jugador se narra como "Tu ataque → <pieza> rival (−N)"', () => {
    const log: BattleEvent[] = [
      ev({ type: 'hit', side: 'a', target: 'head', damage: 7 }),
    ];
    const lines = translateCombatLog(log, 'a');
    expect(lines).toHaveLength(1);
    expect(lines[0].text).toContain('Tu');
    expect(lines[0].text).toContain('cabeza rival');
    expect(lines[0].text).toContain('−7');
    expect(lines[0].mine).toBe(true);
  });

  it('un golpe del rival se narra como "Rival ataque → tu <pieza> (−N)"', () => {
    const log: BattleEvent[] = [
      ev({ type: 'hit', side: 'b', target: 'leftArm', damage: 5 }),
    ];
    const lines = translateCombatLog(log, 'a');
    expect(lines[0].text).toContain('Rival');
    expect(lines[0].text).toContain('tu brazo izq.');
    expect(lines[0].mine).toBe(false);
  });

  it('marca el crítico', () => {
    const log: BattleEvent[] = [
      ev({ type: 'hit', side: 'a', target: 'torso', damage: 12, crit: true }),
    ];
    expect(translateCombatLog(log, 'a')[0].text).toContain('¡crítico!');
  });

  it('Guardia / rotura / overclock / stun se traducen', () => {
    const log: BattleEvent[] = [
      ev({ type: 'guard', side: 'b' }),
      ev({ type: 'piece_broken', side: 'a', part: 'leftArm' }),
      ev({ type: 'overclock_release', side: 'a' }),
      ev({ type: 'stun', side: 'b' }),
    ];
    const texts = translateCombatLog(log, 'a').map((l) => l.text);
    expect(texts.some((t) => t.includes('Rival usa Guardia'))).toBe(true);
    expect(texts.some((t) => t.includes('brazo izq.') && t.includes('rota'))).toBe(true);
    expect(texts.some((t) => t.includes('Overclock'))).toBe(true);
    expect(texts.some((t) => t.includes('aturdido'))).toBe(true);
  });

  it('omite eventos de plomería (turn_start/round_start/turn_end/ability)', () => {
    const log: BattleEvent[] = [
      ev({ type: 'round_start', side: 'a' }),
      ev({ type: 'turn_start', side: 'a' }),
      ev({ type: 'ability', side: 'a', part: 'head' }),
      ev({ type: 'turn_end', side: 'a' }),
    ];
    expect(translateCombatLog(log, 'a')).toHaveLength(0);
  });

  it('recorta a las últimas N líneas conservando el orden cronológico', () => {
    const log: BattleEvent[] = [];
    for (let i = 0; i < COMBAT_LOG_LINES + 4; i += 1) {
      log.push(ev({ type: 'hit', side: 'a', target: 'head', damage: i, tick: i }));
    }
    const lines = translateCombatLog(log, 'a');
    expect(lines).toHaveLength(COMBAT_LOG_LINES);
    // La última línea corresponde al último evento (daño mayor) ⇒ orden cronológico.
    expect(lines[lines.length - 1].text).toContain(`−${COMBAT_LOG_LINES + 3}`);
  });

  it('respeta un límite explícito', () => {
    const log: BattleEvent[] = [
      ev({ type: 'hit', side: 'a', target: 'head', damage: 1 }),
      ev({ type: 'hit', side: 'a', target: 'head', damage: 2 }),
      ev({ type: 'hit', side: 'a', target: 'head', damage: 3 }),
    ];
    const lines = translateCombatLog(log, 'a', 2);
    expect(lines).toHaveLength(2);
    expect(lines[0].text).toContain('−2');
    expect(lines[1].text).toContain('−3');
  });
});
