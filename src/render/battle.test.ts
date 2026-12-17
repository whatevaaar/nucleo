// HUD de combate: helper puro meterProgress + smoke test de las funciones de dibujo
// sobre un BattleState REAL de combate/ (createBattle + unos ticks).

import { describe, expect, it } from 'vitest';
import { createBattle, tick, type BattleConfig } from '../combate';
import {
  drawBattle,
  computeBattleHudLayout,
  meterProgress,
} from './battle';
import { makeMockCtx, makeTestBot, makeTestNucleo } from './testMocks';

function makeConfig(): BattleConfig {
  const nucleoA = { ...makeTestNucleo(), id: 'a-nuc' };
  const nucleoB = { ...makeTestNucleo(), id: 'b-nuc' };
  const botA = { ...makeTestBot(), id: 'a', nucleoId: 'a-nuc', name: 'A' };
  const botB = { ...makeTestBot(), id: 'b', nucleoId: 'b-nuc', name: 'B' };
  return { botA, nucleoA, botB, nucleoB, seed: 42 };
}

describe('meterProgress (puro)', () => {
  it('idle ⇒ 0', () => {
    const r = meterProgress({ slot: 'head', phase: 'idle', elapsedMs: 0 }, 2200, 1800);
    expect(r).toEqual({ phase: 'idle', frac: 0 });
  });

  it('charge ⇒ elapsed/charge clampeado', () => {
    const r = meterProgress({ slot: 'head', phase: 'charge', elapsedMs: 1100 }, 2200, 1800);
    expect(r.phase).toBe('charge');
    expect(r.frac).toBeCloseTo(0.5);
  });

  it('cooldown ⇒ elapsed/cooldown clampeado a 1', () => {
    const r = meterProgress({ slot: 'head', phase: 'cooldown', elapsedMs: 9999 }, 2200, 1800);
    expect(r.phase).toBe('cooldown');
    expect(r.frac).toBe(1);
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
    // Al menos las pistas de HP/medidores/overclock de ambos lados se dibujan.
    expect(calls.fillRect).toBeGreaterThan(0);
    expect(calls.strokeRect).toBeGreaterThan(0);
  });

  it('dibuja tras avanzar ticks (medidores en charge/cooldown) sin lanzar', () => {
    const { ctx } = makeMockCtx(800, 480);
    const state = createBattle(makeConfig());
    for (let i = 0; i < 120; i++) tick(state);
    expect(() => drawBattle(ctx, state)).not.toThrow();
  });

  it('acepta un layout explícito', () => {
    const { ctx } = makeMockCtx(800, 480);
    const state = createBattle(makeConfig());
    const layout = computeBattleHudLayout(800, 480);
    expect(() => drawBattle(ctx, state, layout)).not.toThrow();
  });
});
