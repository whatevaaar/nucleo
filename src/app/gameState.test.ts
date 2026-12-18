// Tests del núcleo PURO del store (gameState.ts): reducer, bootstrap y carga
// con decaimiento + hatching. Sin DOM renderer: todo es lógica pura.
// Vitest globals habilitados (describe/it/expect) por vite.config.ts.

import type { Part, SaveState, Slot } from '../shared';
import { getStage, HATCH_DURATION_MS } from '../nucleo';
import { partsForSlot, seedStarterInventory } from '../taller';
import type { BattleResult } from '../combate';
import {
  APP_SCHEMA_VERSION,
  bootstrapNewGame,
  currentBot,
  gameReducer,
  INITIAL_STATE,
  isSameAsBuiltBot,
  loadWithDecayAndHatching,
  NEW_GAME_HATCH_DELAY_MS,
  primaryNucleo,
  rewardPartFromResult,
  type GameState,
} from './gameState';

const SEED = 0x1234abcd;
const T0 = 1_000_000_000_000; // instante base arbitrario (ms)

/** Helper: estado hidratado con un save fresco de partida nueva. */
function hydratedState(now = T0): GameState {
  const save = bootstrapNewGame(SEED, now);
  return gameReducer(INITIAL_STATE, { type: 'hydrate', save });
}

/** Helper: arma un set completo de piezas a partir del inventario starter. */
function fullPartsFrom(inventory: readonly Part[]): Record<Slot, Part> {
  const slots: Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];
  const parts = {} as Record<Slot, Part>;
  for (const slot of slots) {
    parts[slot] = partsForSlot(inventory, slot)[0];
  }
  return parts;
}

describe('bootstrapNewGame', () => {
  it('crea un save válido con un núcleo, inventario starter y timers coherentes', () => {
    const save = bootstrapNewGame(SEED, T0);
    expect(save.schemaVersion).toBe(APP_SCHEMA_VERSION);
    expect(save.lastSeenAt).toBe(T0);
    expect(save.savedAt).toBe(T0);
    expect(save.nucleos).toHaveLength(1);
    expect(save.bots).toHaveLength(0);
    // Inventario starter: al menos una pieza por slot.
    for (const slot of ['head', 'torso', 'leftArm', 'rightArm', 'legs'] as Slot[]) {
      expect(partsForSlot(save.inventory, slot).length).toBeGreaterThan(0);
    }
  });

  it('adelanta hatchAt para que la cuenta regresiva sea observable (egg al inicio)', () => {
    const save = bootstrapNewGame(SEED, T0);
    const nucleo = primaryNucleo(save)!;
    expect(nucleo.hatchAt).toBe(T0 + NEW_GAME_HATCH_DELAY_MS);
    expect(getStage(nucleo, T0)).toBe('egg');
    expect(nucleo.stage).toBe('egg');
  });

  it('es determinista: misma seed + mismo now ⇒ save idéntico', () => {
    expect(bootstrapNewGame(SEED, T0)).toEqual(bootstrapNewGame(SEED, T0));
  });
});

describe('loadWithDecayAndHatching', () => {
  it('aplica decaimiento de energía ~1pt/h desde lastSeenAt', () => {
    const base = bootstrapNewGame(SEED, T0); // energy 100, lastSeenAt T0
    const tenHoursLater = T0 + 10 * 3_600_000;
    const loaded = loadWithDecayAndHatching(base, tenHoursLater);
    expect(primaryNucleo(loaded)!.energy).toBeCloseTo(90, 5);
    expect(loaded.lastSeenAt).toBe(tenHoursLater);
  });

  it('avanza el hatching: tras hatchAt+duración el núcleo queda hatched', () => {
    const base = bootstrapNewGame(SEED, T0);
    const far = T0 + NEW_GAME_HATCH_DELAY_MS + 60_000;
    const loaded = loadWithDecayAndHatching(base, far);
    expect(primaryNucleo(loaded)!.stage).toBe('hatched');
  });

  it('no decae con reloj hacia atrás (now <= lastSeenAt)', () => {
    const base = bootstrapNewGame(SEED, T0);
    const loaded = loadWithDecayAndHatching(base, T0 - 5_000);
    expect(primaryNucleo(loaded)!.energy).toBe(100);
  });
});

