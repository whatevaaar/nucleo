// Acciones de cuidado: feed/train/play. Suben el stat correcto, respetan clamp
// e inmutabilidad, y train consume energía.

import { describe, expect, it } from 'vitest';
import { feed, play, train } from './actions';
import {
  FEED_AMOUNT,
  PLAY_BOND_GAIN,
  TRAIN_AFFINITY_GAIN,
  TRAIN_ENERGY_COST,
} from './constants';
import { makeNucleo } from './fixtures';

describe('feed', () => {
  it('sube energy en FEED_AMOUNT por defecto', () => {
    const n = makeNucleo({ energy: 40 });
    expect(feed(n).energy).toBe(40 + FEED_AMOUNT);
  });

  it('acepta un amount explícito', () => {
    const n = makeNucleo({ energy: 40 });
    expect(feed(n, 5).energy).toBe(45);
  });

  it('clampea a 100', () => {
    const n = makeNucleo({ energy: 90 });
    expect(feed(n, 50).energy).toBe(100);
  });

  it('no muta el input', () => {
    const n = makeNucleo({ energy: 40 });
    feed(n);
    expect(n.energy).toBe(40);
  });
});

describe('train', () => {
  it('sube la afinidad correcta y baja energy', () => {
    const n = makeNucleo({ energy: 100, affinities: { shoot: 40 } });
    const t = train(n, 'shoot');
    expect(t.affinities.shoot).toBe(40 + TRAIN_AFFINITY_GAIN);
    expect(t.energy).toBe(100 - TRAIN_ENERGY_COST);
  });

  it('solo toca la afinidad entrenada', () => {
    const n = makeNucleo({ affinities: { shoot: 40, aim: 40, melee: 40 } });
    const t = train(n, 'melee');
    expect(t.affinities.melee).toBe(40 + TRAIN_AFFINITY_GAIN);
    expect(t.affinities.shoot).toBe(40);
    expect(t.affinities.aim).toBe(40);
  });

  it('acepta gain y cost explícitos', () => {
    const n = makeNucleo({ energy: 50, affinities: { aim: 20 } });
    const t = train(n, 'aim', 12, 7);
    expect(t.affinities.aim).toBe(32);
    expect(t.energy).toBe(43);
  });

  it('clampea energy a 0 si el costo excede lo disponible', () => {
    const n = makeNucleo({ energy: 5 });
    expect(train(n, 'shoot').energy).toBe(0);
  });

  it('no muta el input ni su objeto affinities', () => {
    const n = makeNucleo({ energy: 100, affinities: { shoot: 40 } });
    const t = train(n, 'shoot');
    expect(t).not.toBe(n);
    expect(t.affinities).not.toBe(n.affinities);
    expect(n.energy).toBe(100);
    expect(n.affinities.shoot).toBe(40);
  });
});

describe('play', () => {
  it('sube bond en PLAY_BOND_GAIN por defecto', () => {
    const n = makeNucleo({ bond: 50 });
    expect(play(n).bond).toBe(50 + PLAY_BOND_GAIN);
  });

  it('clampea a 100', () => {
    const n = makeNucleo({ bond: 98 });
    expect(play(n, 10).bond).toBe(100);
  });

  it('no muta el input', () => {
    const n = makeNucleo({ bond: 50 });
    play(n);
    expect(n.bond).toBe(50);
  });
});
