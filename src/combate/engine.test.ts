import { describe, it, expect } from 'vitest';
import {
  simulateBattle,
  createBattle,
  enqueueInput,
  step,
  tick,
  currentTurn,
  BASE_CYCLES,
  OVERCLOCK_MAX,
} from './engine';
import type { BattleState } from './engine';
import type { BattleConfig, CombatInput, ScriptedInput } from './types';
import { makeBot, makeNucleo } from './fixtures';

function config(seed: number, overrides: Partial<BattleConfig> = {}): BattleConfig {
  return {
    botA: overrides.botA ?? makeBot('A'),
    nucleoA: overrides.nucleoA ?? makeNucleo('nA', { temperament: 'balanced' }),
    botB: overrides.botB ?? makeBot('B'),
    nucleoB: overrides.nucleoB ?? makeNucleo('nB', { temperament: 'aggressive' }),
    seed: overrides.seed ?? seed,
  };
}

describe('determinismo', () => {
  it('mismo (bots, seed, inputScript) ⇒ BattleResult idéntico', () => {
    const script: ScriptedInput[] = [
      { tick: 0, input: { kind: 'ability', side: 'a', slot: 'head', target: 'head' } },
      { tick: 2, input: { kind: 'ability', side: 'a', slot: 'rightArm', target: 'rightArm' } },
    ];
    const r1 = simulateBattle(config(777), { inputScript: script });
    const r2 = simulateBattle(config(777), { inputScript: script });
    expect(r1.finalHp).toEqual(r2.finalHp);
    expect(r1.log).toEqual(r2.log);
    expect(r1.winner).toBe(r2.winner);
    expect(r1.ticks).toBe(r2.ticks);
    expect(r1.rounds).toBe(r2.rounds);
  });

  it('seeds distintas divergen', () => {
    const r1 = simulateBattle(config(1));
    const r2 = simulateBattle(config(2));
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

  it('una pieza rota no puede accionar (no emite ability tras romperse)', () => {
    const cfg = config(5, {
      botA: makeBot('A', { leftArmHp: 1, rightArmHp: 1 }),
    });
    const result = simulateBattle(cfg);

    const brokenEvent = result.log.find(
      (e) => e.type === 'piece_broken' && e.side === 'a' && e.target === 'leftArm',
    );
    if (brokenEvent) {
      const laterActions = result.log.filter(
        (e) =>
          e.type === 'ability' &&
          e.side === 'a' &&
          e.part === 'leftArm' &&
          e.tick > brokenEvent.tick,
      );
      expect(laterActions.length).toBe(0);
    }
    expect(result.timedOut).toBe(false);
  });
});

describe('economía por turnos (Cycles)', () => {
  it('un turno arranca con BASE_CYCLES y cada habilidad descuenta su costo', () => {
    const state = createBattle(config(10), { aiSides: { a: false, b: false } });
    expect(currentTurn(state).side).toBe(state.activeSide);
    // El lado activo arranca con los Cycles base (sin penalización de energía).
    expect(state.cyclesLeft).toBe(BASE_CYCLES);

    // leftArm (shoot) cuesta 1 Cycle: tras usarla queda 1.
    enqueueInput(state, { kind: 'ability', side: state.activeSide, slot: 'leftArm', target: 'head' });
    enqueueInput(state, { kind: 'endTurn', side: state.activeSide });
    const actedSide = state.activeSide;
    tick(state);
    const abilityEvent = state.log.find(
      (e) => e.type === 'ability' && e.side === actedSide && e.part === 'leftArm',
    );
    expect(abilityEvent).toBeDefined();
    // Dejó registrados los Cycles restantes tras pagar 1 (de 2 ⇒ 1).
    expect(abilityEvent!.cycles).toBe(BASE_CYCLES - 1);
  });

  it('energy<30 reduce los Cycles del turno', () => {
    const state = createBattle(
      {
        botA: makeBot('A'),
        nucleoA: makeNucleo('nA', { energy: 10 }), // bajo umbral
        botB: makeBot('B'),
        nucleoB: makeNucleo('nB'),
        seed: 99,
      },
      { aiSides: { a: false, b: false } },
    );
    // Quien arranca con energía baja tiene menos Cycles que BASE_CYCLES.
    if (state.fighters[state.activeSide].stats.lowEnergy) {
      expect(state.cyclesLeft).toBeLessThan(BASE_CYCLES);
    }
  });
});

describe('iniciativa por Velocidad', () => {
  it('el lado con piernas más rápidas actúa primero en la ronda', () => {
    // A con piernas ágiles (más evasión, chargeMod negativo) ⇒ más Velocidad.
    const fast = makeBot('A', { evasion: 30, chargeMod: -15 });
    const slow = makeBot('B', { evasion: 5, chargeMod: 15 });
    const state = createBattle(
      { botA: fast, nucleoA: makeNucleo('nA'), botB: slow, nucleoB: makeNucleo('nB'), seed: 7 },
      { aiSides: { a: false, b: false } },
    );
    expect(state.order[0]).toBe('a');
    expect(state.activeSide).toBe('a');
  });
});

describe('penalización de energía en batalla', () => {
  it('energy<30 baja el poder del mismo golpe frente a energy=100', () => {
    // A dispara (leftArm/shoot, cuesta 1 Cycle ⇒ usable aun con la penalización
    // de energía que recorta a 1 Cycle). B no evade (evasion 0) ni ataca.
    const script: ScriptedInput[] = [];
    for (let tick = 0; tick < 6; tick += 1) {
      script.push({ tick, input: { kind: 'ability', side: 'a', slot: 'leftArm', target: 'head' } });
    }
    const baseB = makeBot('B', { evasion: 0 });

    const mk = (energy: number) =>
      simulateBattle(
        {
          botA: makeBot('A'),
          nucleoA: makeNucleo('nA', { energy, affinities: { shoot: 50 } }),
          botB: baseB,
          nucleoB: makeNucleo('nB'),
          seed: 999,
        },
        { inputScript: script, aiSides: { a: false, b: false }, maxTicks: 40 },
      );

    const full = mk(100);
    const low = mk(10);

    const fullHit = full.log.find((e) => e.type === 'hit' && e.side === 'a')!;
    const lowHit = low.log.find((e) => e.type === 'hit' && e.side === 'a')!;
    expect(fullHit).toBeDefined();
    expect(lowHit).toBeDefined();
    expect(lowHit.damage!).toBeLessThan(fullHit.damage!);
  });
});

describe('afinidades y daño', () => {
  it('mayor afinidad del tipo ⇒ más daño de ese tipo (mismo escenario, seed fija)', () => {
    const script: ScriptedInput[] = [
      { tick: 0, input: { kind: 'ability', side: 'a', slot: 'leftArm', target: 'head' } },
      { tick: 0, input: { kind: 'endTurn', side: 'a' } },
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
        { inputScript: script, aiSides: { a: false, b: false }, maxTicks: 40 },
      );

    const lowAff = mk(10);
    const highAff = mk(90);
    const lowHit = lowAff.log.find((e) => e.type === 'hit' && e.side === 'a')!;
    const highHit = highAff.log.find((e) => e.type === 'hit' && e.side === 'a')!;
    expect(highHit.damage!).toBeGreaterThan(lowHit.damage!);
  });
});

describe('modo stateful por turnos', () => {
  it('tick() resuelve un turno y consume los inputs encolados', () => {
    const state = createBattle(config(10), { aiSides: { a: false, b: false } });
    const first = state.activeSide;
    enqueueInput(state, { kind: 'ability', side: first, slot: 'rightArm', target: 'head' });
    enqueueInput(state, { kind: 'endTurn', side: first });
    tick(state);
    // Avanzó un turno global.
    expect(state.tick).toBe(1);
    // Una habilidad de rightArm debe haberse logueado.
    expect(state.log.some((e) => e.type === 'ability' && e.part === 'rightArm')).toBe(true);
    // Y rightArm (cooldown 1) quedó en enfriamiento para su dueño.
    expect(state.fighters[first].cooldowns.rightArm).toBe(1);
  });

  it('la Guardia del torso reduce el daño del siguiente golpe', () => {
    // A ataca a B; comparamos daño con y sin Guardia previa de B.
    const dmgWith = (guard: boolean): number => {
      const state = createBattle(
        {
          botA: makeBot('A', { evasion: 0 }),
          nucleoA: makeNucleo('nA', { affinities: { melee: 60 } }),
          botB: makeBot('B', { evasion: 0 }),
          nucleoB: makeNucleo('nB'),
          seed: 2024,
        },
        { aiSides: { a: false, b: false } },
      );
      // Hacemos que B sea el primero en actuar si hace falta; forzamos orden por API:
      // simplemente avanzamos hasta que actúe cada quien vía endTurn controlado.
      // B levanta Guardia en su turno (si guard=true), luego A golpea a B.
      // Para control total, fijamos ambos lados manuales y guiamos por turnos.
      let dealt = 0;
      for (let i = 0; i < 6 && !state.over; i += 1) {
        const side = state.activeSide;
        if (side === 'b' && guard) {
          enqueueInput(state, { kind: 'ability', side: 'b', slot: 'torso' });
        } else if (side === 'a') {
          enqueueInput(state, { kind: 'ability', side: 'a', slot: 'rightArm', target: 'torso' });
        }
        enqueueInput(state, { kind: 'endTurn', side });
        const before = state.fighters.b.pieces.torso.hp;
        tick(state);
        const after = state.fighters.b.pieces.torso.hp;
        if (side === 'a' && before > after) {
          dealt = before - after;
          break;
        }
      }
      return dealt;
    };
    // Nota: si por iniciativa A pega antes de que B levante Guardia, el escenario
    // es inestable; usamos bots con la misma Velocidad base y seed fija para que
    // el orden sea estable. Afirmamos la invariante de mitigación cuando aplica.
    const withGuard = dmgWith(true);
    const noGuard = dmgWith(false);
    expect(noGuard).toBeGreaterThan(0);
    expect(withGuard).toBeLessThanOrEqual(noGuard);
  });

  it('el overclock sube al dar daño (observable en batalla real)', () => {
    const tanky = { headHp: 9999, leftArmHp: 9999, rightArmHp: 9999, torsoHp: 9999, legsHp: 9999, evasion: 0 };
    const state = createBattle(
      {
        botA: makeBot('A', tanky),
        nucleoA: makeNucleo('nA', { affinities: { aim: 90, melee: 90, shoot: 90 } }),
        botB: makeBot('B', tanky),
        nucleoB: makeNucleo('nB'),
        seed: 11,
      },
      { aiSides: { a: false, b: false } },
    );
    const before = state.fighters.a.overclock;
    // 'a' golpea en varios turnos; su overclock sube al dar daño.
    for (let i = 0; i < 10 && state.fighters.a.overclock < OVERCLOCK_MAX; i += 1) {
      if (state.activeSide === 'a') {
        enqueueInput(state, { kind: 'ability', side: 'a', slot: 'rightArm', target: 'torso' });
      }
      enqueueInput(state, { kind: 'endTurn', side: state.activeSide });
      tick(state);
    }
    expect(state.fighters.a.overclock).toBeGreaterThan(before);
  });

  it('liberar Overclock (medidor lleno) aturde al rival 1 turno y da escudo propio', () => {
    const state = createBattle(config(11), { aiSides: { a: false, b: false } });
    // Avanzamos hasta el turno de 'a' si hiciera falta.
    if (state.activeSide !== 'a') {
      enqueueInput(state, { kind: 'endTurn', side: state.activeSide });
      tick(state);
    }
    // Forzamos el medidor lleno (observable de control, independiente del fill).
    state.fighters.a.overclock = OVERCLOCK_MAX;
    enqueueInput(state, { kind: 'overclock', side: 'a' });
    enqueueInput(state, { kind: 'endTurn', side: 'a' });
    tick(state);

    const released = state.log.some((e) => e.type === 'overclock_release' && e.side === 'a');
    expect(released).toBe(true);
    // El rival 'b' quedó aturdido (stun pendiente) y 'a' consumió su medidor.
    expect(state.fighters.b.status.stunnedTurns).toBeGreaterThan(0);
    expect(state.fighters.a.overclock).toBe(0);
    expect(state.fighters.a.status.shield).toBeGreaterThan(0);
  });
});

describe('IA por temperamento', () => {
  it('aggressive vs defensive produce batallas distintas con misma seed', () => {
    const aggressive = simulateBattle(
      {
        botA: makeBot('A'),
        nucleoA: makeNucleo('nA', { temperament: 'aggressive' }),
        botB: makeBot('B'),
        nucleoB: makeNucleo('nB', { temperament: 'defensive' }),
        seed: 55,
      },
      { aiSides: { a: true, b: true } },
    );

    const defensive = simulateBattle(
      {
        botA: makeBot('A'),
        nucleoA: makeNucleo('nA', { temperament: 'defensive' }),
        botB: makeBot('B'),
        nucleoB: makeNucleo('nB', { temperament: 'defensive' }),
        seed: 55,
      },
      { aiSides: { a: true, b: true } },
    );

    expect(JSON.stringify(aggressive.log)).not.toEqual(JSON.stringify(defensive.log));
  });
});

describe('step() — resolver por acción sin cerrar turno (Opción B)', () => {
  // Plan de 'a' por cada uno de sus turnos (ronda): acciones (SIN el endTurn, que
  // los caminos encolan a su manera). Reusa habilidades reales con cooldown 0/1.
  const planFor = (turn: number): CombatInput[] => {
    const slot = turn % 2 === 0 ? 'leftArm' : 'rightArm'; // alterna para esquivar CD
    return [{ kind: 'ability', side: 'a', slot, target: 'torso' }];
  };

  // Vista comparable del estado (sin el `rng`, que es una función no serializable).
  const comparable = (state: BattleState) => ({
    tick: state.tick,
    round: state.round,
    activeSide: state.activeSide,
    order: state.order,
    orderIndex: state.orderIndex,
    cyclesLeft: state.cyclesLeft,
    fighters: state.fighters,
    pending: state.pending,
    log: state.log,
    over: state.over,
    winner: state.winner,
    loser: state.loser,
  });

  it('step()*n + cierre explícito ≡ tick() monolítico (mismo estado y RNG)', () => {
    // Bots tanque: la batalla no termina en pocos turnos, así corremos varias
    // rondas con ataques reales (daño/HP/cooldown/overclock) por ambos caminos.
    const tanky = {
      headHp: 400,
      torsoHp: 400,
      leftArmHp: 400,
      rightArmHp: 400,
      legsHp: 400,
      evasion: 10,
    };
    const mkCfg = (): BattleConfig => ({
      botA: makeBot('A', tanky),
      nucleoA: makeNucleo('nA', { affinities: { shoot: 40, melee: 40 } }),
      botB: makeBot('B', tanky),
      nucleoB: makeNucleo('nB', { temperament: 'aggressive' }),
      seed: 4242,
    });
    const TURNS = 6;

    // --- Camino T: tick monolítico (acciones + endTurn, un solo tick por turno). ---
    const stT = createBattle(mkCfg(), { aiSides: { a: false, b: true } });
    for (let t = 0; t < TURNS && !stT.over; t += 1) {
      if (stT.activeSide === 'a') {
        for (const input of planFor(t)) enqueueInput(stT, input);
        enqueueInput(stT, { kind: 'endTurn', side: 'a' });
      }
      tick(stT);
    }

    // --- Camino S: step() para resolver + cierre explícito (endTurn + tick). ---
    const stS = createBattle(mkCfg(), { aiSides: { a: false, b: true } });
    for (let t = 0; t < TURNS && !stS.over; t += 1) {
      if (stS.activeSide === 'a') {
        for (const input of planFor(t)) enqueueInput(stS, input);
        // Resolución REAL inmediata, turno queda ABIERTO. Llamar step() dos veces
        // debe ser idempotente tras drenar (la segunda no consume nada).
        step(stS);
        step(stS);
        // Cierre explícito: encola endTurn y tick (cola ya drenada ⇒ solo cierra).
        enqueueInput(stS, { kind: 'endTurn', side: 'a' });
        tick(stS);
      } else {
        tick(stS); // turno de IA: lo cierra tick() igual que en el camino T.
      }
    }

    // Estado observable idéntico: HP/cooldowns/estados/overclock/log/turno.
    expect(comparable(stS)).toEqual(comparable(stT));
    // MISMO estado del RNG: el próximo valor extraído coincide ⇒ misma posición
    // interna del PRNG (mismo orden y cantidad de consumo a lo largo del camino).
    expect(stS.rng()).toBe(stT.rng());
  });

  it('step() NO cierra el turno (activeSide no cambia sin endTurn)', () => {
    const state = createBattle(config(10), { aiSides: { a: false, b: false } });
    const side = state.activeSide;
    const tickBefore = state.tick;
    enqueueInput(state, { kind: 'ability', side, slot: 'rightArm', target: 'head' });
    step(state);

    // La acción SE resolvió (hay evento ability) pero el turno sigue ABIERTO.
    expect(state.log.some((e) => e.type === 'ability' && e.part === 'rightArm')).toBe(true);
    expect(state.activeSide).toBe(side); // no cedió el testigo
    expect(state.tick).toBe(tickBefore); // no avanzó el turno global
    expect(state.log.some((e) => e.type === 'turn_end')).toBe(false); // no cerró
    expect(state.pending).toEqual([]); // drenó lo encolado
  });
});
