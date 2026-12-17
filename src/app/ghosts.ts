// ghosts.ts — SISTEMA DE FANTASMAS (Sprint 4, S4-1), helpers PUROS.
//
// Un "fantasma" es el snapshot serializable de un rival: su Bot ensamblado + su
// Nucleo (energy/affinities/bond/temperament) + la seed de combate. Con eso el
// motor deriva los stats efectivos y la batalla corre DETERMINISTA desde el seed,
// por lo que es replayable y verificable (criterio de aceptación del BUILD_SPEC:
// "un fantasma guardado se re-pelea idéntico desde su seed").
//
// Reutiliza TODO lo determinista de abajo sin tocarlo:
//   - createNucleo + createPart + buildBot (nucleo/taller) para fabricar fantasmas,
//   - simulateBattle (combate, headless) para replay/verificación,
//   - makeOpponent (opponents.ts, S3-3) como molde del rival sembrado.
//
// Determinismo: nada aquí lee el reloj ni Math.random. Bot y Nucleo ya son data
// plana (JSON-friendly), así que el snapshot serializa/deserializa sin pérdida.
// Comentarios en español; identificadores en inglés.

import type { Bot, Nucleo, Slot } from '../shared';
import type { BattleResult, ScriptedInput, Side } from '../combate';
import { simulateBattle } from '../combate';
import { makeOpponent, type Opponent } from './opponents';

/** Los 5 slots en orden estable (para validar la forma del snapshot). */
const REQUIRED_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** El lado del jugador en un replay (inputs manuales/guion). */
const PLAYER_SIDE: Side = 'a';
/** El lado del fantasma: siempre IA (replay determinista). */
const GHOST_SIDE: Side = 'b';

/**
 * Snapshot serializable de un fantasma. JSON-friendly a propósito: `bot` y
 * `nucleo` son data plana del dominio (ver shared/types), así que
 * `JSON.parse(JSON.stringify(ghost))` reconstruye un GhostSnapshot equivalente.
 *
 * Captura TODO lo que el motor necesita para derivar stats efectivos:
 *   - `bot`:    las 4 piezas (hp/maxHp/action/mobility/skin),
 *   - `nucleo`: temperament/affinities/bond/energy (penalización + IA),
 *   - `seed`:   gobierna el RNG del combate (tiradas, crits e IA) ⇒ replay.
 */
export interface GhostSnapshot {
  /** Id estable del fantasma (clave de catálogo/catálogo-persistencia futura). */
  id: string;
  /** Nombre legible para la UI. */
  label: string;
  /** Bot ensamblado del fantasma (consumible TAL CUAL por simulateBattle). */
  bot: Bot;
  /** Núcleo del fantasma: temperamento/afinidades/bond/energy para la IA + stats. */
  nucleo: Nucleo;
  /** Seed de combate: gobierna RNG e IA ⇒ misma seed+inputs ⇒ misma batalla. */
  seed: number;
}

/** Entrada del catálogo de fantasmas de ejemplo (id + nombre + seed base). */
interface GhostSpec {
  id: string;
  label: string;
  /** Seed base determinista: fabrica el rival Y gobierna el combate. */
  seed: number;
}

/**
 * Specs de los fantasmas de ejemplo. Seeds FIJAS a propósito: cada arranque
 * produce los mismos fantasmas (mismos datos), base de peleas rejugables.
 * Variamos las seeds para cubrir distintos temperamentos/arquetipos.
 */
const GHOST_SPECS: readonly GhostSpec[] = [
  { id: 'ghost-ember', label: 'Ascua Errante', seed: 0x5eed0001 },
  { id: 'ghost-tide', label: 'Marea Silente', seed: 0x5eed0002 },
  { id: 'ghost-rust', label: 'Óxido Antiguo', seed: 0x5eed0003 },
  { id: 'ghost-volt', label: 'Chispa Rota', seed: 0x5eed0004 },
] as const;

