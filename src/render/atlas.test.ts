// Atlas de sprites: importación perezosa (no rasteriza al importar), fallback
// por fillRect sin backend de canvas real, determinismo de la composición.

import { beforeEach, describe, expect, it } from 'vitest';
import { drawSprite, clearAtlasCache } from './atlas';
import { resolvePalette } from './palette';
import { makeMockCtx } from './testMocks';
import type { Rect } from './layout';

const palette = resolvePalette('Deep Sea');
const rect: Rect = { x: 0, y: 0, width: 48, height: 48 };

describe('atlas / drawSprite', () => {
  beforeEach(() => clearAtlasCache());

  it('no lanza con un ctx mock (fallback por fillRect en Node/test)', () => {
    const { ctx, calls } = makeMockCtx();
    expect(() =>
      drawSprite(ctx, {
        layer: 'head',
        variant: 0,
        pose: 'idle',
        palette,
        paletteName: 'Deep Sea',
        rect,
      }),
    ).not.toThrow();
    // En jsdom no hay 2d real ⇒ se usa el fallback y SÍ hay fillRect.
    expect(calls.fillRect).toBeGreaterThan(0);
  });

  it('es determinista: mismos inputs ⇒ mismas llamadas fillRect', () => {
    const a = makeMockCtx();
    const b = makeMockCtx();
    const opts = {
      layer: 'legs' as const,
      variant: 2,
      pose: 'idle' as const,
      palette,
      paletteName: 'Deep Sea',
      rect,
    };
    drawSprite(a.ctx, opts);
    drawSprite(b.ctx, opts);
    expect(a.fillRects).toEqual(b.fillRects);
    expect(a.fillRects.length).toBeGreaterThan(0);
  });

  it('respeta el flip (cambia las coordenadas horizontales)', () => {
    const normal = makeMockCtx();
    const flipped = makeMockCtx();
    const base = {
      layer: 'rightArm' as const,
      variant: 1,
      pose: 'idle' as const,
      palette,
      paletteName: 'Deep Sea',
      rect,
    };
    drawSprite(normal.ctx, base);
    drawSprite(flipped.ctx, { ...base, flip: true });
    expect(normal.fillRects).not.toEqual(flipped.fillRects);
  });

  it('alpha=0 (o rota) aún no lanza', () => {
    const { ctx } = makeMockCtx();
    expect(() =>
      drawSprite(ctx, {
        layer: 'torso',
        variant: 0,
        pose: 'broken',
        palette,
        paletteName: 'Deep Sea',
        rect,
        alpha: 0.4,
      }),
    ).not.toThrow();
  });
});
