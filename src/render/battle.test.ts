// HUD de combate por turnos: helper puro cooldownProgress + smoke test de las
// funciones de dibujo sobre un BattleState REAL de combate/ (createBattle + ticks).

import { describe, expect, it } from 'vitest';
import { createBattle, enqueueInput, tick, type BattleConfig } from '../combate';
import {
  drawBattle,
  computeBattleHudLayout,
  cooldownProgress,
} from './battle';
import { makeMockCtx, makeTestBot, makeTestNucleo } from './testMocks';

function makeConfig(): BattleConfig {
  const nucleoA = { ...makeTestNucleo(), id: 'a-nuc' };
  const nucleoB = { ...makeTestNucleo(), id: 'b-nuc' };
  const botA = { ...makeTestBot(), id: 'a', nucleoId: 'a-nuc', name: 'A' };
  const botB = { ...makeTestBot(), id: 'b', nucleoId: 'b-nuc', name: 'B' };
  return { botA, nucleoA, botB, nucleoB, seed: 42 };
}

describe('cooldownProgress (puro)', () => {
  it('sin cooldown ⇒ 0', () => {
    expect(cooldownProgress(0, 2)).toBe(0);
  });

  it('cooldown parcial ⇒ fracción remaining/total', () => {
    expect(cooldownProgress(1, 2)).toBeCloseTo(0.5);
  });

  it('total 0 ⇒ 0 (sin división por cero)', () => {
    expect(cooldownProgress(1, 0)).toBe(0);
  });
});

describe('computeBattleHudLayout (determinista)', () => {
  it('mismo tamaño ⇒ mismo layout', () => {
    expect(computeBattleHudLayout(800, 480)).toEqual(computeBattleHudLayout(800, 480));
  });

  it('panel a a la izquierda del panel b', () => {
    const l = computeBattleHudLayout(800, 480);
    expect(l.a.hpBars.head.x).toBeLessThan(l.b.hpBars.head.x);
  });
});

describe('drawBattle (smoke)', () => {
  it('dibuja el HUD de un estado recién creado sin lanzar', () => {
    const { ctx, calls } = makeMockCtx(800, 480);
    const state = createBattle(makeConfig());
    expect(() => drawBattle(ctx, state)).not.toThrow();
    expect(calls.fillRect).toBeGreaterThan(0);
    expect(calls.strokeRect).toBeGreaterThan(0);
  });

  it('dibuja tras avanzar un turno (habilidad usada ⇒ cooldown) sin lanzar', () => {
    const { ctx } = makeMockCtx(800, 480);
    const state = createBattle(makeConfig(), { aiSides: { a: false, b: false } });
    enqueueInput(state, { kind: 'ability', side: state.activeSide, slot: 'head', target: 'head' });
    enqueueInput(state, { kind: 'endTurn', side: state.activeSide });
    tick(state);
    expect(() => drawBattle(ctx, state)).not.toThrow();
  });

  it('acepta un layout explícito', () => {
    const { ctx } = makeMockCtx(800, 480);
    const state = createBattle(makeConfig());
    const layout = computeBattleHudLayout(800, 480);
    expect(() => drawBattle(ctx, state, layout)).not.toThrow();
  });
});