/**
 * Fabrica un fantasma determinista a partir de un id/label/seed.
 *
 * El rival se construye con `makeOpponent(seed)` (createNucleo + createPart +
 * buildBot), igual que los presets de S3-3; el fantasma es ese oponente
 * CONGELADO en un snapshot + la seed con la que se re-peleará.
 *
 * Misma seed ⇒ GhostSnapshot byte-idéntico (bot + nucleo + seed).
 */
export function makeGhost(id: string, label: string, seed: number): GhostSnapshot {
  const opponent: Opponent = makeOpponent(seed >>> 0, label);
  return {
    id,
    label,
    bot: opponent.bot,
    nucleo: opponent.nucleo,
    seed: seed >>> 0,
  };
}

/**
 * Catálogo de fantasmas de ejemplo sembrados localmente (v1: 4 fantasmas).
 * Deterministas: mismas seeds ⇒ mismos datos en cada arranque. Es una función
 * (no una constante congelada) para no compartir referencias mutables entre
 * llamadas; cada llamada reconstruye snapshots frescos pero equivalentes.
 */
export function sampleGhosts(): GhostSnapshot[] {
  return GHOST_SPECS.map((spec) => makeGhost(spec.id, spec.label, spec.seed));
}

/**
 * Catálogo de fantasmas de ejemplo (instancia lista para la UI). Determinista:
 * se deriva de `sampleGhosts()`, mismas seeds ⇒ mismos datos.
 */
export const SAMPLE_GHOSTS: readonly GhostSnapshot[] = sampleGhosts();

/**
 * Genera un fantasma a partir de un Bot + Nucleo YA existentes (p.ej. el bot del
 * jugador). Deja sembrado el camino de "tu bot como fantasma de otro": el
 * snapshot copia el bot/núcleo tal cual y fija la seed con la que se replayará.
 *
 * Copia DEFENSIVA (deep clone JSON) para que el snapshot no comparta referencias
 * con el save vivo: un fantasma es inmutable respecto a su origen. Solo memoria/
 * sesión; NO toca persistence/ ni el tipo SaveState.
 */
export function toGhostSnapshot(
  bot: Bot,
  nucleo: Nucleo,
  seed: number,
  opts: { id?: string; label?: string } = {},
): GhostSnapshot {
  return {
    id: opts.id ?? `ghost-${bot.id}`,
    label: opts.label ?? bot.name,
    bot: cloneJson(bot),
    nucleo: cloneJson(nucleo),
    seed: seed >>> 0,
  };
}

/**
 * Valida la forma de un objeto arbitrario como GhostSnapshot (p.ej. tras un
 * `JSON.parse`). Útil para el camino de deserialización desde un backend futuro.
 * No normaliza: solo confirma que el snapshot es estructuralmente usable por el
 * motor (bot con los 4 slots, núcleo con afinidades, seed entera).
 */
export function isGhostSnapshot(value: unknown): value is GhostSnapshot {
  if (!value || typeof value !== 'object') return false;
  const g = value as Partial<GhostSnapshot>;
  if (typeof g.id !== 'string' || typeof g.label !== 'string') return false;
  if (typeof g.seed !== 'number' || !Number.isFinite(g.seed)) return false;
  if (!g.bot || typeof g.bot !== 'object') return false;
  if (!g.nucleo || typeof g.nucleo !== 'object') return false;
  // El bot debe traer las 4 piezas en su slot correcto (contrato del motor).
  for (const slot of REQUIRED_SLOTS) {
    const part = g.bot.parts?.[slot];
    if (!part || part.slot !== slot) return false;
  }
  // El núcleo debe traer las afinidades que consume el combate.
  const aff = g.nucleo.affinities;
  if (!aff || typeof aff.shoot !== 'number' || typeof aff.aim !== 'number') {
    return false;
  }
  return true;
}

/**
 * Reconstruye un GhostSnapshot desde un valor deserializado (JSON.parse),
 * validándolo. Lanza si la forma es inválida. Round-trip:
 *   fromGhostSnapshot(JSON.parse(JSON.stringify(ghost)))  ≡  ghost
 */
