// Implementación local-first de SaveRepository sobre IndexedDB (vía idb).
//
// Decisión: usamos la librería `idb` (wrapper de promesas de Dan Abramov) en vez de
// la IndexedDB cruda. Razón: IndexedDB basado en eventos es verboso y propenso a
// errores; `idb` es ~1KB, sin dependencias, y da una API async limpia. Como todo
// el acceso pasa por la interfaz SaveRepository, cambiar a otro backend (REST, SQLite
// en Capacitor, etc.) no toca los dominios de juego.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { SaveState } from '../shared/types';
import {
  slots,
  RevisionConflict,
  CartridgeReadError,
  currentSchema,
  type Cartridge,
  type SaveRepository,
  type SlotNumber,
  type Snapshot,
} from './types';
import { readable } from './format';

const DB_NAME = 'nucleo';
const DB_VERSION = 1;
const STORE = 'saves';
/** Clave única del save activo (v1 = un solo perfil local, sin cuentas). */
const ACTIVE_SAVE_KEY = 'active';

interface NucleoDb extends DBSchema {
  saves: {
    key: string;
    value: unknown;
  };
}

function openNucleoDb(reset: () => void): Promise<IDBPDatabase<NucleoDb>> {
  return openDB<NucleoDb>(DB_NAME, DB_VERSION, {
    blocking(_old, _next, event) {
      (event.target as IDBDatabase).close();
      reset();
    },
    terminated: reset,
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    },
  });
}

interface Meta extends Omit<Snapshot, 'save'> {
  backup?: Snapshot;
  checkpoint?: Snapshot;
}
const key = (slot: SlotNumber) => (slot === 1 ? ACTIVE_SAVE_KEY : 'slot:' + slot);
const info = (slot: SlotNumber) => 'info:' + slot;
const stamp = (m?: Meta) => (m ? m.id + '/' + m.revision : '');

function identity(createdAt: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return { id: Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(''), revision: 0, createdAt };
}

function inspect(slot: SlotNumber, raw: unknown, meta?: Meta): Cartridge {
  const ok = readable(raw);
  const fallback = meta?.backup;
  const backup = readable(fallback?.save) ? fallback : meta?.checkpoint;
  const version = (raw as SaveState | undefined)?.schemaVersion;
  return {
    slot,
    token: stamp(meta),
    damaged: !ok && (raw !== undefined || !!meta),
    newer: typeof version === 'number' && version > currentSchema,
    backup: readable(backup?.save) ? backup : undefined,
    current: ok
      ? {
          id: meta?.id ?? 'legacy-' + raw.nucleos[0].id,
          createdAt: meta?.createdAt ?? raw.savedAt,
          revision: meta?.revision ?? 0,
          save: raw,
        }
      : undefined,
  };
}

export function createIndexedDbRepository(): SaveRepository {
  let connection: Promise<IDBPDatabase<NucleoDb>> | undefined;
  const reset = () => {
    connection = undefined;
  };
  function database() {
    return (connection ??= openNucleoDb(reset).catch((error) => {
      reset();
      throw error;
    }));
  }
  let selected: SlotNumber = 1;
  let token = '';
  async function readAll() {
    const db = await database();
    const store = db.transaction(STORE).store;
    const active = await store.get('selected');
    const entries = await Promise.all(
      slots.map(async (slot) => {
        const [raw, meta] = await Promise.all([store.get(key(slot)), store.get(info(slot))]);
        return inspect(slot, raw, meta as Meta | undefined);
      }),
    );
    return { active: slots.find((slot) => slot === active) ?? 1, entries };
  }

  async function write(slot: SlotNumber, expected: string, save?: SaveState, replacement?: Snapshot) {
    const db = await database();
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.store;
    const [raw, data, active] = await Promise.all([
      store.get(key(slot)),
      store.get(info(slot)),
      store.get('selected'),
    ]);
    const meta = data as Meta | undefined;
    if (stamp(meta) !== expected || (save && (active ?? 1) !== selected)) throw new RevisionConflict();
    const entry = inspect(slot, raw, meta);
    if (entry.newer || (entry.damaged && !replacement)) throw new Error('Cartucho protegido.');
    // Importar una copia junto al original crea una historia independiente.
    if (replacement) {
      const others = await Promise.all(slots.filter((i) => i !== slot).map((i) => store.get(info(i))));
      if (others.some((other) => (other as Meta | undefined)?.id === replacement?.id)) {
        replacement = { ...identity(replacement.createdAt), save: replacement.save };
      }
    }
    const next = replacement?.save ?? save;
    const writes: Promise<unknown>[] = [];
    let nextToken = expected;
    if (next) {
      if (!readable(next)) throw new Error('Partida no válida.');
      const base = replacement ?? meta ?? identity(entry.current?.createdAt ?? next.savedAt);
      const previous = entry.current ?? entry.backup;
      const migrating = previous && previous.save.schemaVersion !== next.schemaVersion;
      const updated: Meta = {
        id: base.id,
        createdAt: base.createdAt,
        revision: Math.max(meta?.revision ?? 0, base.revision) + 1,
        backup: replacement ?? previous ?? { ...base, save: next },
        checkpoint: replacement || migrating ? previous : meta?.checkpoint,
      };
      nextToken = stamp(updated);
      writes.push(store.put(updated, info(slot)), store.put(next, key(slot)));
    }
    if (!save) writes.push(store.put(slot, 'selected'));
    await Promise.all([...writes, tx.done]);
    if (save) token = nextToken;
  }

  return {
    cartridges: {
      get selected() {
        return selected;
      },
      async list() {
        return (await readAll()).entries;
      },
      async mount(target, replacement) {
        await write(target.slot, target.token, undefined, replacement);
      },
    },
    async load() {
      const { active, entries } = await readAll();
      selected = active;
      const entry = entries[active - 1];
      token = entry.token;
      if (entry.damaged)
        throw new CartridgeReadError(
          entry.newer
            ? 'La partida requiere una versión más reciente. Se conservó intacta.'
            : 'No se pudo leer la partida. Abre Cartuchos para recuperar una copia.',
        );
      return entry.current?.save ?? null;
    },
    async save(state) {
      await write(selected, token, state);
    },
    async clear() {
      const db = await database();
      const tx = db.transaction(STORE, 'readwrite');
      const meta = (await tx.store.get(info(selected))) as Meta | undefined;
      if (stamp(meta) !== token) throw new RevisionConflict();
      await Promise.all([tx.store.delete(key(selected)), tx.store.delete(info(selected)), tx.done]);
      token = '';
    },
  };
}
