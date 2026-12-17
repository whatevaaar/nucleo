// Fixtures deterministas para los tests del motor de combate.
// NO forman parte de la API pública (no se exportan desde index.ts).

import type {
  AttackType,
  Bot,
  Nucleo,
  Part,
  PartAction,
  PartArmor,
  PartMobility,
  Slot,
  Temperament,
} from '../shared';

const SKIN = {
  headIdx: 0,
  bodyIdx: 0,
  torsoIdx: 0,
  armsIdx: 0,
  legsIdx: 0,
  palette: 'Deep Sea',
};

function actionPart(
  id: string,
  slot: Slot,
  action: PartAction,
  hp: number,
): Part {
  return { id, slot, name: id, skin: SKIN, maxHp: hp, hp, action };
}

function legsPart(id: string, mobility: PartMobility, hp: number): Part {
  return { id, slot: 'legs', name: id, skin: SKIN, maxHp: hp, hp, mobility };
}

function torsoPart(id: string, armor: PartArmor, hp: number): Part {
  return { id, slot: 'torso', name: id, skin: SKIN, maxHp: hp, hp, armor };
}

export interface MakeBotOverrides {
  headHp?: number;
  torsoHp?: number;
  leftArmHp?: number;
  rightArmHp?: number;
  legsHp?: number;
  evasion?: number;
  chargeMod?: number;
  cooldownMod?: number;
  armor?: number;
}

/** Bot estándar con números base de la spec. */
export function makeBot(id: string, o: MakeBotOverrides = {}): Bot {
  const head: PartAction = {
    type: 'aim',
    power: 18,
    success: 85,
    charge: 2200,
    cooldown: 1800,
  };
  const shootArm: PartAction = {
    type: 'shoot',
    power: 14,
    success: 70,
    charge: 1400,
    cooldown: 1200,
  };
  const meleeArm: PartAction = {
    type: 'melee',
    power: 26,
    success: 55,
    charge: 1800,
    cooldown: 2000,
  };
  const mobility: PartMobility = {
    evasion: o.evasion ?? 20,
    chargeMod: o.chargeMod ?? 0,
    cooldownMod: o.cooldownMod ?? 0,
  };
  const armor: PartArmor = { armor: o.armor ?? 10 };
  const parts: Record<Slot, Part> = {
    head: actionPart(`${id}-head`, 'head', head, o.headHp ?? 50),
    torso: torsoPart(`${id}-torso`, armor, o.torsoHp ?? 68),
    leftArm: actionPart(`${id}-la`, 'leftArm', shootArm, o.leftArmHp ?? 32),
    rightArm: actionPart(`${id}-ra`, 'rightArm', meleeArm, o.rightArmHp ?? 32),
    legs: legsPart(`${id}-legs`, mobility, o.legsHp ?? 38),
  };
  return { id, nucleoId: `${id}-nucleo`, name: id, tinpet: 'male', parts };
}

export interface MakeNucleoOverrides {
  temperament?: Temperament;
  bond?: number;
  energy?: number;
  affinities?: Partial<Record<AttackType | 'defense', number>>;
  seed?: number;
}

/** Núcleo estándar con afinidades moderadas. */
export function makeNucleo(id: string, o: MakeNucleoOverrides = {}): Nucleo {
  return {
    id,
    name: id,
    seed: o.seed ?? 1,
    temperament: o.temperament ?? 'balanced',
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
