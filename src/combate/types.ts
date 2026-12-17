// Tipos del motor de combate POR TURNOS v2 (ver docs/COMBAT_V2.md).
// Estado puro, serializable y determinista: nada aquí toca render/UI/DOM/reloj.
//
// Modelo: combate 1v1 por RONDAS; en cada ronda ambos lados toman un TURNO; el
// orden lo decide la Velocidad (piernas). En tu turno gastas CYCLES activando
// HABILIDADES (una por pieza, data-driven). Estados simples (Guardia/escudo +
// sobrecalentado). Overclock = súper de control. HP por pieza; cabeza = derrota.

import type { AttackType, Bot, Nucleo, Slot } from '../shared';

/** Las dos esquinas de una batalla. */
export type Side = 'a' | 'b';

/** Las tres partes con habilidad OFENSIVA (las piernas/torso dan utilidad). */
export type ActionableSlot = 'head' | 'leftArm' | 'rightArm';

/**
 * Familias de efecto de una habilidad (TAGS data-driven). Son el gancho para que
 * mañana una habilidad sea una carta: el motor despacha por tag, no por slot.
 */
export type EffectTag =
  | 'attack' // inflige daño a una pieza objetivo (head/brazos)
  | 'guard' // torso: reduce el daño recibido el próximo turno (usa armor)
  | 'evade' // piernas: sube la evasión el próximo turno
  | 'refund'; // piernas: reembolsa Cycles este turno (mini-economía)

/**
 * HABILIDAD como OBJETO DE DATOS (`AbilityDef`). Es la pieza central del rediseño:
 * una habilidad por pieza, despachada por `effectTags`. Hook para cartas futuras.
 */
export interface AbilityDef {
  /** Id estable (p.ej. 'head-aim', 'torso-guard'). */
  id: string;
  /** Pieza dueña de la habilidad. */
  slot: Slot;
  /** Nombre legible para la UI. */
  name: string;
  /** Costo en Cycles (1–2 en v1). */
  cost: number;
  /** Enfriamiento en TURNOS antes de poder reusarla (0 = sin cooldown). */
  cooldown: number;
  /** Familias de efecto; el motor despacha por estos tags. */
  effectTags: EffectTag[];
  /** true si necesita elegir una pieza enemiga objetivo (solo 'attack'). */
  needsTarget: boolean;
  /** Tipo de ataque, solo para habilidades 'attack' (entra en hit/daño). */
  attackType?: AttackType;
}

/**
 * Stats efectivos de una parte accionable, derivados del Bot + Nucleo
 * (afinidades + penalización de energía). Función pura: ver stats.ts.
 * `charge`/`cooldown` (ms) se conservan como datos de diseño de la pieza
 * (los consumen crianza/stats/aceptación); el motor por turnos NO los usa para
 * temporizar: usa el `cooldown` en turnos de la AbilityDef.
 */
export interface EffectiveAction {
  type: AttackType;
  /** Poder ya penalizado por energía. */
  power: number;
  /** Precisión base de la pieza (0–100). */
  success: number;
  /** Duración de carga en ms (dato de diseño; penalizada por energía/piernas). */
  charge: number;
  /** Duración de enfriamiento en ms (dato de diseño; penalizada igual). */
  cooldown: number;
}

/** Stats efectivos completos de un bombardero, listos para simular. */
export interface EffectiveStats {
  /** Evasión derivada de las piernas (0–100). 0 si no hay piernas. */
  evasion: number;
  /** Velocidad/iniciativa derivada de las piernas (mayor ⇒ actúa primero). */
  speed: number;
  /** Afinidades del núcleo (copia), entran en hitChance y damage. */
  affinities: Record<AttackType | 'defense', number>;
  /** Acción efectiva por cada slot accionable con pieza viva y acción. */
  actions: Record<ActionableSlot, EffectiveAction | undefined>;
  /** Armadura del torso (reduce daño recibido; potencia la Guardia). */
  armor: number;
  /** true si la energía del núcleo cae por debajo del umbral de penalización. */
  lowEnergy: boolean;
}

/** Estado en vivo de una pieza dentro de la batalla. */
export interface PieceState {
  slot: Slot;
  hp: number;
  maxHp: number;
  /** Una pieza con hp <= 0 está rota y su habilidad se inhabilita. */
  broken: boolean;
}

