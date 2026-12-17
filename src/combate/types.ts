// Tipos propios del motor de combate. Reutilizan los tipos core de shared/types.
// Nada aquí toca render ni UI: es estado puro, serializable y determinista.

import type { AttackType, Bot, Nucleo, Slot } from '../shared';

/** Las dos esquinas de una batalla. */
export type Side = 'a' | 'b';

/** Las tres partes accionables (las piernas no atacan). */
export type ActionableSlot = 'head' | 'leftArm' | 'rightArm';

/** Fases del medidor de cada parte accionable. */
export type MeterPhase = 'idle' | 'charge' | 'cooldown';

/**
 * Stats efectivos de una parte accionable, ya derivados del Bot + Nucleo
 * (afinidades + penalización de energía). Función pura: ver stats.ts.
 */
export interface EffectiveAction {
  type: AttackType;
  /** Poder ya penalizado por energía. */
  power: number;
  /** Precisión base de la pieza (0–100). */
  success: number;
  /** Duración de carga en ms, ya modificada por piernas y energía. */
  charge: number;
  /** Duración de enfriamiento en ms, ya modificada por piernas y energía. */
  cooldown: number;
}

/** Stats efectivos completos de un bombardero, listos para simular. */
export interface EffectiveStats {
  /** Evasión derivada de las piernas (0–100). 0 si no hay piernas. */
  evasion: number;
  /** Afinidades del núcleo (copia), entran en hitChance y damage. */
  affinities: Record<AttackType | 'defense', number>;
  /** Acción efectiva por cada slot accionable con pieza viva y acción. */
  actions: Record<ActionableSlot, EffectiveAction | undefined>;
  /** true si la energía del núcleo cae por debajo del umbral de penalización. */
  lowEnergy: boolean;
}

/** Estado en vivo de una pieza dentro de la batalla. */
export interface PieceState {
  slot: Slot;
  hp: number;
  maxHp: number;
  /** Una pieza con hp <= 0 está rota y no puede accionar. */
  broken: boolean;
}

/** Estado del medidor de una parte accionable. */
export interface MeterState {
  slot: ActionableSlot;
  phase: MeterPhase;
  /** Tiempo acumulado en ms dentro de la fase actual. */
  elapsedMs: number;
  /** Objetivo (pieza enemiga) fijado al empezar la carga. */
  target?: Slot;
}

/** Estado completo de un combatiente. */
export interface FighterState {
  side: Side;
  botId: string;
  nucleoId: string;
  name: string;
  temperament: Nucleo['temperament'];
  bond: number;
  /** Stats efectivos congelados al inicio de la batalla. */
  stats: EffectiveStats;
  /** HP por pieza (las 4). */
  pieces: Record<Slot, PieceState>;
  /** Medidores de las partes accionables. */
  meters: Record<ActionableSlot, MeterState>;
  /** Medidor meta de overclock (0–100). Al 100 se puede liberar. */
  overclock: number;
  /** true cuando la cabeza está destruida (función cesa). */
  defeated: boolean;
}

/** Un input del jugador (o guion): accionar una parte propia contra una pieza enemiga. */
export interface AttackInput {
  kind: 'attack';
  side: Side;
  /** Parte propia a accionar. */
  part: ActionableSlot;
  /** Tipo de ataque; por defecto el de la pieza. */
  type?: AttackType;
  /** Pieza enemiga a apuntar. */
  target: Slot;
}

/** Liberación de la overclock: ataque fuerte multi-pieza. */
export interface OverclockInput {
  kind: 'overclock';
  side: Side;
}

export type CombatInput = AttackInput | OverclockInput;

/**
 * Un input de guion (headless): el mismo CombatInput pero fechado al tick
 * en el que debe inyectarse. Permite replays deterministas.
 */
export interface ScriptedInput {
  /** Tick en el que se encola el input (0-based). */
  tick: number;
  input: CombatInput;
}

/** Tipos de evento del log de batalla. */
export type BattleEventType =
  | 'charge_start'
  | 'release'
  | 'hit'
  | 'miss'
  | 'piece_broken'
  | 'overclock_ready'
  | 'overclock_release'
  | 'defeat';

/**
 * Evento atómico del log, suficiente para verificar y hacer replay.
 * Todos los campos numéricos son deterministas dado (bots, seed, inputs).
 */
export interface BattleEvent {
  tick: number;
  type: BattleEventType;
  /** Lado que origina el evento (quien ataca / libera / etc.). */
  side: Side;
  /** Parte propia implicada (si aplica). */
  part?: ActionableSlot;
  /** Pieza objetivo (si aplica). */
  target?: Slot;
  /** Tipo de ataque (si aplica). */
  attackType?: AttackType;
  /** Daño aplicado (si aplica). */
  damage?: number;
  /** true si el golpe fue crítico. */
  crit?: boolean;
}

/** Configuración de una batalla. */
export interface BattleConfig {
  botA: Bot;
  nucleoA: Nucleo;
  botB: Bot;
  nucleoB: Nucleo;
  /** Seed maestra del combate; gobierna RNG, tiradas e IA. */
  seed: number;
}

/** Resultado de una batalla headless completa: determinista y verificable. */
export interface BattleResult {
  /** Ganador, o null si se agotó el límite de ticks sin cabeza destruida. */
  winner: Side | null;
  /** Lado que perdió (cabeza destruida), o null por timeout. */
  loser: Side | null;
  /** true si la batalla terminó por tope de ticks en vez de por derrota. */
  timedOut: boolean;
  /** Ticks simulados hasta el final. */
  ticks: number;
  seed: number;
  /** HP final por pieza de cada lado. */
  finalHp: Record<Side, Record<Slot, number>>;
  /** Log completo de eventos por tick (orden determinista). */
  log: BattleEvent[];
}
