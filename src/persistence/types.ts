// Contrato de la capa de persistencia.
// Interfaz agnóstica del backend: hoy IndexedDB, mañana un servidor remoto.
// Los dominios de juego dependen SOLO de esta interfaz, nunca de idb.

import type { SaveState } from '../shared/types';

export interface SaveRepository {
  cartridges?: Cartridges;
  /** Carga el save actual, o null si no hay ninguno. */
  load(): Promise<SaveState | null>;
  /** Persiste el save completo (sobrescribe). */
  save(state: SaveState): Promise<void>;
  /** Borra únicamente el cartucho seleccionado. */
  clear(): Promise<void>;
}

export const currentSchema = 5;
export class CartridgeReadError extends Error {}
export class RevisionConflict extends Error {
  constructor() {
    super('Otra pestaña modificó la partida. Recarga antes de continuar.');
  }
}
export const slots = [1, 2, 3] as const;
export type SlotNumber = (typeof slots)[number];
export interface Snapshot {
  id: string;
  createdAt: number;
  revision: number;
  save: SaveState;
}

export interface Cartridge {
  slot: SlotNumber;
  token: string;
  current?: Snapshot;
  backup?: Snapshot;
  damaged: boolean;
  newer: boolean;
}

export interface Cartridges {
  readonly selected: SlotNumber;
  list(): Promise<Cartridge[]>;
  mount(target: Cartridge, replacement?: Snapshot): Promise<void>;
}

// Un transporte futuro debe rechazar una revisión remota distinta a la esperada.
// El número de ranura es local. Solo el ID viaja entre dispositivos.
export interface SyncTransport {
  pull(id: string): Promise<{ snapshot: Snapshot; etag: string } | null>;
  push(snapshot: Snapshot, expectedEtag: string | null): Promise<{ etag: string }>;
}
