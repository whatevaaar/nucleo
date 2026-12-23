// duelo/ — Motor de combate POR CARTAS (NUCLEO_PLAN §4). Rediseño del combate:
// mazo de 15 cartas (5 piezas × 3), energía + calor, reacciones, intenciones del
// rival, cobertura (el torso absorbe la mitad del daño a la cabeza), roturas que
// retiran cartas de todas las zonas, Overclock. Estado PURO, serializable y
// determinista: nada aquí toca render/UI/DOM/reloj. El ÚNICO consumidor de RNG es
// el barajado del mazo; el daño es determinista por los valores de carta.
//
// Comentarios en español; identificadores en inglés.

import type { Slot } from '../shared';

/** Las dos esquinas del duelo. 'a' = jugador, 'b' = rival. */
export type Side = 'a' | 'b';

/**
 * Etiquetas de carta (§4.5). Gobiernan qué reacción puede cancelarlas y cómo
 * interactúan con pasivas/movilidad. Se muestran en pantalla.
 */
export type CardTag = 'guided' | 'dodgeable' | 'melee' | 'mobility' | 'reaction';

/**
 * Efecto de una carta, data-driven. El resolutor despacha por estos campos; no hay
 * `switch(cardId)` en la resolución. Cada campo es opcional: una carta combina los
 * que necesite. Las ramas condicionales se expresan con `conditional`.
 */
export interface CardEffect {
  /** Daño base a la pieza objetivo (antes de modificadores/cobertura/armadura). */
  damage?: number;
  /** Ignora la armadura del destino (Perforante). */
  ignoreArmor?: boolean;
  /** Calor que se añade al PROPIO lado tras resolver. */
  selfHeat?: number;
  /** Calor que se añade al lado RIVAL. */
  rivalHeat?: number;
  /** Calor que se le quita al PROPIO lado. */
  selfCool?: number;
  /** Calor que se le quita al lado RIVAL (Combustión). */
  rivalCool?: number;
  /** Energía ganada (Sobrecarga). */
  energyGain?: number;
  /** Cartas a robar (Analizar/Ventilar). */
  draw?: number;
  /** Cartas a descartar de la mano tras robar (Analizar). */
  discard?: number;
  /** Escudo otorgado a una pieza propia. target: 'chosen' usa el objetivo elegido. */
  shield?: { amount: number; target: 'chosen' | 'head' };
  /** Marca a la pieza objetivo (ignora cobertura una vez; §4.5 Marcar). */
  mark?: boolean;
  /** Inmoviliza al rival esta ronda (bloquea evasión y movilidad; Sujetar). */
  immobilize?: boolean;
  /** Desactiva un componente rival esta ronda y la próxima (Pulso EM). */
  disableComponent?: boolean;
  /**
   * Rama condicional (Combustión: +daño si rival ≥ umbral de calor; Emboscar: +daño
   * tras una acción de movilidad esta ronda).
   */
  conditional?: {
    when: 'rivalHeatAtLeast' | 'selfMobilityUsed';
    threshold?: number;
    /** Efecto que se FUSIONA sobre el base cuando la condición se cumple. */
    bonus: Partial<CardEffect>;
  };
}

/**
 * Efecto de una carta de REACCIÓN. Se paga al usarla y modifica un impacto
 * entrante concreto (la amenaza compatible). Una reacción por amenaza.
 */
export interface ReactionEffect {
  /** Qué etiqueta de amenaza puede cancelar (Interferencia=guided, Esquivar=dodgeable). */
  cancels?: CardTag;
  /** Absorbe hasta N del impacto antes del HP (Blindaje reactivo). */
  absorb?: number;
  /** Devuelve N a la fuente si absorbió daño (Blindaje reactivo). */
  reflect?: number;
  /** Reduce el golpe en N (Desviar). */
  reduce?: number;
  /** Causa N a la fuente del golpe (Desviar/Blindaje). */
  damageToSource?: number;
  /** Solo reduce golpes cuerpo a cuerpo (Desviar). */
  meleeOnly?: boolean;
}

