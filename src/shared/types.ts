// Tipos core de NÚCLEO (fuente de verdad del dominio).
// Copiados fielmente del BUILD_SPEC (docs/BUILD_SPEC.md). No añadir features aquí.

export type AttackType = 'shoot' | 'aim' | 'melee';
export type Slot = 'head' | 'torso' | 'leftArm' | 'rightArm' | 'legs';

export type Temperament = 'aggressive' | 'defensive' | 'balanced' | 'erratic';
export type NucleoStage = 'egg' | 'hatching' | 'hatched';

/**
 * Chasis base del bot ("tinpet"): el cuerpo sobre el que se montan las 5 piezas.
 * De momento solo define la variante base (afecta render/visual); el combate no
 * lo lee. Dos variantes para dar identidad; ampliable sin romper el save.
 */
export type Tinpet = 'male' | 'female';

/** Afinidades: una por tipo de ataque + defensa. Rango 0–100. */
export type Affinities = Record<AttackType | 'defense', number>;

/** El "medal": la IA que da identidad y comportamiento al bot. */
export interface Nucleo {
  life?: import('../app/companion').Life;
  medal?: 'Oso' | 'Abeja' | 'Gato';
  playerName?: string;
  practice?: AttackType;
  id: string;
  name: string;
  seed: number;
  temperament: Temperament;
  affinities: Affinities; // 0–100, suben con entrenamiento
  bond: number; // 0–100, de "jugar"; modula el comportamiento de IA
  energy: number; // 0–100, decae con el tiempo; bajo ⇒ penalización suave
  stage: NucleoStage;
  hatchAt: number; // timestamp (ms)
}

/** Datos de piel procedural: índices de pieza + paleta temática. */
export interface PartSkin {
  headIdx: number;
  bodyIdx: number;
  torsoIdx: number;
  armsIdx: number;
  legsIdx: number;
  palette: string;
}

/** Acción de una parte accionable (cabeza + brazos). Tiempos en ms. */
export interface PartAction {
  type: AttackType;
  power: number;
  success: number;
  charge: number;
  cooldown: number;
}

/** Movilidad: exclusiva de las piernas. */
export interface PartMobility {
  evasion: number;
  chargeMod: number;
  cooldownMod: number;
}

/**
 * Defensa: exclusiva del torso (núcleo defensivo). Porta armadura/HP base; su
 * `armor` reduce el daño recibido. La habilidad Guardia y la lógica de Overclock
 * del torso viven en el motor de combate v2 (NO en v1): aquí solo es el dato.
 */
export interface PartArmor {
  armor: number;
}

export interface Part {
  id: string;
  slot: Slot;
  name: string;
  skin: PartSkin;
  maxHp: number;
  hp: number;
  action?: PartAction; // head + brazos
  mobility?: PartMobility; // solo piernas
  armor?: PartArmor; // solo torso
}

/** Robot ensamblado: núcleo + tinpet base + 5 piezas. */
export interface Bot {
  id: string;
  nucleoId: string;
  name: string;
  /** Chasis base sobre el que se montan las piezas (afecta render). */
  tinpet: Tinpet;
  parts: Record<Slot, Part>;
}

/**
 * Contenedor raíz de persistencia local-first.
 * Es lo único que serializa/deserializa la capa de persistencia.
 * `version` permite migraciones; `schemaVersion` refleja el formato del save.
 */
export interface SaveState {
  tutorialCompleted?: boolean;
  league?: import('../duelo/league').League;
  arena?: import('../duelo').DuelState;
  matches?: number;
  reward?: string;
  library?: import('../duelo/programs').Library;
  bonusPart?: string;
  blueprint?: string;
  firstChange?: number;
  damage?: Slot[];
  memories?: string[];
  photos?: import('../app/photos').Photo[];
  repairSession?: import('../app/calibration').RepairSession;
  nextCalibration?: import('../app/calibration').Calibration;
  rhythms?: number[];
  schemaVersion: number;
  savedAt: number; // timestamp del último guardado
  lastSeenAt: number; // para calcular decaimiento de energía al cargar
  nucleos: Nucleo[];
  bots: Bot[];
  inventory: Part[]; // piezas disponibles en el taller (modelo heredado)
  ghostSeeds: number[]; // seeds de los fantasmas sembrados localmente
  /**
   * Armado de duelo del jugador: id de modelo de pieza (catálogo `duelo/`) por
   * slot. Es el armado que usa la Arena por cartas. Additivo: un save sin este
   * campo cae al armado inicial (STARTER).
   */
  loadout?: Record<Slot, string>;
  /** Ids de modelos de pieza (catálogo `duelo/`) desbloqueados/poseídos. */
  ownedModels?: string[];
}
