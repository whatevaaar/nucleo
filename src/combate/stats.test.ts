import { describe, it, expect } from 'vitest';
import {
  deriveEffectiveStats,
  energyPowerFactor,
  isLowEnergy,
  LOW_ENERGY_TIME_MULT,
} from './stats';
import { makeBot, makeNucleo } from './fixtures';

describe('penalización suave por energía', () => {
  it('no penaliza con energía >= 30', () => {
    expect(isLowEnergy(30)).toBe(false);
    expect(energyPowerFactor(100)).toBe(1);
    expect(energyPowerFactor(30)).toBe(1);
  });

  it('penaliza poder y tiempos con energía < 30', () => {
    expect(isLowEnergy(20)).toBe(true);
    // power * (0.7 + 0.3*20/100) = 0.76
    expect(energyPowerFactor(20)).toBeCloseTo(0.76, 5);
  });

  it('con energía baja, charge/cooldown se multiplican por 1.3 y baja el poder', () => {
    const bot = makeBot('x');
    const full = deriveEffectiveStats(bot, makeNucleo('n', { energy: 100 }));
    const low = deriveEffectiveStats(bot, makeNucleo('n', { energy: 20 }));

    const fullHead = full.actions.head!;
    const lowHead = low.actions.head!;

    expect(low.lowEnergy).toBe(true);
    expect(lowHead.charge).toBeCloseTo(fullHead.charge * LOW_ENERGY_TIME_MULT, 5);
    expect(lowHead.cooldown).toBeCloseTo(
      fullHead.cooldown * LOW_ENERGY_TIME_MULT,
      5,
    );
    expect(lowHead.power).toBeLessThan(fullHead.power);
  });
});

describe('derivación de stats efectivos', () => {
  it('las piernas aportan evasión y modifican charge/cooldown', () => {
    const base = deriveEffectiveStats(
      makeBot('x', { chargeMod: 0, cooldownMod: 0, evasion: 15 }),
      makeNucleo('n'),
    );
    const slow = deriveEffectiveStats(
      makeBot('x', { chargeMod: 15, cooldownMod: 15, evasion: 15 }),
      makeNucleo('n'),
    );
    expect(base.evasion).toBe(15);
    expect(slow.actions.head!.charge).toBeGreaterThan(
      base.actions.head!.charge,
    );
  });

  it('una pieza con hp 0 no produce acción efectiva', () => {
    const bot = makeBot('x', { leftArmHp: 0 });
    const stats = deriveEffectiveStats(bot, makeNucleo('n'));
    expect(stats.actions.leftArm).toBeUndefined();
    expect(stats.actions.head).toBeDefined();
  });

  it('copia las afinidades del núcleo sin mutar el original', () => {
    const nucleo = makeNucleo('n', { affinities: { aim: 77 } });
    const stats = deriveEffectiveStats(makeBot('x'), nucleo);
    stats.affinities.aim = 1;
    expect(nucleo.affinities.aim).toBe(77);
  });
});
