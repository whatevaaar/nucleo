// Build-a-bot: validación de slots y correspondencia pieza⇄slot.

import { describe, expect, it } from 'vitest';
import type { Part, Slot } from '../shared';
import { createNucleo } from '../nucleo';
import { buildBot, BuildBotError, REQUIRED_SLOTS } from './build';
import { createPart } from './part';

/** Set completo y correcto de 5 piezas a partir de una seed. */
function fullParts(seed: number): Record<Slot, Part> {
  return {
    head: createPart(seed, 'head'),
    torso: createPart(seed, 'torso'),
    leftArm: createPart(seed, 'leftArm'),
    rightArm: createPart(seed, 'rightArm'),
    legs: createPart(seed, 'legs'),
  };
}

describe('buildBot', () => {
  it('acepta un set completo correcto y produce un Bot válido', () => {
    const nucleo = createNucleo(1);
    const bot = buildBot(nucleo, fullParts(1), 'Tester');
    expect(bot.nucleoId).toBe(nucleo.id);
    expect(bot.name).toBe('Tester');
    for (const slot of REQUIRED_SLOTS) {
      expect(bot.parts[slot]).toBeDefined();
      expect(bot.parts[slot].slot).toBe(slot);
    }
  });

  it('deriva un nombre si no se da', () => {
    const nucleo = createNucleo(1, 'Rusty');
    const bot = buildBot(nucleo, fullParts(1));
    expect(bot.name).toContain('Rusty');
  });

  it('rechaza si falta un slot', () => {
    const nucleo = createNucleo(1);
    const parts = fullParts(1);
    // @ts-expect-error — forzamos un set incompleto para probar la validación.
    delete parts.legs;
    expect(() => buildBot(nucleo, parts)).toThrow(BuildBotError);
    expect(() => buildBot(nucleo, parts)).toThrow(/legs/);
  });

  it('rechaza una pieza en el slot equivocado', () => {
    const nucleo = createNucleo(1);
    const parts = fullParts(1);
    // Colocamos una cabeza en el slot de piernas.
    const wrong = { ...parts, legs: createPart(1, 'head') };
    expect(() => buildBot(nucleo, wrong)).toThrow(BuildBotError);
  });

  it('no comparte referencias de parts con la entrada', () => {
    const nucleo = createNucleo(1);
    const parts = fullParts(1);
    const bot = buildBot(nucleo, parts);
    // El objeto parts del bot es distinto del literal pasado.
    expect(bot.parts).not.toBe(parts);
  });
});