/** Estados simples por lado (semilla del sistema de estados data-driven). */
export interface StatusState {
  /** Turnos restantes de Guardia (mitiga daño). 0 = inactiva. */
  guardTurns: number;
  /** Puntos de escudo plano que absorben daño antes del HP. */
  shield: number;
  /** Bono temporal de evasión (de 'evade'), activo el próximo turno. */
  evadeBonus: number;
  /** Turnos restantes de 'sobrecalentado' (no puede actuar: stun). */
  stunnedTurns: number;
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
  /** HP por pieza (las 5). */
  pieces: Record<Slot, PieceState>;
  /** Habilidades data-driven, una por pieza (congeladas al inicio). */
  abilities: Record<Slot, AbilityDef | undefined>;
  /** Turnos restantes de cooldown por habilidad (keyed por slot). 0 = lista. */
  cooldowns: Record<Slot, number>;
  /** Estados simples activos. */
  status: StatusState;
  /** Medidor meta de overclock (0–100). Al 100 se puede liberar. */
  overclock: number;
  /** true cuando la cabeza está destruida (función cesa). */
  defeated: boolean;
}

/** Usar una habilidad de una pieza propia (gasta Cycles). */
export interface UseAbilityInput {
  kind: 'ability';
  side: Side;
  /** Pieza propia cuya habilidad se activa. */
  slot: Slot;
  /** Pieza enemiga a apuntar (solo habilidades 'attack'). */
  target?: Slot;
}

/** Liberar la Overclock (efecto de control/utilidad). */
export interface OverclockInput {
  kind: 'overclock';
  side: Side;
}

/** Terminar el turno activo (cede la iniciativa, aunque queden Cycles). */
export interface EndTurnInput {
  kind: 'endTurn';
  side: Side;
}

export type CombatInput = UseAbilityInput | OverclockInput | EndTurnInput;

/**
 * Input de guion (headless): un CombatInput fechado al TURNO en que debe
 * inyectarse. `tick` = índice de turno global (0-based). Permite replays
 * deterministas: acciones de turno como input-script.
 */
export interface ScriptedInput {
  /** Índice de turno global (0-based) en el que se encola el input. */
  tick: number;
  input: CombatInput;
}

/** Tipos de evento del log de batalla. */
export type BattleEventType =
  | 'round_start'
  | 'turn_start'
  | 'ability'
  | 'hit'
  | 'miss'
  | 'guard'
  | 'evade'
  | 'refund'
  | 'piece_broken'
  | 'overclock_ready'
  | 'overclock_release'
  | 'stun'
  | 'turn_end'
  | 'defeat';

/**
 * Evento atómico del log, suficiente para verificar y hacer replay.
 * Todos los campos numéricos son deterministas dado (bots, seed, inputs).
 */
export interface BattleEvent {
  /** Índice de turno global (0-based) en que ocurre el evento. */
  tick: number;
  /** Ronda (1-based) a la que pertenece el evento. */
  round?: number;
  type: BattleEventType;
  /** Lado que origina el evento (quien actúa / libera / etc.). */
  side: Side;
  /** Pieza/habilidad propia implicada (si aplica). */
  part?: Slot;
  /** Pieza objetivo (si aplica). */
  target?: Slot;
  /** Tipo de ataque (si aplica). */
  attackType?: AttackType;
  /** Daño aplicado (si aplica). */
  damage?: number;
  /** true si el golpe fue crítico. */
  crit?: boolean;
  /** Cycles restantes tras la acción (si aplica). */
  cycles?: number;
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
  /** Ganador, o null si se agotó el límite de turnos sin cabeza destruida. */
  winner: Side | null;
  /** Lado que perdió (cabeza destruida), o null por timeout. */
  loser: Side | null;
  /** true si la batalla terminó por tope de turnos en vez de por derrota. */
  timedOut: boolean;
  /** Turnos globales ejecutados hasta el final (alias histórico: "ticks"). */
  ticks: number;
  /** Rondas completadas. */
  rounds: number;
  seed: number;
  /** HP final por pieza de cada lado. */
  finalHp: Record<Side, Record<Slot, number>>;
  /** Log completo de eventos por turno (orden determinista). */
  log: BattleEvent[];
}