/** Definición de una carta (dato inmutable del diccionario §4.5). */
export interface CardDef {
  exhaust?: boolean;
  /** Id estable (p.ej. 'perforante', 'guardia'). */
  id: string;
  /** Nombre legible para la UI (español). */
  name: string;
  /** Coste en energía (0–3). Las reacciones se pagan al usarlas. */
  cost: number;
  /** Etiquetas (guided/dodgeable/melee/mobility/reaction). */
  tags: CardTag[];
  /** Texto corto para la UI. */
  text: string;
  /** Efecto de acción (si no es puramente reacción). */
  effect?: CardEffect;
  /** Efecto de reacción (si lleva la etiqueta 'reaction'). */
  reaction?: ReactionEffect;
  /** true si necesita elegir una pieza objetivo. */
  needsTarget?: boolean;
  /** true si el objetivo es una pieza PROPIA (escudos) en vez de enemiga. */
  selfTarget?: boolean;
  /** true si la carta es una acción de movilidad (marca mobilityUsed). */
  mobility?: boolean;
}

/** Pasiva de una pieza (dato inmutable; el motor la lee por `id`). */
export type PassiveId =
  | 'cat-pounce'
  | 'siege'
  | 'mantis-hunt'
  | 'shell-salvage'
  | 'thermal-cycle'
  | 'scout-mark-bonus' // Óptica Scout: primer ataque contra marca +4
  | 'warhead-first-strike' // Visor de guerra: 1er ataque de la ronda +5 calor +2 daño
  | 'fortress-armor' // Fortaleza: armadura propia 3
  | 'reactor-store-energy' // Reactor: guarda hasta 1 energía para la próxima ronda
  | 'blaster-second-shot' // Blaster MkI: 2º ataque del brazo en la ronda +4
  | 'blade-evade-bonus' // Hoja: tras esquivar, próximo Corte del duelo +5 (sin acumular)
  | 'hammer-vs-armor' // Martillo: +5 contra piezas con armadura
  | 'flamer-extra-heat' // Lanzallamas: Incinerar añade 5 calor extra al rival
  | 'interceptor-cool' // Interceptor: al cancelar una amenaza, enfría 10 (1/ronda)
  | 'legs-free-retreat' // Zancudas: primer Replegarse del duelo cuesta 0
  | 'spider-ignore-immobilize' // Arácnidas: ignora la primera inmovilización del duelo
  | 'tracks-armor-charge'; // Orugas: armadura propia 2, Embestir +5 calor

/** Familia de ranura (los brazos 'arm' se montan en cualquier lado). */
export type SlotKind = 'head' | 'torso' | 'arm' | 'legs';

/** Modelo de pieza del catálogo (§4.4). Inmutable. */
export interface PieceModel {
  /** Id de catálogo estable. */
  id: string;
  /** Familia de ranura; 'arm' puede ir en leftArm o rightArm. */
  kind: SlotKind;
  /** Slot por defecto (los brazos pueden montarse en cualquier lado). */
  slot: Slot;
  /** Nombre legible (español). */
  name: string;
  /** Integridad máxima. */
  maxHp: number;
  /** Armadura base (0 salvo pasivas de armadura). */
  armor: number;
  /** Pasiva (o null si no tiene). */
  passive: PassiveId | null;
  /** Exactamente 3 cartas (ids del diccionario), copias incluidas. */
  cards: [string, string, string];
}

/** Instancia de carta en una zona (identidad única + fuente para roturas). */
export interface CardInstance {
  /** Id único de instancia (para seleccionar/mover entre zonas). */
  uid: string;
  /** Id de la carta en el diccionario. */
  cardId: string;
  /** Slot de la pieza fuente ('core' para Pulso/Enfriar de respaldo). */
  source: Slot | 'core';
  /** Id del modelo de pieza fuente (para roturas por instancia). */
  sourceModelId: string | 'core';
}

