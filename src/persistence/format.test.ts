// @vitest-environment node
import { expect, it } from 'vitest';
import { bootstrapNewGame, resolveInitialSave } from '../app/gameState';
import { decode, encode, readable, maxBytes } from './format';
import { library } from '../duelo/programs';

const sample = () => ({ id: 'historia', createdAt: 1000, revision: 4, save: bootstrapNewGame(91, 1000) });
it.each([3, 4, 5])('conserva la historia y migra el formato v%i', async (version) => {
  const source = sample();
  source.save.schemaVersion = version;
  source.save.library = library();
  source.save.memories = ['Ganamos la copa'];
  const copy = await decode(await encode(source));
  expect(copy).toEqual(source);
  expect(resolveInitialSave(copy.save, 123, 2000).nucleos[0].seed).toBe(91);
});
it('detecta una alteración aun si el JSON es válido', async () => {
  const text = await encode(sample());
  await expect(decode(text.replace('historia', 'distinta'))).rejects.toThrow(/dañado/);
});
it('rechaza datos incompletos, versiones futuras y archivos excesivos', async () => {
  const source = sample();
  source.save.nucleos = [];
  await expect(decode(await encode(source))).rejects.toThrow();
  expect(readable({ ...sample().save, schemaVersion: 99 })).toBe(false);
  await expect(decode('x'.repeat(maxBytes + 1))).rejects.toThrow(/8 MB/);
  await expect(decode('{}')).rejects.toThrow();
});
it('impide importar piezas, cartas o combates que el juego no reconoce', () => {
  const { save } = sample();
  expect(readable({ ...save, loadout: { ...save.loadout, head: 'hoja' } })).toBe(false);
  expect(readable({ ...save, arena: { phase: 'playerAction' } })).toBe(false);
  expect(readable({ ...save, library: { ...library(), collection: ['falsa'] } })).toBe(false);
});
