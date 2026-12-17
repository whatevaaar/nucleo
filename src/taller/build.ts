// Build-a-bot: ensambla un Bot a partir de un Nucleo + 4 piezas, con validación.
// El Bot resultante es consumible TAL CUAL por simulateBattle de combate/
// (cumple el contrato de shared.Bot: parts con los 4 slots correctos).

import type { Bot, Nucleo, Part, Slot } from '../shared';

/** Los 4 slots requeridos, en orden estable. */
export const REQUIRED_SLOTS: readonly Slot[] = [
  'head',
  'leftArm',
  'rightArm',
  'legs',
];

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
}

/**
 * Valida que `parts` tenga exactamente los 4 slots y que cada pieza corresponda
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
  // accionables (head/brazos) deben tener `action`; las piernas, `mobility`.
  for (const slot of ['head', 'leftArm', 'rightArm'] as const) {
    if (!parts[slot]?.action) {
      throw new BuildBotError(`la pieza del slot "${slot}" no tiene acción`);
    }
  }
  if (!parts.legs?.mobility) {
    throw new BuildBotError('la pieza del slot "legs" no tiene mobility');
  }
}

/**
 * Ensambla un Bot validado a partir de un Nucleo y un set de 4 piezas.
 *
 * Validaciones (lanzan BuildBotError):
 *   - deben estar los 4 slots (head/leftArm/rightArm/legs),
 *   - cada Part debe corresponder a su slot,
 *   - las accionables deben tener acción; las piernas, mobility.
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
    parts: assembled,
  };
}
