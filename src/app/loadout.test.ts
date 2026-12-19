// Tests PUROS de la lógica del nuevo Taller por cartas (armado de duelo en el save)
// y de la recompensa de victoria. Sin React/jsdom: ejercita el reducer + resolvers.

import { describe, it, expect } from 'vitest';
import type { Slot } from '../shared';
import { PIECE_BY_ID, STARTER_PLAYER } from '../duelo';
import {
  bootstrapNewGame,
  DEFAULT_LOADOUT,
  DEFAULT_OWNED_MODELS,
  gameReducer,
  INITIAL_STATE,
  ownedModels,
  playerLoadout,
  type GameState,
} from './gameState';

const T0 = 1_000;
const SEED = 0x51501;

function hydrated(): GameState {
  const save = bootstrapNewGame(SEED, T0);
  return gameReducer(INITIAL_STATE, { type: 'hydrate', save });
}

describe('armado de duelo en el save', () => {
  it('bootstrap incluye loadout por defecto y pool de modelos poseídos', () => {
    const save = bootstrapNewGame(SEED, T0);
    expect(save.loadout).toEqual(DEFAULT_LOADOUT);
    expect(save.ownedModels).toEqual([...DEFAULT_OWNED_MODELS]);
  });

  it('playerLoadout resuelve los 5 slots a PieceModels válidos del catálogo', () => {
    const save = bootstrapNewGame(SEED, T0);
    const loadout = playerLoadout(save);
    const slots: Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];
    for (const slot of slots) {
      expect(loadout[slot]).toBeDefined();
      expect(PIECE_BY_ID[loadout[slot].id]).toBeDefined();
    }
    // Por defecto == STARTER.
    expect(loadout.head.id).toBe(STARTER_PLAYER.head.id);
  });

  it('un id incompatible en un slot cae al modelo STARTER (armado siempre válido)', () => {
    const save = bootstrapNewGame(SEED, T0);
    const broken = { ...save, loadout: { ...save.loadout!, head: 'martillo-hidraulico' } };
    // martillo es 'arm', no 'head' ⇒ debe caer al STARTER de head.
    expect(playerLoadout(broken).head.id).toBe(STARTER_PLAYER.head.id);
  });

  it('setLoadout guarda el nuevo armado', () => {
    const state = hydrated();
    const newLoadout = { ...DEFAULT_LOADOUT, rightArm: 'martillo-hidraulico' } as Record<Slot, string>;
    const next = gameReducer(state, { type: 'setLoadout', loadout: newLoadout, now: T0 });
    expect(next.save!.loadout!.rightArm).toBe('martillo-hidraulico');
    expect(playerLoadout(next.save!).rightArm.id).toBe('martillo-hidraulico');
  });
});

describe('recompensa de victoria (unlockModel)', () => {
  it('desbloquea un modelo nuevo y no duplica si ya se posee', () => {
    const state = hydrated();
    expect(ownedModels(state.save!)).not.toContain('interceptor');
    const unlocked = gameReducer(state, { type: 'unlockModel', modelId: 'interceptor', now: T0 });
    expect(ownedModels(unlocked.save!)).toContain('interceptor');
    // Repetir no duplica ni cambia el estado (no-op).
    const again = gameReducer(unlocked, { type: 'unlockModel', modelId: 'interceptor', now: T0 });
    expect(again).toBe(unlocked);
    expect(ownedModels(again.save!).filter((m) => m === 'interceptor').length).toBe(1);
  });
});

it('las partidas anteriores admiten híbridos sin perder los desbloqueos', () => {
  const state = hydrated();
  const loadout = {...DEFAULT_LOADOUT,head:'Felino-head',legs:'Tanque-legs',rightArm:'Mantis-arm',torso:'Escarabajo-torso'};
  const result = gameReducer(state,{type:'setLoadout',loadout,now:T0});
  expect(result.save?.loadout).toEqual(loadout);
  expect(ownedModels(result.save!)).toContain('hoja');
  expect(ownedModels(result.save!)).not.toContain('interceptor');
});

import { assemble } from '../duelo/frames';
import { starters } from '../duelo/programs';
it('cada mazo recupera su equipo después de recargar sin alterar el otro', () => {
  const cat = assemble('Felino');
  const tank = assemble('Tanque');
  const first = gameReducer(hydrated(), {type:'setLoadout',loadout:cat,now:T0});
  const second = gameReducer(first, {type:'saveDeck',deck:starters[1],now:T0});
  expect(second.save?.loadout).toEqual(cat);
  const changed = gameReducer(second, {type:'setLoadout',loadout:tank,now:T0});
  const back = gameReducer(INITIAL_STATE,{type:'hydrate',save:structuredClone(changed.save!)});
  const restored = gameReducer(back,{type:'saveDeck',deck:back.save!.library!.decks[0],now:T0});
  expect(restored.save?.loadout).toEqual(cat);
  expect(restored.save?.library?.decks[1].loadout).toEqual(tank);
});

it('un mazo no desbloquea piezas ni permite saltarse la reparación', () => {
  const s = hydrated();
  const loadout = assemble('Felino');
  const change = (head: string) => gameReducer(s,{type:'saveDeck',
    deck:{...starters[1],loadout:{...loadout,head}},now:T0});
  expect(change('torso-reactor')).toBe(s);
  expect(change('Felino-arm')).toBe(s);
  s.save!.damage = ['rightArm'];
  expect(change('Felino-head')).toBe(s);
});
