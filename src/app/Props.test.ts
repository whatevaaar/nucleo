import { it, expect } from 'vitest';
import { sphere } from './Props';
import { palette } from './PixelArt';
it('four discrete rolls retain the pixel palette and bounded silhouette', () => {
  const frames = [0, 1, 2, 3].map((i) => sphere(i, false, false));
  expect(new Set(frames.map((f) => JSON.stringify(f))).size).toBe(4);
  for (const frame of [...frames, sphere(1, true, true)]) {
    expect(frame.length).toBe(16);
    expect(frame.every((row) => row.length === 16)).toBe(true);
    expect(frame.flat().every((c) => c === '.' || Object.hasOwn(palette, c))).toBe(true);
  }
  expect(sphere(0, true, false)).not.toEqual(frames[0]);
});
