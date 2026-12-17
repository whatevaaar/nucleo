// opponents.ts — helpers PUROS para la pantalla de Combate (S3-3).
//
// Aquí vive la lógica determinista y testeable que la pantalla/controlador de
// combate consumen, pero que NO toca React ni el canvas:
//   - generación determinista del bot enemigo (createNucleo + createPart + buildBot),
//   - mapeo de un toque del jugador (parte + pieza objetivo) a un AttackInput del motor,
//   - ensamblado de un BattleResult a partir de un BattleState ya terminado.
//
// Determinismo: misma seed ⇒ mismo oponente (clave para rejugar/verificar). Todo
// entra por parámetro; no se lee el reloj ni Math.random aquí.
// Comentarios en español; identificadores en inglés.

import type { Bot, Nucleo, Part, Slot } from '../shared';
import { createNucleo } from '../nucleo';
import { buildBot, createPart } from '../taller';
import type {
  BattleResult,
  BattleState,
  Side,
  UseAbilityInput,
} from '../combate';
import { finalHpSnapshot, getState } from '../combate';

/** Los 5 slots en orden estable (parte del contrato determinista del armado). */
const REQUIRED_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Un oponente listo para combatir: su bot ensamblado + su núcleo (temperamento/IA). */
export interface Opponent {
  /** Núcleo del rival: da temperamento, afinidades y bond a la IA. */
  nucleo: Nucleo;
  /** Bot ensamblado del rival (consumible TAL CUAL por createBattle). */
  bot: Bot;
}

/** Entrada del catálogo de rivales de ejemplo (nombre legible + seed base). */
export interface OpponentPreset {
  id: string;
  /** Nombre legible para la UI. */
  label: string;
  /** Seed base determinista del rival. */
  seed: number;
}

/**
 * Catálogo pequeño de rivales de ejemplo (deterministas). Las seeds son fijas a
 * propósito: el mismo preset produce SIEMPRE el mismo rival (rejugable).
 * Variamos las seeds para cubrir distintos temperamentos/arquetipos.
 */
export const OPPONENT_PRESETS: readonly OpponentPreset[] = [
  { id: 'rookie', label: 'Chatarra Novata', seed: 0x00c0ffee },
  { id: 'striker', label: 'Puño de Hierro', seed: 0x1a2b3c4d },
  { id: 'phantom', label: 'Fantasma Gris', seed: 0x9e3779b1 },
] as const;

/**
 * Deriva una seed de pieza distinta por slot a partir de la seed base del rival.
 * Estable y determinista: mismo (seed, slot) ⇒ misma pieza. Mezcla con un salt por
 * slot para que los 4 slots no colapsen en el mismo arquetipo.
 */
function partSeedFor(seed: number, slotIndex: number): number {
  // Mezcla multiplicativa + xor; suficiente para decorrelacionar por slot.
  return (((seed >>> 0) * 0x01000193) ^ (slotIndex * 0x9e3779b1)) >>> 0;
}

/**
 * Genera un oponente determinista a partir de una seed.
 *
 * - `createNucleo(seed)` deriva temperamento/afinidades del rival (su "medal").
 * - cada pieza se crea con `createPart(partSeed, slot)`, con una seed por slot
 *   derivada de la seed base, para armar un bot completo y válido.
 * - `buildBot` valida y ensambla; el Bot resultante lo consume createBattle.
 *
 * Misma seed ⇒ Opponent idéntico (bot + núcleo), base de rivales rejugables.
 */
export function makeOpponent(seed: number, name?: string): Opponent {
  const nucleo = createNucleo(seed >>> 0, name);
  const parts = {} as Record<Slot, Part>;
  REQUIRED_SLOTS.forEach((slot, i) => {
    parts[slot] = createPart(partSeedFor(seed, i + 1), slot);
  });
  const bot = buildBot(nucleo, parts, name ? `${name}` : undefined);
  return { nucleo, bot };
}

/** Genera el oponente de un preset del catálogo. */
export function makeOpponentFromPreset(preset: OpponentPreset): Opponent {
  return makeOpponent(preset.seed, preset.label);
}

/**
 * Mapea un toque del jugador (habilidad de una pieza propia + pieza objetivo del
 * enemigo) al UseAbilityInput que consume el motor por turnos. El `side` del
 * jugador es 'a' por defecto (el enemigo, 'b', es IA en createBattle). El tipo de
 * ataque lo resuelve la AbilityDef de la pieza; aquí solo va la intención.
 */
export function attackInputFor(
  slot: Slot,
  target: Slot,
  side: Side = 'a',
): UseAbilityInput {
  return { kind: 'ability', side, slot, target };
}

/**
 * Ensambla un BattleResult a partir de un BattleState (modo stateful) ya
 * terminado (o detenido). Todo sale del propio estado:
 *   - winner/loser del resultado del motor,
 *   - timedOut: true si la batalla NO terminó por derrota (p.ej. rendición/tope),
 *   - ticks/seed/log del estado,
 *   - finalHp vía finalHpSnapshot.
 *
 * Pura respecto a IO: no toca el reloj ni el DOM. No muta el estado (solo lee).
 */
export function buildBattleResult(battle: BattleState): BattleResult {
  const state = getState(battle);
  return {
    winner: state.winner,
    loser: state.loser,
    // Si el motor no declaró fin (over=false), lo tratamos como timeout/abandono.
    timedOut: !state.over,
    ticks: state.tick,
    rounds: state.round,
    seed: state.seed,
    finalHp: finalHpSnapshot(battle),
    log: state.log,
  };
}
