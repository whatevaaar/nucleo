// Contrato de la capa de persistencia.
// Interfaz agnóstica del backend: hoy IndexedDB, mañana un servidor remoto.
// Los dominios de juego dependen SOLO de esta interfaz, nunca de idb.

import type { SaveState } from '../shared/types';

export interface SaveRepository {
  /** Carga el save actual, o null si no hay ninguno. */
  load(): Promise<SaveState | null>;
  /** Persiste el save completo (sobrescribe). */
  save(state: SaveState): Promise<void>;
  /** Borra todo el estado persistido (reset de perfil). */
  clear(): Promise<void>;
}
