// dueloDisplay.ts — Puente VISUAL entre el duelo por cartas (duelo/) y el
// compositor de bots (render/drawBot, que dibuja un `Bot` del dominio shared).
//
// El motor de duelo trabaja con PieceModel (cartas/HP); el render necesita un
// `Bot` con piezas con `skin`. Aquí derivamos un Bot de PRESENTACIÓN a partir de
// un armado (Loadout) + una identidad (seed del núcleo → paleta/skin). No participa
// en las reglas: solo da cuerpo y color. La identidad audiovisual persistente del
// núcleo (F1) se compone encima de esto.

import type { Bot, Part, PartAction, Slot, Tinpet } from '../shared';
import type { Fighter, Loadout, PieceModel } from '../duelo';
import { generateSkin } from '../taller';

/** Tipo de ataque "visual" por modelo de pieza (elige silueta del brazo/cabeza). */
const VISUAL_TYPE: Record<string, PartAction['type']> = {
  // Brazos a distancia / emisores → cañón.
  'blaster-mki': 'shoot',
  lanzallamas: 'shoot',
  interceptor: 'shoot',
  lanzador: 'shoot',
  // Brazos cuerpo a cuerpo → garra/hoja.
  hoja: 'melee',
  'martillo-hidraulico': 'melee',
  // Cabezas → visor de puntería.
  'optica-scout': 'aim',
  'visor-guerra': 'aim',
};

/** Acción "visual" mínima para que drawBot elija la silueta correcta del brazo. */
function visualAction(model: PieceModel): PartAction | undefined {
  const type = VISUAL_TYPE[model.id];
  if (!type) return undefined;
  return { type, power: 0, success: 0, charge: 0, cooldown: 0 };
}

/** Construye una Part de PRESENTACIÓN para un slot. */
function displayPart(model: PieceModel, slot: Slot, hp: number, skin: Part['skin']): Part {
  const base: Part = {
    id: `${model.id}@${slot}`,
    slot,
    name: model.name,
    skin,
    maxHp: model.maxHp,
    hp,
  };
  if (slot === 'legs') {
    return { ...base, mobility: { evasion: 0, chargeMod: 0, cooldownMod: 0 } };
  }
  if (slot === 'torso') {
    return { ...base, armor: { armor: model.armor } };
  }
  const action = visualAction(model);
  return action ? { ...base, action } : base;
}

/**
 * Deriva un Bot de presentación de un armado + identidad. `seed` define paleta y
 * variantes (misma identidad ⇒ mismo aspecto). `hp` opcional refleja daño en vivo.
 */
export function displayBot(
  loadout: Loadout,
  seed: number,
  identity: { botId: string; nucleoId: string; name: string; tinpet?: Tinpet },
  hp?: Partial<Record<Slot, number>>,
): Bot {
  const skin = generateSkin(seed);
  const slots: Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];
  const parts = {} as Record<Slot, Part>;
  for (const slot of slots) {
    const model = loadout[slot];
    const live = hp?.[slot] ?? model.maxHp;
    parts[slot] = displayPart(model, slot, live, skin);
  }
  return {
    id: identity.botId,
    nucleoId: identity.nucleoId,
    name: identity.name,
    tinpet: identity.tinpet ?? (seed % 2 === 0 ? 'male' : 'female'),
    parts,
  };
}

/** HP en vivo por slot de un Fighter (para refrescar el bot de presentación). */
export function fighterHp(fighter: Fighter): Record<Slot, number> {
  const slots: Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];
  const out = {} as Record<Slot, number>;
  for (const s of slots) out[s] = fighter.pieces[s].hp;
  return out;
}
