// Fixtures deterministas para los tests de CRIANZA.
// NO forman parte de la API pública (no se exportan desde index.ts).

import type { Bot, Nucleo, Part, Slot } from '../shared';

const SKIN = {
  headIdx: 0,
  bodyIdx: 0,
  torsoIdx: 0,
  armsIdx: 0,
  legsIdx: 0,
  palette: 'Deep Sea',
};

export interface MakeNucleoOverrides {
  energy?: number;
  bond?: number;
  affinities?: Partial<Nucleo['affinities']>;
}

/** Núcleo estándar 'hatched' con afinidades moderadas. */
export function makeNucleo(o: MakeNucleoOverrides = {}): Nucleo {
  return {
    id: 'n1',
    name: 'Tester',
    seed: 1,
    temperament: 'balanced',
    affinities: {
      shoot: o.affinities?.shoot ?? 40,
      aim: o.affinities?.aim ?? 40,
      melee: o.affinities?.melee ?? 40,
      defense: o.affinities?.defense ?? 40,
    },
    bond: o.bond ?? 50,
    energy: o.energy ?? 100,
    stage: 'hatched',
    hatchAt: 0,
  };
}

/** Pieza accionable simple con hp/maxHp configurables. */
export function makePart(
  slot: Slot,
  maxHp: number,
  hp: number = maxHp,
): Part {
  const nonActionable = slot === 'legs' || slot === 'torso';
  return {
    id: `${slot}-part`,
    slot,
    name: `${slot}-part`,
    skin: SKIN,
    maxHp,
    hp,
    action: nonActionable
      ? undefined
      : { type: 'aim', power: 18, success: 85, charge: 2200, cooldown: 1800 },
    mobility:
      slot === 'legs'
        ? { evasion: 20, chargeMod: 0, cooldownMod: 0 }
        : undefined,
    armor: slot === 'torso' ? { armor: 10 } : undefined,
  };
}

/** Bot con las 5 piezas, hp dañado por defecto para probar reparación. */
export function makeBot(hpFraction = 0.5): Bot {
  const mk = (slot: Slot, maxHp: number): Part =>
    makePart(slot, maxHp, Math.round(maxHp * hpFraction));
  const parts: Record<Slot, Part> = {
    head: mk('head', 50),
    torso: mk('torso', 68),
    leftArm: mk('leftArm', 32),
    rightArm: mk('rightArm', 32),
    legs: mk('legs', 38),
  };
  return { id: 'b1', nucleoId: 'n1', name: 'Bot', tinpet: 'male', parts };
}
