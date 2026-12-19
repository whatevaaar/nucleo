import { expect, it } from 'vitest';
import { PIECE_MODELS } from '../duelo';
import { pixelPaths } from './PixelArt';

it('el taller puede mostrar todos los modelos disponibles', () => {
  for (const { id } of PIECE_MODELS)
    expect(Object.keys(pixelPaths(id, 'part')).length).toBeGreaterThan(1);
});