/** Estado en vivo de una pieza dentro del duelo. */
export interface DuelPiece {
  slot: Slot;
  modelId: string;
  name: string;
  hp: number;
  maxHp: number;
  armor: number;
  passive: PassiveId | null;
  broken: boolean;
  /** Marca activa (ignora cobertura una vez). `markTtl` en rondas. */
  marked: boolean;
  markTtl: number;
  /** Escudo plano de esta ronda (Guardia/Replegarse). */
  shield: number;
  /** Turnos (rondas) restantes de desactivación por Pulso EM (0 = activa). */
  disabledTtl: number;
}

/** Estado completo de un combatiente. */
export interface Fighter {
  side: Side;
  botId: string;
  nucleoId: string;
  name: string;
  /** HP/estado por pieza (las 5). */
  pieces: Record<Slot, DuelPiece>;
  /** Calor acumulado (0–100+). */
  heat: number;
  /** Energía disponible (0–3 + reservas). */
  energy: number;
  /** Energía reservada para la próxima ronda (pasiva Reactor, 0–1). */
  storedEnergy: number;
  /** Zonas de cartas. */
  deck: CardInstance[];
  hand: CardInstance[];
  discard: CardInstance[];
  exile?: CardInstance[];
  fuse?: boolean;
  /** Cartas conservadas para la próxima mano (≤2). */
  reserved: CardInstance[];
  prepared?: CardInstance[];
  // --- Banderas de duelo / ronda ---
  thermalUsed?: boolean;
  overclockUsed: boolean;
  /** true si el lado cruzó 100 de calor esta ronda (apagado: corta acciones/reacciones). */
  overheatedThisRound: boolean;
  sobrecargaUsedThisRound: boolean;
  interceptorCooledThisRound: boolean;
  freeRetreatUsed: boolean; // Zancudas
  immobilizeIgnoredUsed: boolean; // Arácnidas
  immobilized: boolean; // Sujetar (esta ronda)
  mobilityUsedThisRound: boolean; // para Emboscar y pasivas de movilidad
  attacksThisRound: number; // para pasivas "primer/segundo ataque"
  armAttacks: Record<'leftArm' | 'rightArm', number>; // Blaster: 2º del brazo
  bladeBonusReady: boolean; // Hoja: próximo Corte +5
  defeated: boolean; // cabeza destruida
}

/** Un paso de la intención del rival (amenaza anunciada). */
export interface IntentionStep {
  cardId: string;
  source: Slot | 'core';
  target?: Slot;
  /** Daño previsto que publica la IA (informativo). */
  predictedDamage?: number;
  /** true si este paso ya se resolvió (o se canceló). */
  resolved: boolean;
  /** true si fue cancelado (fuente rota/desactivada o reacción). */
  canceled?: boolean;
}

/** Intención comprometida por un lado (secuencia legal visible). */
export interface Intention {
  side: Side;
  steps: IntentionStep[];
}

/**
 * Fase del duelo (máquina de estados por ronda):
 *   upkeep        → auto (expira, enfría, recarga, roba)
 *   enemyIntent   → auto (la IA compromete su intención)
 *   playerAction  → interactivo (el jugador juega cartas / pasa)
 *   reactionWindow→ interactivo (antes de cada amenaza compatible: reaccionar/pasar)
 *   endRound      → interactivo (conservar ≤2 cartas) → vuelve a upkeep
 *   finished      → duelo terminado
 */
export type DuelPhase =
  'upkeep' | 'enemyIntent' | 'playerAction' | 'reactionWindow' | 'endRound' | 'finished';

/** Tipos de evento del log (suficientes para verificar y animar). */
export type DuelEventType =
  | 'signal'
  | 'guard'
  | 'tactic'
  | 'passive'
  | 'round_start'
  | 'upkeep'
  | 'intent_committed'
  | 'card_played'
  | 'hit'
  | 'coverage'
  | 'shield_absorb'
  | 'reaction'
  | 'cancel'
  | 'mark'
  | 'immobilize'
  | 'disable'
  | 'heat'
  | 'overheat_shutdown'
  | 'overclock'
  | 'piece_broken'
  | 'draw'
  | 'shuffle'
  | 'recover'
  | 'keep'
  | 'round_end'
  | 'defeat'
  | 'attrition';

