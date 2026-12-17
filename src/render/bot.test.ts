// Smoke test del compositor de bot: llama a fillRect sin lanzar.
// No se comparan píxeles (eso es del motor gráfico, no de esta capa).

import { describe, expect, it } from 'vitest';
import { drawBot } from './bot';
import { makeMockCtx, makeTestBot } from './testMocks';

describe('drawBot', () => {
  const bounds = { x: 0, y: 0, width: 120, height: 160 };

  it('dibuja (fillRect) sin lanzar con un bot sano', () => {
    const { ctx, calls } = makeMockCtx();
    expect(() => drawBot(ctx, makeTestBot(), { bounds })).not.toThrow();
    expect(calls.fillRect).toBeGreaterThan(0);
  });

  it('acepta flip sin lanzar', () => {
    const { ctx } = makeMockCtx();
    expect(() =>
      drawBot(ctx, makeTestBot(), { bounds, flip: true }),
    ).not.toThrow();
  });

  it('dibuja bots con piezas rotas (hp=0) sin lanzar', () => {
    const { ctx, calls } = makeMockCtx();
    expect(() =>
      drawBot(ctx, makeTestBot(['head', 'leftArm']), { bounds }),
    ).not.toThrow();
    expect(calls.fillRect).toBeGreaterThan(0);
  });
});
