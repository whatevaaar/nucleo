// Mutadores: clampean a [0, 100] y son inmutables (no mutan el input).

import { describe, expect, it } from 'vitest';
import { createNucleo } from './birth';
import {
  withAffinity,
  withBond,
  withEnergy,
  withStage,
} from './mutators';

const base = createNucleo(777);

describe('withEnergy', () => {
  it('fija el valor dentro de rango', () => {
    expect(withEnergy(base, 55).energy).toBe(55);
  });

  it('clampea por arriba y por abajo', () => {
    expect(withEnergy(base, 150).energy).toBe(100);
    expect(withEnergy(base, -20).energy).toBe(0);
  });

  it('no muta el input', () => {
    const before = base.energy;
    const next = withEnergy(base, 3);
    expect(next).not.toBe(base);
    expect(base.energy).toBe(before);
  });
});

describe('withBond', () => {
  it('fija y clampea', () => {
    expect(withBond(base, 42).bond).toBe(42);
    expect(withBond(base, 999).bond).toBe(100);
    expect(withBond(base, -5).bond).toBe(0);
  });

  it('no muta el input', () => {
    const before = base.bond;
    withBond(base, 90);
    expect(base.bond).toBe(before);
  });
});

describe('withAffinity', () => {
  it('aplica delta positivo y negativo', () => {
    const n = withAffinity(base, 'shoot', 5);
    expect(n.affinities.shoot).toBe(base.affinities.shoot + 5);
    const m = withAffinity(base, 'shoot', -5);
    expect(m.affinities.shoot).toBe(base.affinities.shoot - 5);
  });

  it('clampea la afinidad resultante a [0, 100]', () => {
    expect(withAffinity(base, 'aim', 1000).affinities.aim).toBe(100);
    expect(withAffinity(base, 'aim', -1000).affinities.aim).toBe(0);
  });

  it('no muta el núcleo ni su objeto affinities', () => {
    const beforeShoot = base.affinities.shoot;
    const next = withAffinity(base, 'shoot', 10);
    expect(next.affinities).not.toBe(base.affinities);
    expect(base.affinities.shoot).toBe(beforeShoot);
  });

  it('solo cambia la afinidad apuntada', () => {
    const next = withAffinity(base, 'melee', 7);
    expect(next.affinities.shoot).toBe(base.affinities.shoot);
    expect(next.affinities.aim).toBe(base.affinities.aim);
    expect(next.affinities.defense).toBe(base.affinities.defense);
  });
});

describe('withStage', () => {
  it('fija el stage sin tocar lo demás', () => {
    const egg = withStage(base, 'egg');
    const hatched = withStage(base, 'hatched');
    expect(egg.stage).toBe('egg');
    expect(hatched.stage).toBe('hatched');
    expect(hatched.seed).toBe(base.seed);
  });

  it('no muta el input', () => {
    const before = base.stage;
    withStage(base, 'hatching');
    expect(base.stage).toBe(before);
  });
});
