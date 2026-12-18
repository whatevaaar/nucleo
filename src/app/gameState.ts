// gameState.ts — núcleo PURO del store de la app (sin React, sin IO).
//
// Mantiene el SaveState como fuente única de verdad y expone:
//   - el reducer puro (transiciones testeables),
//   - la lógica de bootstrap de partida nueva,
//   - la lógica de carga con decaimiento de energía + avance de hatching.
//
// Nada aquí toca el DOM, IndexedDB ni Date.now(): el instante `now` y la `seed`
// entran como parámetros. La capa React (GameStore.tsx) inyecta el reloj real.
// Comentarios en español; identificadores en inglés.

import type {
  AttackType,
  Bot,
  Nucleo,
  Part,
  SaveState,
  Slot,
} from '../shared';
import type { BattleResult } from '../combate';
import {
  advanceHatching,
  createNucleo,
  HATCH_DURATION_MS,
  sanitizeName,
  skipHatch,
  withName,
  withStage,
} from '../nucleo';
import {
  addPart,
  buildBot,
  createPart,
  seedStarterInventory,
  type Inventory,
} from '../taller';
import { applyEnergyDecay, feed, play, repairBot, train } from '../crianza';
import {
  DUEL_SLOTS,
  PIECE_BY_ID,
  STARTER_PLAYER,
  type Loadout,
} from '../duelo';
import type { ScreenId } from './screens';

/**
 * Versión de esquema que escribe esta capa de app.
 *
 * v2: el modelo de bot pasó de 4 a 5 slots (se añadió `torso`) + `tinpet`.
 * v3: combate por CARTAS (`duelo/`): el save guarda `loadout` (armado de duelo por
 * id de modelo) + `ownedModels` (piezas desbloqueadas). Additivo, pero subimos la
 * versión por la regla del proyecto (todo cambio de SaveState sube schemaVersion).
 */
export const APP_SCHEMA_VERSION = 3;

/**
 * Armado de duelo inicial por slot (ids de modelo del catálogo `duelo/`).
 * Deriva de STARTER_PLAYER para no duplicar la decisión de diseño.
 */
export const DEFAULT_LOADOUT: Record<Slot, string> = Object.fromEntries(
  DUEL_SLOTS.map((slot) => [slot, STARTER_PLAYER[slot].id]),
) as Record<Slot, string>;

/**
 * Pool inicial de modelos poseídos: variedad suficiente para experimentar (≥1 por
 * slot, con alternativas de brazo/cabeza/piernas). El resto se desbloquea como
 * recompensa de victoria (§7).
 */
export const DEFAULT_OWNED_MODELS: readonly string[] = [
  'optica-scout',
  'visor-guerra',
  'torso-fortaleza',
  'blaster-mki',
  'hoja',
  'martillo-hidraulico',
  'piernas-zancudas',
  'piernas-orugas',
];

/**
 * Cuánto se adelanta `hatchAt` al crear una partida nueva para que la cuenta
 * regresiva de la incubadora sea observable (si fuese 0 el huevo nacería al
 * instante). Corto a propósito: es un prototipo.
 */
export const NEW_GAME_HATCH_DELAY_MS = 30_000;

/**
 * Estado completo del store. El SaveState es la fuente de verdad del juego;
 * `screen` y `pendingResult` son estado de navegación/UI efímero (no persiste).
 */
export interface GameState {
  /** null mientras aún no se ha cargado/booteado el save. */
  save: SaveState | null;
  /** Pantalla activa (routing en memoria). */
  screen: ScreenId;
  /** Resultado de batalla pendiente de mostrar en la pantalla Resultado. */
  pendingResult: BattleResult | null;
}

/** Estado inicial antes de cargar/bootear (la UI muestra "cargando"). */
export const INITIAL_STATE: GameState = {
  save: null,
  screen: 'incubadora',
  pendingResult: null,
};

/**
 * Acciones del reducer. Cada una produce un GameState nuevo (puro, inmutable).
 * `now` entra como dato en las acciones que dependen del reloj real.
 */
