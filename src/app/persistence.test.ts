// Tests del wiring de persistencia (sin React/DOM): mock en memoria de
// SaveRepository + la decisión pura resolveInitialSave que usa el provider.
// Comprueba: bootstrap cuando no hay save, carga con decay/hatching cuando sí,
// y round-trip save/load/clear del repositorio mock.

import type { SaveRepository } from '../persistence';
import type { SaveState } from '../shared';
import { primaryNucleo } from './gameState';
import {
  APP_SCHEMA_VERSION,
  bootstrapNewGame,
  resolveInitialSave,
} from './gameState';

const SEED = 0xdeadbeef;
const T0 = 1_700_000_000_000;

/** Implementación en memoria de SaveRepository para tests. */
function createInMemoryRepository(initial: SaveState | null = null): SaveRepository {
  let store: SaveState | null = initial;
  return {
    async load() {
      return store;
    },
    async save(state) {
      store = state;
    },
    async clear() {
      store = null;
    },
  };
}

describe('SaveRepository en memoria (mock)', () => {
  it('round-trip: save luego load devuelve el mismo estado', async () => {
    const repo = createInMemoryRepository();
    const save = bootstrapNewGame(SEED, T0);
    expect(await repo.load()).toBeNull();
    await repo.save(save);
    expect(await repo.load()).toEqual(save);
    await repo.clear();
    expect(await repo.load()).toBeNull();
  });
});

describe('resolveInitialSave (decisión bootstrap vs carga)', () => {
  it('sin save previo ⇒ bootstrap de partida nueva', async () => {
    const repo = createInMemoryRepository(null);
    const existing = await repo.load();
    const save = resolveInitialSave(existing, SEED, T0);
    expect(save.nucleos).toHaveLength(1);
    expect(save.lastSeenAt).toBe(T0);
    expect(primaryNucleo(save)!.energy).toBe(100);
  });

  it('con save previo ⇒ carga con decaimiento + hatching aplicados', async () => {
    // Save antiguo: energía llena, guardado hace 20h, aún en egg.
    const old = bootstrapNewGame(SEED, T0);
    const repo = createInMemoryRepository(old);

    const twentyHoursLater = T0 + 20 * 3_600_000;
    const existing = await repo.load();
    const save = resolveInitialSave(existing, SEED, twentyHoursLater);

    // Decay ~20pt en 20h.
    expect(primaryNucleo(save)!.energy).toBeCloseTo(80, 5);
    // lastSeenAt se consumió hasta "ahora".
    expect(save.lastSeenAt).toBe(twentyHoursLater);
  });

  it('save con schemaVersion incompatible (< actual) ⇒ DESCARTA y bootea nuevo', () => {
    // Save de v1: esquema viejo + un bot de 4 piezas (sin `torso`), que es el que
    // reventaba el combate. resolveInitialSave debe descartarlo por completo.
    const legacy: SaveState = {
      ...bootstrapNewGame(SEED, T0),
      schemaVersion: APP_SCHEMA_VERSION - 1,
      bots: [
        // Bot malformado "de v1" (sin torso); si se cargara, crashearía el render.
        { id: 'old-bot', nucleoId: 'old', name: 'Legacy', tinpet: 'male', parts: {} as never },
      ],
    };

    const save = resolveInitialSave(legacy, SEED, T0);

    // Es un bootstrap nuevo: esquema actual, núcleo nuevo y SIN el bot viejo.
    expect(save.schemaVersion).toBe(APP_SCHEMA_VERSION);
    expect(save.bots).toEqual([]);
    expect(save.nucleos).toHaveLength(1);
    expect(save.nucleos[0].id).not.toBe('old');
    expect(primaryNucleo(save)!.energy).toBe(100);
  });

  it('save de la versión ACTUAL ⇒ carga normal (con decay/hatching)', () => {
    // Save compatible (bootstrapNewGame ya escribe schemaVersion actual).
    const current = bootstrapNewGame(SEED, T0);
    expect(current.schemaVersion).toBe(APP_SCHEMA_VERSION);

    const twentyHoursLater = T0 + 20 * 3_600_000;
    const save = resolveInitialSave(current, SEED, twentyHoursLater);

    // Se cargó (no se booteó de cero): mismo núcleo, con decay aplicado.
    expect(save.schemaVersion).toBe(APP_SCHEMA_VERSION);
    expect(save.nucleos[0].id).toBe(current.nucleos[0].id);
    expect(primaryNucleo(save)!.energy).toBeCloseTo(80, 5);
    expect(save.lastSeenAt).toBe(twentyHoursLater);
  });

  it('simula el ciclo real del provider: load → resolve → save', async () => {
    const repo = createInMemoryRepository(null);

    // 1er arranque: no hay save ⇒ bootstrap y persistir.
    const firstSave = resolveInitialSave(await repo.load(), SEED, T0);
    await repo.save(firstSave);

    // 2º arranque 5h después: hay save ⇒ carga con decay.
    const fiveHoursLater = T0 + 5 * 3_600_000;
    const secondSave = resolveInitialSave(await repo.load(), SEED, fiveHoursLater);
    expect(primaryNucleo(secondSave)!.energy).toBeCloseTo(95, 5);
    await repo.save(secondSave);

    // Lo persistido refleja el último estado normalizado.
    expect((await repo.load())!.lastSeenAt).toBe(fiveHoursLater);
  });
});
