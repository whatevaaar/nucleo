// Test de ACOPLE (acople suave): crianza solo cambia el VALOR de energy; la
// penalización energy→stats la calcula combate/ (deriveEffectiveStats). Crianza
// NO reimplementa la fórmula. Demuestra que un núcleo con energy baja rinde
// menos que el mismo tras `feed`, pasando ambos por el motor de combate.

import { describe, expect, it } from 'vitest';
import { deriveEffectiveStats, LOW_ENERGY_THRESHOLD } from '../combate';
import { feed } from './actions';
import { makeBot, makeNucleo } from './fixtures';

describe('acople crianza <-> combate', () => {
  it('feed sobre un núcleo con energy baja sube el power efectivo en combate', () => {
    const bot = makeBot(1); // piezas a tope para que la acción exista
    const starved = makeNucleo({ energy: 10 }); // por debajo del umbral
    const fed = feed(starved, 90); // sube a 100 (sin penalización)

    // Sanidad: el fixture arranca por debajo del umbral y feed lo saca de él.
    expect(starved.energy).toBeLessThan(LOW_ENERGY_THRESHOLD);
    expect(fed.energy).toBeGreaterThanOrEqual(LOW_ENERGY_THRESHOLD);

    const weak = deriveEffectiveStats(bot, starved);
    const strong = deriveEffectiveStats(bot, fed);

    const weakHead = weak.actions.head;
    const strongHead = strong.actions.head;
    expect(weakHead).toBeDefined();
    expect(strongHead).toBeDefined();

    // El power efectivo es MENOR con energy baja; mayor tras alimentar.
    expect(weakHead!.power).toBeLessThan(strongHead!.power);
    // Y la carga es más lenta bajo penalización.
    expect(weakHead!.charge).toBeGreaterThan(strongHead!.charge);
    // combate marca la bandera de energía baja solo en el hambriento.
    expect(weak.lowEnergy).toBe(true);
    expect(strong.lowEnergy).toBe(false);
  });
});
