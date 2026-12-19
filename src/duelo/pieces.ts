import { modules } from "./frames";
// duelo/pieces.ts — Catálogo modular (NUCLEO_PLAN §4.4) + lanzador
// rival. DATOS inmutables. HP = integridad de la pieza. Armadura base 0 salvo
// indicación. Cada fila suma exactamente tres cartas (copias incluidas). Los
// brazos (kind 'arm') pueden montarse en cualquier lado.

import type { PieceModel, SlotKind } from './types';

/** Catálogo plano de los modelos jugables. */
export const PIECE_MODELS: readonly PieceModel[] = [
  ...modules,
  {
    id: 'lanzador-barrio', kind:'arm', slot:'rightArm', name:'Lanzador de Lía',
    maxHp:26, armor:0, passive:null, cards:['misil','marcar','ventilar'],
  },
  // --- Cabezas ---
  {
    id: 'optica-scout',
    kind: 'head',
    slot: 'head',
    name: 'Óptica Scout',
    maxHp: 52,
    armor: 0,
    passive: 'scout-mark-bonus',
    cards: ['marcar', 'marcar', 'analizar'],
  },
  {
    id: 'visor-guerra',
    kind: 'head',
    slot: 'head',
    name: 'Visor de guerra',
    maxHp: 50,
    armor: 0,
    passive: 'warhead-first-strike',
    cards: ['perforante', 'perforante', 'marcar'],
  },
  // --- Torsos ---
  {
    id: 'torso-fortaleza',
    kind: 'torso',
    slot: 'torso',
    name: 'Fortaleza',
    maxHp: 72,
    armor: 3, // pasiva "armadura propia 3"
    passive: 'fortress-armor',
    cards: ['guardia', 'guardia', 'blindaje-reactivo'],
  },
  {
    id: 'torso-reactor',
    kind: 'torso',
    slot: 'torso',
    name: 'Reactor',
    maxHp: 65,
    armor: 0,
    passive: 'thermal-cycle',
    cards: ['sobrecarga', 'ventilar', 'guardia'],
  },
  // --- Brazos (montables en cualquier lado) ---
  {
    id: 'blaster-mki',
    kind: 'arm',
    slot: 'leftArm',
    name: 'Blaster MkI',
    maxHp: 32,
    armor: 0,
    passive: 'blaster-second-shot',
    cards: ['rafaga', 'rafaga', 'perforante'],
  },
  {
    id: 'hoja',
    kind: 'arm',
    slot: 'rightArm',
    name: 'Hoja',
    maxHp: 30,
    armor: 0,
    passive: 'blade-evade-bonus',
    cards: ['corte', 'corte', 'desviar'],
  },
  {
    id: 'martillo-hidraulico',
    kind: 'arm',
    slot: 'rightArm',
    name: 'Martillo hidráulico',
    maxHp: 42,
    armor: 0,
    passive: 'hammer-vs-armor',
    cards: ['aplastar', 'aplastar', 'sujetar'],
  },
  {
    id: 'lanzallamas',
    kind: 'arm',
    slot: 'leftArm',
    name: 'Lanzallamas',
    maxHp: 32,
    armor: 0,
    passive: 'flamer-extra-heat',
    cards: ['incinerar', 'incinerar', 'combustion'],
  },
  {
    id: 'interceptor',
    kind: 'arm',
    slot: 'leftArm',
    name: 'Interceptor',
    maxHp: 28,
    armor: 0,
    passive: 'interceptor-cool',
    cards: ['interferencia', 'interferencia', 'pulso-em'],
  },
  // --- Piernas ---
  {
    id: 'piernas-zancudas',
    kind: 'legs',
    slot: 'legs',
    name: 'Zancudas',
    maxHp: 34,
    armor: 0,
    passive: 'legs-free-retreat',
    cards: ['esquivar', 'esquivar', 'replegarse'],
  },
  {
    id: 'piernas-aracnidas',
    kind: 'legs',
    slot: 'legs',
    name: 'Arácnidas',
    maxHp: 38,
    armor: 0,
    passive: 'spider-ignore-immobilize',
    cards: ['emboscar', 'emboscar', 'replegarse'],
  },
  {
    id: 'piernas-orugas',
    kind: 'legs',
    slot: 'legs',
    name: 'Orugas',
    maxHp: 48,
    armor: 2, // pasiva "armadura propia 2"
    passive: 'tracks-armor-charge',
    cards: ['guardia', 'embestir', 'embestir'],
  },
];

/**
 * Lanzador del rival (§7): pieza con Misil ×2 y Ráfaga, 32 HP. Su pasiva anuncia
 * la trayectoria al preparar Misil (la IA publica source/target en la intención).
 * Es un brazo para poder romperlo y cancelar el misil.
 */
export const LAUNCHER_MODEL: PieceModel = {
  id: 'lanzador',
  kind: 'arm',
  slot: 'rightArm',
  name: 'Lanzador',
  maxHp: 32,
  armor: 0,
  passive: null,
  cards: ['misil', 'misil', 'rafaga'],
};

/** Índice por id (incluye el lanzador rival). */
export const PIECE_BY_ID: Readonly<Record<string, PieceModel>> = Object.fromEntries(
  [...PIECE_MODELS, LAUNCHER_MODEL].map((p) => [p.id, p]),
);

/** Modelos filtrados por familia de ranura (para el taller). */
export function modelsByKind(kind: SlotKind): PieceModel[] {
  return PIECE_MODELS.filter((p) => p.kind === kind);
}

/** Obtiene un modelo por id (lanza si no existe). */
export function pieceModel(id: string): PieceModel {
  const m = PIECE_BY_ID[id];
  if (!m) throw new Error(`pieceModel: modelo desconocido "${id}"`);
  return m;
}
