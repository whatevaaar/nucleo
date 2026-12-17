import { describe, it, expect } from 'vitest';
import { simulateBattle, createBattle, enqueueInput, tick } from './engine';
import type { BattleConfig, ScriptedInput } from './types';
import { makeBot, makeNucleo } from './fixtures';

function config(seed: number, overrides: Partial<BattleConfig> = {}): BattleConfig {
  return {
    botA: overrides.botA ?? makeBot('A'),
    nucleoA:
      overrides.nucleoA ?? makeNucleo('nA', { temperament: 'balanced' }),
    botB: overrides.botB ?? makeBot('B'),
    nucleoB:
      overrides.nucleoB ?? makeNucleo('nB', { temperament: 'aggressive' }),
    seed: overrides.seed ?? seed,
  };
}

describe('determinismo', () => {
  it('mismo (bots, seed, inputScript) ⇒ BattleResult idéntico', () => {
    const script: ScriptedInput[] = [
      { tick: 0, input: { kind: 'attack', side: 'a', part: 'head', target: 'head' } },
      { tick: 150, input: { kind: 'attack', side: 'a', part: 'rightArm', target: 'rightArm' } },
    ];
    const r1 = simulateBattle(config(777), { inputScript: script });
    const r2 = simulateBattle(config(777), { inputScript: script });
    expect(r1.finalHp).toEqual(r2.finalHp);
    expect(r1.log).toEqual(r2.log);
    expect(r1.winner).toBe(r2.winner);
    expect(r1.ticks).toBe(r2.ticks);
  });

  it('seeds distintas divergen', () => {
    const r1 = simulateBattle(config(1));
    const r2 = simulateBattle(config(2));
    // Al menos uno de HP final o log debe diferir.
    const diff =
      JSON.stringify(r1.finalHp) !== JSON.stringify(r2.finalHp) ||
      JSON.stringify(r1.log) !== JSON.stringify(r2.log);
    expect(diff).toBe(true);
  });
});

describe('condiciones de victoria', () => {
  it('cabeza destruida termina la batalla y declara ganador', () => {
    const result = simulateBattle(config(42));
    expect(result.timedOut).toBe(false);
    expect(result.winner === 'a' || result.winner === 'b').toBe(true);
    const loser = result.loser!;
    expect(result.finalHp[loser].head).toBe(0);
    // El log termina con un evento de derrota del perdedor.
    const last = result.log[result.log.length - 1];
    expect(last.type).toBe('defeat');
    expect(last.side).toBe(loser);
  });

  it('una pieza rota no puede accionar (no emite charge_start tras romperse)', () => {
    // Bot A con brazos frágiles para que se rompan pronto.
    const cfg = config(5, {
      botA: makeBot('A', { leftArmHp: 1, rightArmHp: 1 }),
    });
    const result = simulateBattle(cfg);

    // Encuentra el tick en que se rompe el leftArm de A.
    const brokenEvent = result.log.find(
      (e) => e.type === 'piece_broken' && e.side === 'a' && e.target === 'leftArm',
    );
    if (brokenEvent) {
      const laterActions = result.log.filter(
        (e) =>
          e.type === 'charge_start' &&
          e.side === 'a' &&
          e.part === 'leftArm' &&
          e.tick > brokenEvent.tick,
      );
      expect(laterActions.length).toBe(0);
    }
    expect(result.timedOut).toBe(false);
  });
});

describe('penalización de energía en batalla', () => {
  it('energy<30 ralentiza el medidor y baja el poder frente a energy=100', () => {
    // Escenario controlado: A ataca la cabeza de B una vez; B no evade (evasion 0)
    // ni ataca (sin IA). Comparamos daño y tick de primer impacto.
    const script: ScriptedInput[] = [
      { tick: 0, input: { kind: 'attack', side: 'a', part: 'rightArm', target: 'head' } },
    ];
    const baseB = makeBot('B', { evasion: 0 });

    const mk = (energy: number) =>
      simulateBattle(
        {
          botA: makeBot('A'),
          nucleoA: makeNucleo('nA', { energy, affinities: { melee: 50 } }),
          botB: baseB,
          nucleoB: makeNucleo('nB'),
          seed: 999,
        },
        { inputScript: script, aiSides: { a: false, b: false }, maxTicks: 2000 },
      );

    const full = mk(100);
    const low = mk(10);

    const fullHit = full.log.find((e) => e.type === 'hit' && e.side === 'a')!;
    const lowHit = low.log.find((e) => e.type === 'hit' && e.side === 'a')!;

    // Mismo seed ⇒ misma tirada de crit; el medidor lento retrasa el impacto.
    expect(lowHit.tick).toBeGreaterThan(fullHit.tick);
    // Menos poder ⇒ menos daño del mismo golpe.
    expect(lowHit.damage!).toBeLessThan(fullHit.damage!);
  });
});

