// Smoke + determinismo del compositor por capas. No se comparan píxeles reales
// (eso es del motor gráfico); sí la ESTRUCTURA de llamadas con un ctx mock.

import { beforeEach, describe, expect, it } from 'vitest';
import { drawBot } from './bot';
import { clearAtlasCache } from './atlas';
import { makeMockCtx, makeTestBot } from './testMocks';

describe('drawBot', () => {
  const bounds = { x: 0, y: 0, width: 120, height: 160 };

  beforeEach(() => clearAtlasCache());

  it('dibuja (fillRect) sin lanzar con un bot sano', () => {
    const { ctx, calls } = makeMockCtx();
    expect(() => drawBot(ctx, makeTestBot(), { bounds })).not.toThrow();
    expect(calls.fillRect).toBeGreaterThan(0);
  });

  it('acepta flip sin lanzar', () => {
    const { ctx } = makeMockCtx();
    expect(() => drawBot(ctx, makeTestBot(), { bounds, flip: true })).not.toThrow();
  });

  it('dibuja bots con piezas rotas (hp=0) sin lanzar', () => {
    const { ctx, calls } = makeMockCtx();
    expect(() =>
      drawBot(ctx, makeTestBot(['head', 'leftArm']), { bounds }),
    ).not.toThrow();
    expect(calls.fillRect).toBeGreaterThan(0);
  });

  it('bot malformado (le falta una pieza) ⇒ degrada sin lanzar (no pantalla negra)', () => {
    // Regresión BUG-1: defensa en profundidad del compositor. Un bot sin `torso`
    // (o sin skin en un slot) NO debe reventar la escena: salta esa capa.
    const { ctx, calls } = makeMockCtx();
    const bot = makeTestBot();
    delete (bot.parts as Partial<typeof bot.parts>).torso;
    expect(() => drawBot(ctx, bot, { bounds })).not.toThrow();
    // Sigue dibujando el resto de capas (no se queda negra).
    expect(calls.fillRect).toBeGreaterThan(0);
  });

  it('bot sin cabeza (paleta por defecto) ⇒ no lanza', () => {
    // La paleta la define la cabeza; sin cabeza, cae al fallback en vez de crashear.
    const { ctx } = makeMockCtx();
    const bot = makeTestBot();
    delete (bot.parts as Partial<typeof bot.parts>).head;
    expect(() => drawBot(ctx, bot, { bounds })).not.toThrow();
  });

  it('firma retrocompatible: funciona SIN pose (como la llama el taller)', () => {
    const { ctx, calls } = makeMockCtx();
    expect(() => drawBot(ctx, makeTestBot(), { bounds })).not.toThrow();
    expect(calls.fillRect).toBeGreaterThan(0);
  });

  it('acepta una pose forzada global sin lanzar', () => {
    for (const pose of ['idle', 'attack', 'damaged', 'broken'] as const) {
      const { ctx, calls } = makeMockCtx();
      expect(() => drawBot(ctx, makeTestBot(), { bounds, pose })).not.toThrow();
      expect(calls.fillRect).toBeGreaterThan(0);
    }
  });

  it('acepta slots atacando sin lanzar', () => {
    const { ctx } = makeMockCtx();
    expect(() =>
      drawBot(ctx, makeTestBot(), { bounds, attacking: ['leftArm', 'head'] }),
    ).not.toThrow();
  });

  it('es DETERMINISTA: mismo bot+pose ⇒ mismas llamadas fillRect', () => {
    const a = makeMockCtx();
    const b = makeMockCtx();
    drawBot(a.ctx, makeTestBot(), { bounds });
    drawBot(b.ctx, makeTestBot(), { bounds });
    expect(a.fillRects).toEqual(b.fillRects);
    expect(a.fillRects.length).toBeGreaterThan(0);
  });

  it('bots con skins distintas producen dibujos distintos (identidad visual)', () => {
    const a = makeMockCtx();
    const b = makeMockCtx();
    const bot = makeTestBot();
    const other = makeTestBot();
    other.parts.head.skin = { ...other.parts.head.skin, headIdx: 1, legsIdx: 2, torsoIdx: 1 };
    other.parts.legs.skin = { ...other.parts.legs.skin, legsIdx: 2 };
    other.parts.torso.skin = { ...other.parts.torso.skin, torsoIdx: 1 };
    drawBot(a.ctx, bot, { bounds });
    drawBot(b.ctx, other, { bounds });
    expect(a.fillRects).not.toEqual(b.fillRects);
  });

  it('la pose broken cambia el dibujo respecto a idle', () => {
    const idle = makeMockCtx();
    const broken = makeMockCtx();
    drawBot(idle.ctx, makeTestBot(), { bounds, pose: 'idle' });
    drawBot(broken.ctx, makeTestBot(), { bounds, pose: 'broken' });
    expect(idle.fillRects).not.toEqual(broken.fillRects);
  });
});
