// Smoke tests de drawNucleoEgg (CÁPSULA DE INCUBACIÓN, U-2c): no lanza en las 3
// fases, dibuja con el ctx mock (solo fillRect/save/restore/translate), es
// determinista con `anim` fijo, y cada núcleo sale con SU paleta (color por core).

import { describe, expect, it } from 'vitest';
import { drawNucleoEgg } from './egg';
import type { HatchPhase } from './scene';
import { resolvePalette } from './palette';
import { makeMockCtx } from './testMocks';

const BOUNDS = { x: 0, y: 0, width: 240, height: 300 };
const PALETTE = resolvePalette('Deep Sea');

describe('drawNucleoEgg (cápsula de incubación, smoke)', () => {
  const phases: HatchPhase[] = ['egg', 'hatching', 'hatched'];

  it('no lanza en ninguna de las 3 fases y pinta rects (pixel-art)', () => {
    for (const phase of phases) {
      const { ctx, calls } = makeMockCtx(240, 300);
      const progress = phase === 'hatching' ? 0.5 : phase === 'hatched' ? 1 : 0;
      expect(() =>
        drawNucleoEgg(ctx, phase, { bounds: BOUNDS, palette: PALETTE, progress, anim: 0.25 }),
      ).not.toThrow();
      // La cápsula se dibuja como rects cuantizados: hay fillRect en toda fase.
      expect(calls.fillRect).toBeGreaterThan(0);
    }
  });

  it('es determinista: mismas entradas (incl. anim) ⇒ mismos fillRects', () => {
    const a = makeMockCtx(240, 300);
    const b = makeMockCtx(240, 300);
    drawNucleoEgg(a.ctx, 'hatching', { bounds: BOUNDS, palette: PALETTE, progress: 0.4, anim: 0.3 });
    drawNucleoEgg(b.ctx, 'hatching', { bounds: BOUNDS, palette: PALETTE, progress: 0.4, anim: 0.3 });
    expect(b.fillRects).toEqual(a.fillRects);
  });

  it('cada núcleo eclosiona con SU paleta: paletas distintas ⇒ colores distintos', () => {
    const magma = makeMockCtx(240, 300);
    const arctic = makeMockCtx(240, 300);
    drawNucleoEgg(magma.ctx, 'hatched', {
      bounds: BOUNDS,
      palette: resolvePalette('Magma Core'),
      progress: 1,
      anim: 0,
    });
    drawNucleoEgg(arctic.ctx, 'hatched', {
      bounds: BOUNDS,
      palette: resolvePalette('Arctic Frost'),
      progress: 1,
      anim: 0,
    });
    const colorsOf = (c: typeof magma) => new Set(c.fillRects.map((r) => r.fillStyle));
    // El núcleo revelado usa colores de paleta ⇒ los conjuntos difieren.
    expect(colorsOf(magma)).not.toEqual(colorsOf(arctic));
  });

  it("'anim' por defecto (estático) no lanza y es estable", () => {
    const { ctx } = makeMockCtx(240, 300);
    expect(() =>
      drawNucleoEgg(ctx, 'egg', { bounds: BOUNDS, palette: PALETTE, progress: 0 }),
    ).not.toThrow();
  });

  it('tolera una caja degenerada (0×0) sin lanzar', () => {
    const { ctx } = makeMockCtx(240, 300);
    expect(() =>
      drawNucleoEgg(ctx, 'hatching', {
        bounds: { x: 10, y: 10, width: 0, height: 0 },
        palette: PALETTE,
        progress: 0.5,
        anim: 0.5,
      }),
    ).not.toThrow();
  });
});