export function fromGhostSnapshot(value: unknown): GhostSnapshot {
  if (!isGhostSnapshot(value)) {
    throw new Error('GhostSnapshot inválido: forma incompatible con el motor');
  }
  return value;
}

/**
 * Convierte un GhostSnapshot en el Opponent que consume el flujo de combate
 * (useBattleController / CombatScreen esperan `{ bot, nucleo }`). El fantasma
 * entra como el lado enemigo/IA; su seed se usa aparte como seed del combate.
 */
export function ghostAsOpponent(ghost: GhostSnapshot): Opponent {
  return { bot: ghost.bot, nucleo: ghost.nucleo };
}

/**
 * Re-pelea un fantasma de forma DETERMINISTA y headless.
 *
 * - `playerBot` entra como lado 'a'; el fantasma como lado 'b' (IA).
 * - usa `ghost.seed` como seed del combate: gobierna RNG, tiradas e IA.
 * - `inputScript` son los inputs fechados del jugador (vacío ⇒ deja que la IA
 *   del fantasma pelee sola contra un jugador pasivo; sigue siendo determinista).
 *
 * Reutiliza `simulateBattle` SIN tocar el motor: mismo (bots, seed, inputs) ⇒
 * mismo BattleResult (finalHp + log). Esto sustenta el replay verificable.
 */
export function replayGhostBattle(
  playerBot: Bot,
  playerNucleo: Nucleo,
  ghost: GhostSnapshot,
  inputScript: ScriptedInput[] = [],
): BattleResult {
  return simulateBattle(
    {
      botA: playerBot,
      nucleoA: playerNucleo,
      botB: ghost.bot,
      nucleoB: ghost.nucleo,
      seed: ghost.seed >>> 0,
    },
    {
      inputScript,
      // Solo el fantasma es IA; el jugador actúa por guion (o queda pasivo).
      aiSides: { [PLAYER_SIDE]: false, [GHOST_SIDE]: true },
    },
  );
}

/**
 * Compara dos BattleResult por su contenido VERIFICABLE: desenlace, duración,
 * seed, HP final por pieza y log de eventos. No usa referencias: compara datos.
 * Dos replays deterministas del mismo fantasma+inputs+seed deben ser iguales aquí.
 */
export function battleResultsEqual(a: BattleResult, b: BattleResult): boolean {
  return JSON.stringify(canonicalResult(a)) === JSON.stringify(canonicalResult(b));
}

/**
 * Corre el replay DOS veces y confirma que el resultado es idéntico (finalHp +
 * log + desenlace). Es la prueba viva del criterio de aceptación: "un fantasma
 * se re-pelea idéntico desde su seed". Devuelve el resultado (ya verificado) y
 * el flag de identidad, para que el caller/test afirme sobre ambos.
 */
export function verifyGhostReplay(
  playerBot: Bot,
  playerNucleo: Nucleo,
  ghost: GhostSnapshot,
  inputScript: ScriptedInput[] = [],
): { result: BattleResult; identical: boolean } {
  const first = replayGhostBattle(playerBot, playerNucleo, ghost, inputScript);
  const second = replayGhostBattle(playerBot, playerNucleo, ghost, inputScript);
  return { result: first, identical: battleResultsEqual(first, second) };
}

// --- Internos --------------------------------------------------------------

/** Deep clone JSON-only (los snapshots son data plana; sin funciones/Dates). */
function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Proyección canónica de un BattleResult para comparar por valor de forma
 * estable (orden de claves fijo). Incluye todo lo determinista del resultado.
 */
function canonicalResult(r: BattleResult) {
  return {
    winner: r.winner,
    loser: r.loser,
    timedOut: r.timedOut,
    ticks: r.ticks,
    seed: r.seed,
    finalHp: r.finalHp,
    log: r.log,
  };
}