export type GameAction =
  | { type: 'hydrate'; save: SaveState } // carga/bootstrap ya resueltos
  | { type: 'navigate'; screen: ScreenId }
  | { type: 'skipHatch'; now: number }
  | { type: 'rename'; name: string; now: number } // nombre elegido (primer contacto)
  | { type: 'resetHatch'; now: number } // debug (dev-only): reinicia la eclosión
  | { type: 'advanceHatching'; now: number }
  | { type: 'buildBot'; parts: Record<Slot, Part>; now: number }
  | { type: 'feed'; now: number }
  | { type: 'train'; attack: AttackType; now: number }
  | { type: 'play'; now: number }
  | { type: 'repair'; now: number }
  | { type: 'applyBattleResult'; result: BattleResult; reward: Part; now: number }
  | { type: 'setPendingResult'; result: BattleResult | null }
  | { type: 'setLoadout'; loadout: Record<Slot, string>; now: number } // equipar duelo
  | { type: 'unlockModel'; modelId: string; now: number }; // recompensa: desbloquea pieza

/** El núcleo primario de la partida es el primero del save (v1 = un solo perfil). */
export function primaryNucleo(save: SaveState): Nucleo | undefined {
  return save.nucleos[0];
}

/** El bot armado actual es el primero del save (v1 = un solo bot activo). */
export function currentBot(save: SaveState): Bot | undefined {
  return save.bots[0];
}

/** Los 5 slots en orden estable (para comparar armados pieza por pieza). */
const BOT_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Familia de ranura que acepta cada slot (los brazos aceptan modelos 'arm'). */
function kindForSlot(slot: Slot): 'head' | 'torso' | 'arm' | 'legs' {
  if (slot === 'leftArm' || slot === 'rightArm') return 'arm';
  return slot;
}

/**
 * Resuelve el armado de duelo del jugador (Loadout de PieceModels) desde el save.
 * Un id ausente/incompatible cae al modelo STARTER de ese slot (armado siempre válido).
 */
export function playerLoadout(save: SaveState): Loadout {
  const ids = save.loadout;
  const out = {} as Loadout;
  for (const slot of DUEL_SLOTS) {
    const id = ids?.[slot];
    const model = id ? PIECE_BY_ID[id] : undefined;
    out[slot] = model && model.kind === kindForSlot(slot) ? model : STARTER_PLAYER[slot];
  }
  return out;
}

/** Ids de modelos poseídos (con default si el save es previo a v3). */
export function ownedModels(save: SaveState): string[] {
  return save.ownedModels ?? [...DEFAULT_OWNED_MODELS];
}

/**
 * ¿La selección del Taller (slot → id de pieza) es IGUAL al bot ya guardado?
 * Compara las 5 piezas por id contra las piezas del `bot`. Pura y determinista:
 * la UI la usa para deshabilitar "Ensamblar" cuando no hay cambios que guardar.
 *
 * Devuelve false si falta el bot o si falta elegir alguna pieza (no hay "igualdad"
 * posible si la selección está incompleta).
 */
export function isSameAsBuiltBot(
  bot: Bot | undefined,
  selected: Partial<Record<Slot, string>>,
): boolean {
  if (!bot) return false;
  return BOT_SLOTS.every((slot) => {
    const picked = selected[slot];
    return picked !== undefined && bot.parts[slot]?.id === picked;
  });
}

/**
 * Reemplaza el núcleo primario por `next` y marca el save (savedAt/lastSeenAt).
 * Helper interno para las transiciones de crianza/hatching.
 */
function withPrimaryNucleo(save: SaveState, next: Nucleo, now: number): SaveState {
  const nucleos = save.nucleos.length > 0
    ? [next, ...save.nucleos.slice(1)]
    : [next];
  return { ...save, nucleos, savedAt: now, lastSeenAt: now };
}

/**
 * Reemplaza (o inserta) el bot activo y marca el save.
 */
function withCurrentBot(save: SaveState, bot: Bot, now: number): SaveState {
  const bots = save.bots.length > 0 ? [bot, ...save.bots.slice(1)] : [bot];
  return { ...save, bots, savedAt: now, lastSeenAt: now };
}

/**
 * Reducer PURO del store. No hace IO: la persistencia se observa fuera (en el
 * provider) a partir del `save` resultante. Toda acción que cambie el juego
 * refresca `savedAt`/`lastSeenAt` para que el decaimiento futuro parta de ahora.
 */
