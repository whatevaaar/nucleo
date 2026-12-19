// duelo/rivals.ts — Armados y patrones de los tres primeros rivales (§7) y un
// armado inicial del jugador. En términos NATIVOS del duelo (PieceModel por slot);
// la integración con el inventario del taller se hace en la capa app.

import type { Slot } from '../shared';
import type { AiPattern, FighterSetup, PieceModel } from './types';
import { LAUNCHER_MODEL, pieceModel } from './pieces';

/** Un armado = modelo por cada uno de los 5 slots. */
export type Loadout = Record<Slot, PieceModel>;

/** Construye un Loadout a partir de ids de modelo (el lanzador es un id especial). */
function loadout(ids: Record<Slot, string>): Loadout {
  const out = {} as Loadout;
  for (const slot of Object.keys(ids) as Slot[]) {
    out[slot] = ids[slot] === 'lanzador' ? LAUNCHER_MODEL : pieceModel(ids[slot]);
  }
  // Los rivales conservan sus piezas de campaña y las repeticiones previas.
  if (ids.head === 'visor-guerra') out.head = { ...out.head, maxHp: 62 };
  if (ids.torso === 'torso-reactor') {
    out.torso = { ...out.torso, maxHp: 55, passive: 'reactor-store-energy', cards: ['sobrecarga', 'ventilar', 'ventilar'] };
  }
  return out;
}

/** Arma un FighterSetup a partir de identidad + loadout. */
export function fighterSetup(
  botId: string,
  nucleoId: string,
  name: string,
  models: Loadout,
  hp?: Partial<Record<Slot, number>>,
): FighterSetup {
  return { botId, nucleoId, name, models, hp };
}

/** Armado inicial recomendado del jugador (equilibrado, enseña lo básico). */
export const STARTER_PLAYER: Loadout = loadout({
  head: 'optica-scout',
  torso: 'torso-fortaleza',
  leftArm: 'blaster-mki',
  rightArm: 'hoja',
  legs: 'piernas-zancudas',
});

/** Definición de un rival: identidad, armado y patrón. */
export interface RivalDef {
  id: string;
  name: string;
  teaches: string;
  models: Loadout;
  pattern: AiPattern;
}

/** Chatarra Novata — enseña fuente/objetivo/defensa; misil guiado + ráfagas. */
export const CHATARRA_NOVATA: RivalDef = {
  id: 'chatarra-novata',
  name: 'Chatarra Novata',
  teaches: 'Fuente, objetivo y defensa. Rompe el lanzador, interfiere o absorbe.',
  models: loadout({
    head: 'optica-scout',
    torso: 'torso-reactor',
    leftArm: 'blaster-mki',
    rightArm: 'lanzador',
    legs: 'piernas-orugas',
  }),
  pattern: { id: 'chatarra', focus: 'arm', prefer: ['misil', 'rafaga'] },
};

/** Puño de Hierro — control del cuerpo a cuerpo; sujeta antes de aplastar. */
export const PUNO_DE_HIERRO: RivalDef = {
  id: 'puno-de-hierro',
  name: 'Puño de Hierro',
  teaches: 'Presiona tu cabeza. Puede proteger la cabeza hasta dos veces al quedar con 40 de vida o menos.',
  models: loadout({
    head: 'optica-scout',
    torso: 'torso-fortaleza',
    leftArm: 'martillo-hidraulico',
    rightArm: 'martillo-hidraulico',
    legs: 'piernas-orugas',
  }),
  pattern: { id: 'puno', focus: 'mixed', prefer: ['sujetar', 'aplastar', 'embestir'] },
};

/** Fantasma Gris — reserva de energía y lectura de patrones; marca y perfora. */
export const FANTASMA_GRIS: RivalDef = {
  id: 'fantasma-gris',
  name: 'Fantasma Gris',
  teaches: 'Reserva de energía y lectura. Protege la pieza marcada, cancela o fuerza apagado.',
  models: loadout({
    head: 'visor-guerra',
    torso: 'torso-reactor',
    leftArm: 'blaster-mki',
    rightArm: 'hoja',
    legs: 'piernas-zancudas',
  }),
  pattern: { id: 'fantasma', focus: 'head', prefer: ['marcar', 'perforante', 'rafaga'] },
};

/** Los tres rivales de la liga de barrio, en orden de dificultad. */
export const LEAGUE_RIVALS: readonly RivalDef[] = [
  CHATARRA_NOVATA,
  PUNO_DE_HIERRO,
  FANTASMA_GRIS,
];

/** Rival por id (o undefined). */
export function rivalById(id: string): RivalDef | undefined {
  return LEAGUE_RIVALS.find((r) => r.id === id);
}
