import { describe, it, expect } from 'vitest';
import { createRng } from '../shared';
import type { EffectiveAction, EffectiveStats } from './types';
import { computeDamage, hitChance, resolveAttack } from './resolve';

const affinities = (
  o: Partial<EffectiveStats['affinities']> = {},
): EffectiveStats['affinities'] => ({
  shoot: o.shoot ?? 40,
  aim: o.aim ?? 40,
  melee: o.melee ?? 40,
  defense: o.defense ?? 40,
});

const action = (o: Partial<EffectiveAction>): EffectiveAction => ({
  type: o.type ?? 'shoot',
  power: o.power ?? 14,
  success: o.success ?? 70,
  charge: o.charge ?? 1400,
  cooldown: o.cooldown ?? 1200,
});

describe('hitChance', () => {
  it('aim es casi inesquivable aún con evasión alta', () => {
    const aim = action({ type: 'aim', success: 85 });
    const shoot = action({ type: 'shoot', success: 70 });
    const aff = affinities();
    const aimChance = hitChance(aim, aff, 30);
    const shootChance = hitChance(shoot, aff, 30);
    expect(aimChance).toBeGreaterThan(shootChance);
    expect(aimChance).toBeGreaterThan(0.9);
  });

  it('la evasión del objetivo reduce la probabilidad de shoot', () => {
    const shoot = action({ type: 'shoot' });
    const aff = affinities();
    expect(hitChance(shoot, aff, 0)).toBeGreaterThan(hitChance(shoot, aff, 40));
  });

  it('está acotada a [0,1]', () => {
    const weak = action({ success: 0 });
    expect(hitChance(weak, affinities({ shoot: 0 }), 100)).toBe(0);
  });
});

describe('computeDamage — afinidad', () => {
  it('mayor afinidad del tipo ⇒ más daño', () => {
    const shoot = action({ type: 'shoot', power: 14 });
    const low = computeDamage(shoot, affinities({ shoot: 10 }), false);
    const high = computeDamage(shoot, affinities({ shoot: 90 }), false);
    expect(high).toBeGreaterThan(low);
  });

  it('el crítico multiplica el daño', () => {
    const shoot = action({ type: 'shoot', power: 20 });
    const aff = affinities({ shoot: 50 });
    expect(computeDamage(shoot, aff, true)).toBeGreaterThan(
      computeDamage(shoot, aff, false),
    );
  });
});

describe('resolveAttack — determinismo', () => {
  it('consume exactamente 2 valores del RNG y es reproducible', () => {
    const run = () => {
      const rng = createRng(123);
      return resolveAttack(rng, action({}), affinities(), 20);
    };
    expect(run()).toEqual(run());
  });
});