describe('gameReducer — navegación e hidratación', () => {
  it('hydrate coloca el save como fuente de verdad', () => {
    const state = hydratedState();
    expect(state.save).not.toBeNull();
    expect(primaryNucleo(state.save!)).toBeDefined();
  });

  it('navigate cambia la pantalla activa', () => {
    const state = gameReducer(hydratedState(), { type: 'navigate', screen: 'taller' });
    expect(state.screen).toBe('taller');
  });

  it('acciones de juego sin save hidratado son no-op seguras', () => {
    const next = gameReducer(INITIAL_STATE, { type: 'feed', now: T0 });
    expect(next).toBe(INITIAL_STATE);
  });
});

describe('gameReducer — resetHatch (debug)', () => {
  it('devuelve el núcleo a egg con el temporizador reiniciado (now + duración)', () => {
    // Partimos de un núcleo ya eclosionado para probar que de verdad reinicia.
    const state = hydratedState();
    const hatched = gameReducer(state, { type: 'skipHatch', now: T0 });
    expect(primaryNucleo(hatched.save!)!.stage).toBe('hatched');

    const resetAt = T0 + 5_000;
    const after = gameReducer(hatched, { type: 'resetHatch', now: resetAt });
    const nucleo = primaryNucleo(after.save!)!;
    expect(nucleo.stage).toBe('egg');
    expect(nucleo.hatchAt).toBe(resetAt + HATCH_DURATION_MS);
    // En `resetAt` el stage temporal también es 'egg' (now < hatchAt).
    expect(getStage(nucleo, resetAt)).toBe('egg');
    // Tras hatchAt + duración vuelve a estar hatched: la eclosión es re-observable.
    expect(getStage(nucleo, resetAt + 2 * HATCH_DURATION_MS)).toBe('hatched');
  });

  it('refresca lastSeenAt y es no-op seguro sin save', () => {
    const state = hydratedState();
    const after = gameReducer(state, { type: 'resetHatch', now: T0 + 42 });
    expect(after.save!.lastSeenAt).toBe(T0 + 42);
    expect(gameReducer(INITIAL_STATE, { type: 'resetHatch', now: T0 })).toBe(
      INITIAL_STATE,
    );
  });
});

describe('gameReducer — crianza', () => {
  it('feed sube la energía', () => {
    let state = hydratedState();
    // Primero bajamos energía cargando con decay para tener margen.
    const drained = loadWithDecayAndHatching(state.save!, T0 + 50 * 3_600_000);
    state = gameReducer(state, { type: 'hydrate', save: drained });
    const before = primaryNucleo(state.save!)!.energy;
    const after = gameReducer(state, { type: 'feed', now: T0 });
    expect(primaryNucleo(after.save!)!.energy).toBeGreaterThan(before);
  });

  it('train sube la afinidad elegida y consume energía', () => {
    const state = hydratedState();
    const before = primaryNucleo(state.save!)!;
    const after = gameReducer(state, { type: 'train', attack: 'melee', now: T0 });
    const nucleo = primaryNucleo(after.save!)!;
    expect(nucleo.affinities.melee).toBeGreaterThan(before.affinities.melee);
    expect(nucleo.energy).toBeLessThan(before.energy);
  });

  it('play sin completar un ritmo no otorga vínculo', () => {
    const state = hydratedState();
    const before = primaryNucleo(state.save!)!.bond;
    const after = gameReducer(state, { type: 'play', now: T0 });
    expect(primaryNucleo(after.save!)!.bond).toBe(before);
  });

  it('refresca lastSeenAt al mutar (el decaimiento futuro parte de ahora)', () => {
    const state = hydratedState();
    const after = gameReducer(state, { type: 'feed', now: T0 + 999 });
    expect(after.save!.lastSeenAt).toBe(T0 + 999);
  });
});

describe('gameReducer — buildBot', () => {
  it('ensambla y setea el bot actual en el store', () => {
    const state = hydratedState();
    const parts = fullPartsFrom(state.save!.inventory);
    const after = gameReducer(state, { type: 'buildBot', parts, now: T0 });
    const bot = currentBot(after.save!);
    expect(bot).toBeDefined();
    expect(bot!.parts.head.slot).toBe('head');
    expect(bot!.nucleoId).toBe(primaryNucleo(after.save!)!.id);
  });

  it('propaga BuildBotError si faltan slots (parts incompletas)', () => {
    const state = hydratedState();
    const partial = { head: state.save!.inventory[0] } as never;
    expect(() => gameReducer(state, { type: 'buildBot', parts: partial, now: T0 })).toThrow();
  });
});