describe('afinidades y daño', () => {
  it('mayor afinidad del tipo ⇒ más daño de ese tipo (mismo escenario, seed fija)', () => {
    const script: ScriptedInput[] = [
      { tick: 0, input: { kind: 'attack', side: 'a', part: 'leftArm', target: 'head' } },
    ];
    const mk = (shootAff: number) =>
      simulateBattle(
        {
          botA: makeBot('A'),
          nucleoA: makeNucleo('nA', { affinities: { shoot: shootAff } }),
          botB: makeBot('B', { evasion: 0 }),
          nucleoB: makeNucleo('nB'),
          seed: 321,
        },
        { inputScript: script, aiSides: { a: false, b: false }, maxTicks: 2000 },
      );

    const lowAff = mk(10);
    const highAff = mk(90);
    const lowHit = lowAff.log.find((e) => e.type === 'hit' && e.side === 'a')!;
    const highHit = highAff.log.find((e) => e.type === 'hit' && e.side === 'a')!;
    expect(highHit.damage!).toBeGreaterThan(lowHit.damage!);
  });
});

describe('modo stateful por ticks', () => {
  it('tick() avanza el estado y consume inputs encolados', () => {
    const state = createBattle(config(10), { aiSides: { a: false, b: false } });
    enqueueInput(state, { kind: 'attack', side: 'a', part: 'rightArm', target: 'head' });
    tick(state);
    expect(state.tick).toBe(1);
    // El medidor del rightArm debe haber salido de idle (charge).
    expect(state.fighters.a.meters.rightArm.phase).toBe('charge');
    // Un charge_start debe haberse logueado.
    expect(state.log.some((e) => e.type === 'charge_start')).toBe(true);
  });

  it('la overclock sube al dar/recibir daño y puede liberarse al llenarse', () => {
    // Dos bots muy resistentes (no mueren) para dejar que el medidor se llene:
    // A gana overclock al dar daño y B (IA) al golpear a A. Escenario estable.
    const tanky = { headHp: 9999, leftArmHp: 9999, rightArmHp: 9999, legsHp: 9999, evasion: 0 };
    const state = createBattle(
      {
        botA: makeBot('A', tanky),
        nucleoA: makeNucleo('nA', { affinities: { aim: 60, melee: 60, shoot: 60 } }),
        botB: makeBot('B', tanky),
        nucleoB: makeNucleo('nB', { temperament: 'aggressive' }),
        seed: 11,
      },
      { aiSides: { a: false, b: true } },
    );
    let releasedOnce = false;
    for (let i = 0; i < 6000 && !state.over; i += 1) {
      for (const part of ['head', 'leftArm', 'rightArm'] as const) {
        if (state.fighters.a.meters[part].phase === 'idle') {
          enqueueInput(state, {
            kind: 'attack',
            side: 'a',
            part,
            target: 'head',
          });
        }
      }
      if (state.fighters.a.overclock >= 100 && !releasedOnce) {
        enqueueInput(state, { kind: 'overclock', side: 'a' });
        releasedOnce = true;
      }
      tick(state);
    }
    const released = state.log.some((e) => e.type === 'overclock_release');
    const ready = state.log.some((e) => e.type === 'overclock_ready');
    expect(ready).toBe(true);
    expect(released).toBe(true);
  });
});

describe('IA por temperamento', () => {
  it('aggressive vs defensive produce batallas distintas con misma seed', () => {
    const aggressive = simulateBattle({
      botA: makeBot('A'),
      nucleoA: makeNucleo('nA', { temperament: 'aggressive' }),
      botB: makeBot('B'),
      nucleoB: makeNucleo('nB', { temperament: 'defensive' }),
      seed: 55,
    }, { aiSides: { a: true, b: true } });

    const defensive = simulateBattle({
      botA: makeBot('A'),
      nucleoA: makeNucleo('nA', { temperament: 'defensive' }),
      botB: makeBot('B'),
      nucleoB: makeNucleo('nB', { temperament: 'defensive' }),
      seed: 55,
    }, { aiSides: { a: true, b: true } });

    expect(JSON.stringify(aggressive.log)).not.toEqual(
      JSON.stringify(defensive.log),
    );
  });
});
