// Build-a-bot: ensambla un Bot a partir de un Nucleo + 5 piezas, con validación.
// El Bot resultante es consumible TAL CUAL por simulateBattle de combate/
// (cumple el contrato de shared.Bot: parts con los 5 slots correctos + tinpet).

import type { Bot, Nucleo, Part, Slot, Tinpet } from '../shared';

/** Los 5 slots requeridos, en orden estable. */
export const REQUIRED_SLOTS: readonly Slot[] = [
  'head',
  'torso',
  'leftArm',
  'rightArm',
  'legs',
];

/** Tinpet por defecto cuando el caller no especifica uno. */
export const DEFAULT_TINPET: Tinpet = 'male';

/** Error de validación del ensamblado, con el detalle de qué falló. */
export class BuildBotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BuildBotError';
  }
}

/** Opciones de ensamblado. */
export interface BuildBotOptions {
  /** Id explícito del bot. Por defecto se deriva del nucleoId. */
  id?: string;
  /** Chasis base del bot. Por defecto DEFAULT_TINPET. */
  tinpet?: Tinpet;
}

/**
 * Valida que `parts` tenga exactamente los 5 slots y que cada pieza corresponda
 * a su slot. Lanza BuildBotError con mensaje claro ante el primer fallo.
 */
function validateParts(parts: Partial<Record<Slot, Part>>): asserts parts is Record<Slot, Part> {
  for (const slot of REQUIRED_SLOTS) {
    const part = parts[slot];
    if (!part) {
      throw new BuildBotError(`falta la pieza del slot "${slot}"`);
    }
    if (part.slot !== slot) {
      throw new BuildBotError(
        `la pieza "${part.id}" es de slot "${part.slot}" pero se colocó en "${slot}"`,
      );
    }
  }
  // Coherencia interna de cada pieza con lo que espera el combate:
  // accionables (head/brazos) deben tener `action`; las piernas, `mobility`;
  // el torso, `armor` (núcleo defensivo, no accionable).
  for (const slot of ['head', 'leftArm', 'rightArm'] as const) {
    if (!parts[slot]?.action) {
      throw new BuildBotError(`la pieza del slot "${slot}" no tiene acción`);
    }
  }
  if (!parts.legs?.mobility) {
    throw new BuildBotError('la pieza del slot "legs" no tiene mobility');
  }
  if (!parts.torso?.armor) {
    throw new BuildBotError('la pieza del slot "torso" no tiene armor');
  }
}

/**
 * Ensambla un Bot validado a partir de un Nucleo y un set de 5 piezas.
 *
 * Validaciones (lanzan BuildBotError):
 *   - deben estar los 5 slots (head/torso/leftArm/rightArm/legs),
 *   - cada Part debe corresponder a su slot,
 *   - las accionables deben tener acción; las piernas, mobility; el torso, armor.
 *
 * @param nucleo Núcleo que da identidad al bot (se referencia por nucleoId).
 * @param parts  Mapa slot ⇒ Part.
 * @param name   Nombre opcional; por defecto deriva del núcleo.
 */
export function buildBot(
  nucleo: Nucleo,
  parts: Partial<Record<Slot, Part>>,
  name?: string,
  options: BuildBotOptions = {},
): Bot {
  validateParts(parts);

  const id = options.id ?? `bot-${nucleo.id}`;
  // Copia por slot en orden estable para no compartir referencias con el inventario.
  const assembled = {} as Record<Slot, Part>;
  for (const slot of REQUIRED_SLOTS) {
    assembled[slot] = parts[slot];
  }

  return {
    id,
    nucleoId: nucleo.id,
    name: name ?? `${nucleo.name} Bot`,
    tinpet: options.tinpet ?? DEFAULT_TINPET,
    parts: assembled,
  };
}