describe('isSameAsBuiltBot (comparación del Taller por id de pieza)', () => {
  /** Arma un bot y devuelve su save + la selección (slot→id) equivalente. */
  function builtState() {
    const state = hydratedState();
    const parts = fullPartsFrom(state.save!.inventory);
    const after = gameReducer(state, { type: 'buildBot', parts, now: T0 });
    const bot = currentBot(after.save!)!;
    const slots: Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];
    const selection: Partial<Record<Slot, string>> = {};
    for (const slot of slots) selection[slot] = bot.parts[slot].id;
    return { bot, selection, inventory: after.save!.inventory };
  }

  it('selección IGUAL al bot guardado ⇒ true (nada que ensamblar)', () => {
    const { bot, selection } = builtState();
    expect(isSameAsBuiltBot(bot, selection)).toBe(true);
  });

  it('cambiar una pieza ⇒ false (hay cambio pendiente)', () => {
    const { bot, selection, inventory } = builtState();
    // Elige OTRA pieza de head distinta de la actual (si el inventario tiene >=2).
    const heads = partsForSlot(inventory, 'head');
    const other = heads.find((p) => p.id !== selection.head);
    const changed = { ...selection, head: other ? other.id : 'otra-id-cualquiera' };
    expect(isSameAsBuiltBot(bot, changed)).toBe(false);
  });

  it('sin bot guardado ⇒ false (no hay con qué comparar)', () => {
    const { selection } = builtState();
    expect(isSameAsBuiltBot(undefined, selection)).toBe(false);
  });

  it('selección incompleta ⇒ false (no se puede afirmar igualdad)', () => {
    const { bot, selection } = builtState();
    const incomplete = { ...selection };
    delete incomplete.legs;
    expect(isSameAsBuiltBot(bot, incomplete)).toBe(false);
  });
});

describe('gameReducer — repair', () => {
  it('restaura el hp de las piezas dañadas del bot actual', () => {
    let state = hydratedState();
    const parts = fullPartsFrom(state.save!.inventory);
    state = gameReducer(state, { type: 'buildBot', parts, now: T0 });
    // Daña una pieza a mano en el save.
    const bot = currentBot(state.save!)!;
    const damagedBot = {
      ...bot,
      parts: { ...bot.parts, head: { ...bot.parts.head, hp: 1 } },
    };
    const damagedSave: SaveState = { ...state.save!, bots: [damagedBot] };
    state = gameReducer(state, { type: 'hydrate', save: damagedSave });
    const after = gameReducer(state, { type: 'repair', now: T0 });
    const head = currentBot(after.save!)!.parts.head;
    expect(head.hp).toBe(head.maxHp);
  });
});

describe('gameReducer — applyBattleResult', () => {
  const result: BattleResult = {
    winner: 'a',
    loser: 'b',
    timedOut: false,
    ticks: 100,
    rounds: 50,
    seed: 777,
    finalHp: {
      a: { head: 50, torso: 60, leftArm: 30, rightArm: 28, legs: 40 },
      b: { head: 0, torso: 0, leftArm: 0, rightArm: 0, legs: 0 },
    },
    log: [],
  };

  it('añade la recompensa al inventario y deja el result pendiente', () => {
    const state = hydratedState();
    const beforeCount = state.save!.inventory.length;
    const reward = rewardPartFromResult(result);
    const after = gameReducer(state, {
      type: 'applyBattleResult',
      result,
      reward,
      now: T0,
    });
    expect(after.save!.inventory.length).toBe(beforeCount + 1);
    expect(after.save!.inventory.some((p) => p.id === reward.id)).toBe(true);
    expect(after.pendingResult).toBe(result);
  });

  it('rewardPartFromResult es determinista para el mismo seed', () => {
    expect(rewardPartFromResult(result)).toEqual(rewardPartFromResult(result));
  });

  it('setPendingResult(null) limpia el result', () => {
    let state = hydratedState();
    const reward = rewardPartFromResult(result);
    state = gameReducer(state, { type: 'applyBattleResult', result, reward, now: T0 });
    const cleared = gameReducer(state, { type: 'setPendingResult', result: null });
    expect(cleared.pendingResult).toBeNull();
  });
});

describe('inventario starter (sanity de dominio consumido)', () => {
  it('seedStarterInventory da un set completo armable', () => {
    const inv = seedStarterInventory(SEED);
    const parts = fullPartsFrom(inv);
    expect(Object.keys(parts)).toHaveLength(5);
  });
});
