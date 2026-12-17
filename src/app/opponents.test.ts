// Tests de los HELPERS PUROS de la pantalla de Combate (S3-3).
// Sin DOM/testing-library: solo lógica determinista.
//   - makeOpponent: misma seed ⇒ mismo bot (determinismo del rival),
//   - attackInputFor: mapeo parte+objetivo → AttackInput del motor,
//   - buildBattleResult: ensamblado del BattleResult desde un BattleState.
// Vitest globals habilitados por vite.config.ts.

import type { Slot } from '../shared';
import type { BattleState, FighterState, PieceState } from '../combate';
import { createBattle } from '../combate';
import {
  attackInputFor,
  buildBattleResult,
  makeOpponent,
  makeOpponentFromPreset,
  OPPONENT_PRESETS,
} from './opponents';

const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

describe('makeOpponent — generación determinista del rival', () => {
  it('produce un bot válido con los 4 slots correctos', () => {
    const { bot, nucleo } = makeOpponent(0x1234);
    expect(nucleo).toBeDefined();
    for (const slot of ALL_SLOTS) {
      expect(bot.parts[slot]).toBeDefined();
      expect(bot.parts[slot].slot).toBe(slot);
    }
    // Accionables con acción; piernas con mobility (contrato del motor).
    for (const slot of ['head', 'leftArm', 'rightArm'] as const) {
      expect(bot.parts[slot].action).toBeDefined();
    }
    expect(bot.parts.legs.mobility).toBeDefined();
  });

  it('es determinista: misma seed ⇒ mismo oponente (bot + núcleo)', () => {
    const a = makeOpponent(0xabcdef);
    const b = makeOpponent(0xabcdef);
    expect(a.nucleo).toEqual(b.nucleo);
    expect(a.bot).toEqual(b.bot);
  });

  it('seeds distintas producen (al menos a veces) rivales distintos', () => {
    const a = makeOpponent(0x1111);
    const b = makeOpponent(0x2222);
    // No exigimos que TODO difiera, pero el par (núcleo, bot) no debe ser idéntico.
    expect({ n: a.nucleo, b: a.bot }).not.toEqual({ n: b.nucleo, b: b.bot });
  });

  it('cada preset del catálogo genera un rival armable y determinista', () => {
    for (const preset of OPPONENT_PRESETS) {
      const first = makeOpponentFromPreset(preset);
      const second = makeOpponentFromPreset(preset);
      expect(first.bot).toEqual(second.bot);
      for (const slot of ALL_SLOTS) {
        expect(first.bot.parts[slot].slot).toBe(slot);
      }
    }
  });
});

describe('attackInputFor — mapeo habilidad+objetivo → input del motor', () => {
  it('construye un UseAbilityInput del lado jugador por defecto (a)', () => {
    const input = attackInputFor('rightArm', 'head');
    expect(input).toEqual({
      kind: 'ability',
      side: 'a',
      slot: 'rightArm',
      target: 'head',
    });
  });

  it('permite especificar el lado explícitamente', () => {
    const input = attackInputFor('head', 'legs', 'b');
    expect(input.side).toBe('b');
    expect(input.slot).toBe('head');
    expect(input.target).toBe('legs');
  });
});

describe('buildBattleResult — ensamblado desde un BattleState', () => {
  /** Construye un BattleState mock mínimo con los campos que lee el helper. */
  function mockBattleState(
    over: boolean,
    winner: BattleState['winner'],
    loser: BattleState['loser'],
  ): BattleState {
    const piece = (slot: Slot, hp: number): PieceState => ({
      slot,
      hp,
      maxHp: 50,
      broken: hp <= 0,
    });
    const fighter = (side: 'a' | 'b', headHp: number): FighterState =>
      ({
        side,
        botId: `bot-${side}`,
        nucleoId: `nuc-${side}`,
        name: side,
        temperament: 'balanced',
        bond: 50,
        stats: {
          evasion: 0,
          speed: 50,
          affinities: { shoot: 0, aim: 0, melee: 0, defense: 0 },
          actions: {} as FighterState['stats']['actions'],
          armor: 0,
          lowEnergy: false,
        },
        pieces: {
          head: piece('head', headHp),
          torso: piece('torso', 20),
          leftArm: piece('leftArm', 10),
          rightArm: piece('rightArm', 10),
          legs: piece('legs', 10),
        },
        abilities: {} as FighterState['abilities'],
        cooldowns: { head: 0, torso: 0, leftArm: 0, rightArm: 0, legs: 0 },
        status: { guardTurns: 0, shield: 0, evadeBonus: 0, stunnedTurns: 0 },
        overclock: 0,
        defeated: headHp <= 0,
      }) as FighterState;

    return {
      tick: 123,
      round: 62,
      activeSide: 'a',
      order: ['a', 'b'],
      orderIndex: 0,
      cyclesLeft: 2,
      seed: 999,
      // rng no lo lee buildBattleResult; un stub mínimo basta para el tipo.
      rng: (() => 0) as BattleState['rng'],
      fighters: { a: fighter('a', 50), b: fighter('b', winner === 'a' ? 0 : 50) },
      pending: [],
      log: [{ tick: 1, type: 'hit', side: 'a' }],
      aiSides: { a: false, b: true },
      over,
      winner,
      loser,
    };
  }

  it('copia winner/loser/ticks/seed/log y marca timedOut=false si over', () => {
    const state = mockBattleState(true, 'a', 'b');
    const result = buildBattleResult(state);
    expect(result.winner).toBe('a');
    expect(result.loser).toBe('b');
    expect(result.ticks).toBe(123);
    expect(result.seed).toBe(999);
    expect(result.timedOut).toBe(false);
    expect(result.log).toHaveLength(1);
  });

  it('timedOut=true cuando la batalla NO terminó (over=false)', () => {
    const state = mockBattleState(false, null, null);
    const result = buildBattleResult(state);
    expect(result.timedOut).toBe(true);
    expect(result.winner).toBeNull();
  });

  it('finalHp refleja el hp por pieza de ambos lados', () => {
    const state = mockBattleState(true, 'a', 'b');
    const result = buildBattleResult(state);
    // La cabeza del perdedor ('b') quedó en 0 en el mock.
    expect(result.finalHp.b.head).toBe(0);
    expect(result.finalHp.a.head).toBe(50);
    for (const slot of ALL_SLOTS) {
      expect(typeof result.finalHp.a[slot]).toBe('number');
    }
  });

  it('funciona con un BattleState REAL recién creado (integración ligera)', () => {
    const player = makeOpponent(0x5);
    const enemy = makeOpponent(0x6);
    const battle = createBattle({
      botA: player.bot,
      nucleoA: player.nucleo,
      botB: enemy.bot,
      nucleoB: enemy.nucleo,
      seed: 42,
    });
    const result = buildBattleResult(battle);
    expect(result.seed).toBe(42);
    expect(result.ticks).toBe(0);
    expect(result.timedOut).toBe(true); // recién creada, over=false.
    // finalHp arranca en maxHp (bots intactos).
    expect(result.finalHp.a.head).toBeGreaterThan(0);
  });
});
