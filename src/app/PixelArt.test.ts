import { expect, it } from 'vitest';
import { CARDS, PIECE_MODELS } from '../duelo';
import { pixelPaths } from './PixelArt';

it('cada carta tiene un dibujo propio, incluso las reacciones y las del núcleo', () => {
  const images = Object.keys(CARDS).map((id) => pixelPaths(id, 'card'));
  expect(new Set(images.map((image) => JSON.stringify(image))).size).toBe(images.length);
  for (const image of images) expect(Object.keys(image).length).toBeGreaterThan(1);
});
it('el taller puede mostrar todos los modelos disponibles', () => {
  for (const { id } of PIECE_MODELS)
    expect(Object.keys(pixelPaths(id, 'part')).length).toBeGreaterThan(1);
});
