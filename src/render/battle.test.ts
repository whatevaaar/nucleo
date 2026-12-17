// HUD de combate DIEGÉTICO (Layout A): smoke de drawBattle sobre un BattleState
// REAL de combate/, hit-test puro pieceAtPoint, y escena por defecto battleScene.

import { describe, expect, it } from 'vitest';
import { createBattle, enqueueInput, tick, type BattleConfig } from '../combate';
import { drawBattle, pieceAtPoint, battleScene } from './battle';
import { makeMockCtx, makeTestBot, makeTestNucleo } from './testMocks';

function makeConfig(): BattleConfig {
  const nucleoA = { ...makeTestNucleo(), id: 'a-nuc' };
  const nucleoB = { ...makeTestNucleo(), id: 'b-nuc' };
  const botA = { ...makeTestBot(), id: 'a', nucleoId: 'a-nuc', name: 'A' };
  const botB = { ...makeTestBot(), id: 'b', nucleoId: 'b-nuc', name: 'B' };
  return { botA, nucleoA, botB, nucleoB, seed: 42 };
}

describe('battleScene (determinista)', () => {
  it('mismo tamaño ⇒ misma escena', () => {
    expect(battleScene(360, 420)).toEqual(battleScene(360, 420));
  });

  it('bot a a la izquierda del bot b', () => {
    const s = battleScene(360, 420);
    expect(s.a.x).toBeLessThan(s.b.x);
  });
});

describe('pieceAtPoint (hit-test puro)', () => {
  const box = { x: 0, y: 0, width: 120, height: 160 };

  it('un punto en la zona de la cabeza ⇒ head', () => {
    // La cabeza vive en cols 3..9, rows 0..5 de una grilla 12×16 (ver layout.ts).
    // El centro horizontal, cerca del tope, cae en la cabeza.
    expect(pieceAtPoint(box, 60, 10)).toBe('head');
  });

  it('un punto en la base ⇒ legs', () => {
    expect(pieceAtPoint(box, 60, 150)).toBe('legs');
  });

  it('un punto totalmente fuera ⇒ undefined', () => {
    expect(pieceAtPoint(box, -50, -50)).toBeUndefined();
  });
});

describe('drawBattle (HUD diegético, smoke)', () => {
  it('dibuja texto diegético (HP de cabeza) sin lanzar', () => {
    const { ctx, calls, texts } = makeMockCtx(360, 420);
    const state = createBattle(makeConfig());
    expect(() => drawBattle(ctx, state)).not.toThrow();
    // El Layout A usa fillText (regla "sin fuentes" levantada): hay texto.
    expect(calls.fillText).toBeGreaterThan(0);
    expect(texts.some((t) => t.startsWith('Cabeza'))).toBe(true);
  });

  it('con aimedTarget dibuja el HP de la pieza apuntada y su contorno', () => {
    const { ctx, calls, texts } = makeMockCtx(360, 420);
    const state = createBattle(makeConfig());
    drawBattle(ctx, state, { aimedTarget: 'torso' });
    // Etiqueta de la pieza apuntada + contorno (strokeRect).
    expect(texts.some((t) => t.includes('Torso'))).toBe(true);
    expect(calls.strokeRect).toBeGreaterThan(0);
  });

  it('dibuja etiqueta de estado cuando hay Guardia activa', () => {
    const { ctx, texts } = makeMockCtx(360, 420);
    const state = createBattle(makeConfig(), { aiSides: { a: false, b: false } });
    // El lado activo usa Guardia (torso) ⇒ guardTurns > 0.
    enqueueInput(state, { kind: 'ability', side: state.activeSide, slot: 'torso' });
    enqueueInput(state, { kind: 'endTurn', side: state.activeSide });
    tick(state);
    drawBattle(ctx, state);
    expect(texts.some((t) => t.includes('Guardia'))).toBe(true);
  });

  it('acepta una escena explícita', () => {
    const { ctx } = makeMockCtx(360, 420);
    const state = createBattle(makeConfig());
    const scene = battleScene(360, 420);
    expect(() => drawBattle(ctx, state, { scene })).not.toThrow();
  });
});
