// Catálogo de arquetipos de piezas diseñados a mano.
// Los números base vienen de la tabla "Números base" del BUILD_SPEC (sección Combate).
// Cada arquetipo define los STATS de una pieza; la skin es procedural (ver skin.ts).
//
// Reparto por slot (15 piezas en v1):
//   head     -> acción 'aim'   (alta precisión, poder menor)
//   torso    -> sin acción; núcleo defensivo (maxHp alto + armor)
//   leftArm  -> acción 'shoot' (precisión media, esquivable)
//   rightArm -> acción 'melee' (alto poder, menor precisión)
//   legs     -> sin acción; aportan evasion + chargeMod/cooldownMod
//
// Los rangos de HP respetan la tabla: head 40–60, brazos 25–40, legs 30–45.
// El torso es la pieza más resistente (núcleo defensivo): maxHp 55–80 + armor.
// Los rangos no son RNG aquí: cada arquetipo fija un maxHp concreto DENTRO del rango
// para que el catálogo sea estable y balanceado a mano.

import type { AttackType, PartAction, PartArmor, PartMobility, Slot } from '../shared';

/**
 * Especificación de stats de una pieza accionable (head/brazos).
 * Es la acción tal cual la consume el combate, más el maxHp de la pieza.
 */
export interface ActionArchetype {
  /** Id estable del arquetipo (parte del id final de la Part). */
  id: string;
  /** Nombre legible de la pieza. */
  name: string;
  /** Slot al que pertenece este arquetipo. */
  slot: Extract<Slot, 'head' | 'leftArm' | 'rightArm'>;
  /** Puntos de vida máximos (dentro del rango de la tabla para su slot). */
  maxHp: number;
  /** Acción que la pieza aporta al combate. */
  action: PartAction;
}

/**
 * Especificación de stats de unas piernas: sin acción, solo movilidad.
 * `evasion` en el rango 10–30; chargeMod/cooldownMod en puntos porcentuales (±15).
 */
export interface LegsArchetype {
  id: string;
  name: string;
  slot: Extract<Slot, 'legs'>;
  maxHp: number;
  mobility: PartMobility;
}

/**
 * Especificación de stats de un torso: sin acción, núcleo defensivo.
 * Aporta maxHp alto + `armor` (reducción de daño que el combate v2 usará). La
 * habilidad Guardia/Overclock del torso NO va en v1; aquí solo se definen los stats.
 */
export interface TorsoArchetype {
  id: string;
  name: string;
  slot: Extract<Slot, 'torso'>;
  maxHp: number;
  armor: PartArmor;
}

/** Un arquetipo del catálogo es accionable, piernas o torso. */
export type Archetype = ActionArchetype | LegsArchetype | TorsoArchetype;

/** Discrimina un arquetipo de piernas (type guard reutilizable). */
export function isLegsArchetype(a: Archetype): a is LegsArchetype {
  return a.slot === 'legs';
}

/** Discrimina un arquetipo de torso (type guard reutilizable). */
export function isTorsoArchetype(a: Archetype): a is TorsoArchetype {
  return a.slot === 'torso';
}

// --- Cabezas: acción 'aim' (alta precisión, poder menor). maxHp 40–60. ---

const HEADS: ActionArchetype[] = [
  {
    id: 'head-scout',
    name: 'Scout Optic',
    slot: 'head',
    maxHp: 45,
    action: { type: 'aim', power: 16, success: 88, charge: 2000, cooldown: 1700 },
  },
  {
    id: 'head-sentinel',
    name: 'Sentinel Core',
    slot: 'head',
    maxHp: 55,
    action: { type: 'aim', power: 18, success: 85, charge: 2200, cooldown: 1800 },
  },
  {
    id: 'head-warhead',
    name: 'Warhead Visor',
    slot: 'head',
    maxHp: 60,
    action: { type: 'aim', power: 20, success: 82, charge: 2400, cooldown: 1900 },
  },
];

// --- Torsos: sin acción; núcleo defensivo (maxHp alto + armor). maxHp 55–80. ---