export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'hydrate':
      return { ...state, save: action.save };

    case 'navigate':
      return { ...state, screen: action.screen };

    case 'setPendingResult':
      return { ...state, pendingResult: action.result };

    default:
      break;
  }

  // El resto de acciones requieren un save ya hidratado; si no, no-op seguro.
  if (!state.save) return state;
  const save = state.save;
  const nucleo = primaryNucleo(save);

  switch (action.type) {
    case 'rename': {
      if (!nucleo) return state;
      const name = sanitizeName(action.name);
      if (!name) return state; // nombre vacío: no-op (conserva el actual)
      return { ...state, save: withPrimaryNucleo(save, withName(nucleo, name), action.now) };
    }

    case 'skipHatch': {
      if (!nucleo) return state;
      // Saltar: además de forzar el stage, retrocede `hatchAt` para que
      // getStage(now) también calcule 'hatched'. Sin esto, el efecto de la
      // Incubadora que sincroniza stage↔reloj revertía el salto al instante.
      // Margen amplio (2× duración) para que incluso un reloj local algo atrasado
      // (el tick de 1s de la Incubadora) calcule 'hatched' y no revierta el salto.
      const hatched: Nucleo = {
        ...skipHatch(nucleo),
        hatchAt: action.now - HATCH_DURATION_MS * 2,
      };
      return { ...state, save: withPrimaryNucleo(save, hatched, action.now) };
    }

    case 'resetHatch': {
      // Debug (dev-only): devuelve el núcleo a 'egg' con el temporizador reiniciado
      // (hatchAt = now + HATCH_DURATION_MS) para volver a observar la eclosión.
      // Puro/determinista: el `now` entra como dato; reutiliza el mutador withStage.
      if (!nucleo) return state;
      const reset: Nucleo = {
        ...withStage(nucleo, 'egg'),
        hatchAt: action.now + HATCH_DURATION_MS,
      };
      return { ...state, save: withPrimaryNucleo(save, reset, action.now) };
    }

    case 'advanceHatching': {
      if (!nucleo) return state;
      const next = advanceHatching(nucleo, action.now);
      // advanceHatching devuelve el MISMO objeto si no hubo cambio de stage:
      // en ese caso evitamos reescribir el save (sin persistencia innecesaria).
      if (next === nucleo) return state;
      return { ...state, save: withPrimaryNucleo(save, next, action.now) };
    }

    case 'feed': {
      if (!nucleo) return state;
      return { ...state, save: withPrimaryNucleo(save, feed(nucleo), action.now) };
    }

    case 'train': {
      if (!nucleo) return state;
      return {
        ...state,
        save: withPrimaryNucleo(save, train(nucleo, action.attack), action.now),
      };
    }

    case 'play': {
      if (!nucleo) return state;
      return { ...state, save: withPrimaryNucleo(save, play(nucleo), action.now) };
    }

    case 'repair': {
      const bot = currentBot(save);
      if (!bot) return state;
      return { ...state, save: withCurrentBot(save, repairBot(bot), action.now) };
    }

    case 'buildBot': {
      if (!nucleo) return state;
      // buildBot valida y lanza BuildBotError; el caller lo captura.
      const bot = buildBot(nucleo, action.parts);
      return { ...state, save: withCurrentBot(save, bot, action.now) };
    }

    case 'setLoadout': {
      const next: SaveState = {
        ...save,
        loadout: { ...action.loadout },
        savedAt: action.now,
        lastSeenAt: action.now,
      };
      return { ...state, save: next };
    }

    case 'unlockModel': {
      const owned = ownedModels(save);
      if (owned.includes(action.modelId)) return state; // ya poseído: no-op
      const next: SaveState = {
        ...save,
        ownedModels: [...owned, action.modelId],
        savedAt: action.now,
        lastSeenAt: action.now,
      };
      return { ...state, save: next };
    }

    case 'applyBattleResult': {
      // Añade la recompensa al inventario y deja el result listo para Resultado.
      const inventory: Inventory = addPart(save.inventory, action.reward);
      const nextSave: SaveState = {
        ...save,
        inventory: [...inventory],
        savedAt: action.now,
        lastSeenAt: action.now,
      };
      return { ...state, save: nextSave, pendingResult: action.result };
    }

    default:
      return state;
  }
}