/** Evento atómico del log (determinista dado bots+seed+órdenes). */
export interface DuelEvent {
  round: number;
  type: DuelEventType;
  recoveredUid?: string;
  side: Side;
  cardId?: string;
  source?: Slot | 'core';
  target?: Slot;
  /** Daño efectivamente aplicado a la integridad del objetivo. */
  damage?: number;
  /** Daño redirigido al torso por cobertura. */
  redirected?: number;
  /** Texto legible ya resuelto (español) para el registro causal. */
  text?: string;
}

/** Entradas interactivas al motor. */
export interface PlayCardInput {
  kind: 'play';
  side: Side;
  /** uid de la carta en mano (o 'core:pulso'/'core:enfriar'). */
  uid: string;
  target?: Slot;
}
export interface ReactInput {
  kind: 'react';
  side: Side;
  uid: string;
}
export interface PassInput {
  kind: 'pass';
  side: Side;
}
export interface OverclockInput {
  kind: 'overclock';
  side: Side;
  /** Carta de coste ≤2 a ejecutar gratis. */
  uid: string;
  target?: Slot;
}
export interface KeepInput {
  kind: 'keep';
  side: Side;
  /** uids a conservar para la próxima mano (≤2). */
  uids: string[];
}
export type DuelInput =
  | { kind: 'prepare'; side:'a'; uid:string }
  | { kind: 'finishTurn'; side:'a'; uids:string[] }
  | { kind: 'reserve'; side:'a'; uid:string }
  | { kind: 'signal'; side: 'a'; uid: string }
  | PlayCardInput
  | ReactInput
  | PassInput
  | OverclockInput
  | KeepInput;

/** Patrón de comportamiento de un rival (contrajuego anunciado, §7). */
export interface AiPattern {
  route?: import('./routes').Route;
  id: string;
  /** A qué apunta: romper un brazo, presionar la cabeza, o mixto. */
  focus: 'arm' | 'head' | 'mixed';
  /** Orden de preferencia de cartas (ids); lo no listado va después, por coste desc. */
  prefer: string[];
}

/** Configuración de un duelo. */
export interface DuelConfig {
  /** Newly equipped reward, promised in the first hand if present. */
  featuredCard?: string;
  sideA: FighterSetup;
  sideB: FighterSetup;
  /** Seed maestra; gobierna barajado. */
  seed: number;
  /** Patrón de IA del lado B (por defecto, agresivo a la cabeza). */
  pattern?: AiPattern;
}

/** Datos para montar un combatiente (pieza-modelo por slot + identidad). */
export interface FighterSetup {
  medal?: NonNullable<import('../shared').Nucleo['medal']>;
  programs?: string[];
  hardwareOmit?: Partial<Record<Slot,number>>;
  botId: string;
  nucleoId: string;
  name: string;
  /** Modelo de pieza equipado por slot. */
  models: Record<Slot, PieceModel>;
  /** HP actual por slot (para reflejar daño previo; por defecto maxHp). */
  hp?: Partial<Record<Slot, number>>;
}

/** Estado completo del duelo (serializable, determinista). */
export interface DuelState {
  calibration?: import('../app/calibration').Calibration;
  rewardPrograms?: string[];
  /** Lock first-win loot rules when a new match starts; legacy pending loot stays unchanged. */
  rewardDiscovery?: boolean;
  guardRound?: number;
  signal?: { focus: import('../shared').AttackType; level: number; uid?: string; used?: string; favorite?: string };
  seed: number;
  /** Estado RNG resumible (mulberry32 state). El único consumidor: barajar. */
  rngState: number;
  round: number;
  phase: DuelPhase;
  a: Fighter;
  b: Fighter;
  /** Patrón de IA del lado B (congelado al crear el duelo). */
  aiPattern: AiPattern;
  /** Intención comprometida por la IA para esta ronda (o null). */
  intention: Intention | null;
  /** Índice del paso de intención en resolución (reactionWindow). */
  resolvingStep: number;
  /** Ganador cuando phase='finished' (o null por tope/empate). */
  winner: Side | null;
  /** true si terminó en empate (doble KO). */
  draw: boolean;
  log: DuelEvent[];
}
