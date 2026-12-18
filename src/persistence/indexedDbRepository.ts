// Implementación local-first de SaveRepository sobre IndexedDB (vía idb).
//
// Decisión: usamos la librería `idb` (wrapper de promesas de Dan Abramov) en vez de
// la IndexedDB cruda. Razón: IndexedDB basado en eventos es verboso y propenso a
// errores; `idb` es ~1KB, sin dependencias, y da una API async limpia. Como todo
// el acceso pasa por la interfaz SaveRepository, cambiar a otro backend (REST, SQLite
// en Capacitor, etc.) no toca los dominios de juego.

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { SaveState } from '../shared/types';
import type { SaveRepository } from './types';

const DB_NAME = 'nucleo';
const DB_VERSION = 1;
const STORE = 'saves';
/** Clave única del save activo (v1 = un solo perfil local, sin cuentas). */
const ACTIVE_SAVE_KEY = 'active';

interface NucleoDb extends DBSchema {
  saves: {
    key: string;
    value: SaveState;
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

export function createIndexedDbRepository(): SaveRepository {
  // Reutiliza la conexión de carga para iniciar la escritura sin otra apertura
  // asíncrona al entrar en una decisión que el jugador podría recargar.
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
  return {
    async load() {
      const db = await database();
      const state = await db.get(STORE, ACTIVE_SAVE_KEY);
      return state ?? null;
    },
    async save(state) {
      const db = await database();
      await db.put(STORE, state, ACTIVE_SAVE_KEY);
    },
    async clear() {
      const db = await database();
      await db.delete(STORE, ACTIVE_SAVE_KEY);
    },
  };
}