/**
 * Crea un SaveState de partida nueva de forma determinista a partir de una
 * `seed` y del instante `now`.
 *
 * - `createNucleo(seed)` nace en stage 'egg' con hatchAt=0; aquí adelantamos
 *   `hatchAt` a `now + NEW_GAME_HATCH_DELAY_MS` para que la cuenta regresiva de
 *   la incubadora sea observable, y sincronizamos el stage a ese instante.
 * - `seedStarterInventory(seed)` siembra >=1 pieza por slot (bot completo).
 * - `lastSeenAt = now` para que el decaimiento futuro parta de aquí.
 *
 * El seed puede derivarse de Date.now() en la capa app (permitido); esta función
 * no lee el reloj: todo entra por parámetro, así es testeable y determinista.
 */
export function bootstrapNewGame(seed: number, now: number): SaveState {
  const born = createNucleo(seed);
  const withTimer: Nucleo = { ...born, hatchAt: now + NEW_GAME_HATCH_DELAY_MS };
  const nucleo = advanceHatching(withTimer, now); // stage coherente con el timer
  const inventory = seedStarterInventory(seed);

  return {
    schemaVersion: APP_SCHEMA_VERSION,
    savedAt: now,
    lastSeenAt: now,
    nucleos: [nucleo],
    bots: [],
    inventory: [...inventory],
    ghostSeeds: [],
    loadout: { ...DEFAULT_LOADOUT },
    ownedModels: [...DEFAULT_OWNED_MODELS],
  };
}

/**
 * Normaliza un SaveState recién cargado al instante `now`:
 *   - aplica el decaimiento de energía desde `lastSeenAt` a cada núcleo,
 *   - avanza la máquina de hatching de cada núcleo,
 *   - actualiza `lastSeenAt` a `now` (consumimos el tiempo transcurrido).
 *
 * Puro: devuelve un SaveState nuevo. El `now` entra por parámetro (capa app).
 * Normaliza `schemaVersion` al actual (el caller ya garantizó compatibilidad).
 */
export function loadWithDecayAndHatching(save: SaveState, now: number): SaveState {
  const nucleos = save.nucleos.map((n) => {
    const decayed = applyEnergyDecay(n, save.lastSeenAt, now);
    return advanceHatching(decayed, now);
  });
  return {
    ...save,
    schemaVersion: APP_SCHEMA_VERSION,
    nucleos,
    lastSeenAt: now,
    savedAt: now,
  };
}

/**
 * Decide el SaveState inicial dado lo que haya en persistencia:
 *   - si NO hay save ⇒ bootstrap de partida nueva con `seed` en `now`.
 *   - si hay save pero su `schemaVersion` NO coincide con el actual ⇒ se DESCARTA
 *     y se bootea partida nueva. En este prototipo NO migramos saves viejos
 *     (p.ej. bots de 4→5 piezas de v1): no vale la pena. Esto implica que al subir
 *     `APP_SCHEMA_VERSION` se pierden los saves de versiones previas (aceptable en
 *     prototipo). Defensa #1 contra el crash de `torso` undefined en combate.
 *   - si hay save compatible ⇒ normalizar con decaimiento + hatching al `now`.
 * Pura: el provider le pasa el save cargado, el seed y el `now` reales. Separar
 * esta decisión la hace testeable sin montar React ni IndexedDB.
 */
export function resolveInitialSave(
  existing: SaveState | null,
  seed: number,
  now: number,
): SaveState {
  if (!existing || existing.schemaVersion !== APP_SCHEMA_VERSION) {
    // Sin save, o save de un esquema incompatible: partida nueva (descarta el viejo).
    return bootstrapNewGame(seed, now);
  }
  return loadWithDecayAndHatching(existing, now);
}

/**
 * Crea una recompensa determinista (pieza nueva) a partir del seed del combate
 * y del lado perdedor, para el drop de la pantalla Resultado. Reutiliza
 * createPart del taller (misma seed ⇒ misma pieza).
 */
export function rewardPartFromResult(result: BattleResult): Part {
  // Rota el slot del drop según el seed para dar variedad determinista.
  const slots: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];
  const slot = slots[(result.seed >>> 0) % slots.length];
  // Deriva una seed de pieza distinta del combate para no clonar una existente.
  const partSeed = (result.seed ^ 0x5bd1e995) >>> 0;
  return createPart(partSeed, slot);
}

/** Tiempo restante (ms) para que el huevo pase a 'hatched', o 0 si ya nació. */
export function hatchRemainingMs(nucleo: Nucleo, now: number): number {
  const hatchedAt = nucleo.hatchAt + HATCH_DURATION_MS;
  const remaining = hatchedAt - now;
  return remaining > 0 ? remaining : 0;
}