const TORSOS: TorsoArchetype[] = [
  {
    id: 'torso-chassis',
    name: 'Light Chassis',
    slot: 'torso',
    maxHp: 55,
    armor: { armor: 6 },
  },
  {
    id: 'torso-bulwark',
    name: 'Bulwark Plating',
    slot: 'torso',
    maxHp: 68,
    armor: { armor: 10 },
  },
  {
    id: 'torso-fortress',
    name: 'Fortress Core',
    slot: 'torso',
    maxHp: 80,
    armor: { armor: 14 },
  },
];

// --- Brazo izquierdo: acción 'shoot' (precisión media, esquivable). maxHp 25–40. ---

const LEFT_ARMS: ActionArchetype[] = [
  {
    id: 'larm-blaster',
    name: 'Blaster MkI',
    slot: 'leftArm',
    maxHp: 30,
    action: { type: 'shoot', power: 13, success: 72, charge: 1300, cooldown: 1100 },
  },
  {
    id: 'larm-repeater',
    name: 'Repeater MkII',
    slot: 'leftArm',
    maxHp: 34,
    action: { type: 'shoot', power: 14, success: 70, charge: 1400, cooldown: 1200 },
  },
  {
    id: 'larm-cannon',
    name: 'Rail Cannon',
    slot: 'leftArm',
    maxHp: 38,
    action: { type: 'shoot', power: 16, success: 66, charge: 1600, cooldown: 1400 },
  },
];

// --- Brazo derecho: acción 'melee' (alto poder, menor precisión). maxHp 25–40. ---

const RIGHT_ARMS: ActionArchetype[] = [
  {
    id: 'rarm-blade',
    name: 'Blade Striker',
    slot: 'rightArm',
    maxHp: 28,
    action: { type: 'melee', power: 24, success: 58, charge: 1700, cooldown: 1900 },
  },
  {
    id: 'rarm-hammer',
    name: 'Hammer Fist',
    slot: 'rightArm',
    maxHp: 36,
    action: { type: 'melee', power: 26, success: 55, charge: 1800, cooldown: 2000 },
  },
  {
    id: 'rarm-crusher',
    name: 'Crusher Claw',
    slot: 'rightArm',
    maxHp: 40,
    action: { type: 'melee', power: 29, success: 52, charge: 2000, cooldown: 2200 },
  },
];

// --- Piernas: sin acción; evasion 10–30, chargeMod/cooldownMod ±15%. maxHp 30–45. ---

const LEGS: LegsArchetype[] = [
  {
    id: 'legs-sprinter',
    name: 'Sprinter Frame',
    slot: 'legs',
    maxHp: 30,
    mobility: { evasion: 28, chargeMod: -12, cooldownMod: -8 },
  },
  {
    id: 'legs-strider',
    name: 'Strider Frame',
    slot: 'legs',
    maxHp: 38,
    mobility: { evasion: 20, chargeMod: 0, cooldownMod: 0 },
  },
  {
    id: 'legs-bulwark',
    name: 'Bulwark Frame',
    slot: 'legs',
    maxHp: 45,
    mobility: { evasion: 12, chargeMod: 10, cooldownMod: 15 },
  },
];

/**
 * Catálogo completo por slot. Orden ESTABLE: el índice es parte del contrato
 * determinista de `createPart` (misma seed/slot ⇒ mismo arquetipo elegido).
 */
export const ARCHETYPES_BY_SLOT: Record<Slot, Archetype[]> = {
  head: HEADS,
  torso: TORSOS,
  leftArm: LEFT_ARMS,
  rightArm: RIGHT_ARMS,
  legs: LEGS,
};

/** Catálogo plano (15 piezas en v1), útil para iteración/listados. */
export const ALL_ARCHETYPES: readonly Archetype[] = [
  ...HEADS,
  ...TORSOS,
  ...LEFT_ARMS,
  ...RIGHT_ARMS,
  ...LEGS,
];

/** Índice por id para búsquedas O(1) (p. ej. crear una Part de un archetypeId). */
export const ARCHETYPE_BY_ID: Readonly<Record<string, Archetype>> =
  Object.fromEntries(ALL_ARCHETYPES.map((a) => [a.id, a]));

/** Tipo de ataque canónico por slot accionable (para documentar el diseño). */
export const DEFAULT_TYPE_BY_SLOT: Record<
  Extract<Slot, 'head' | 'leftArm' | 'rightArm'>,
  AttackType
> = {
  head: 'aim',
  leftArm: 'shoot',
  rightArm: 'melee',
};
