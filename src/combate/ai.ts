// IA del oponente: determinista (usa el RNG seedeado), parametrizada por
// `temperament` y modulada por `bond`. Decide QUÉ parte propia accionar y
// QUÉ pieza enemiga apuntar. No muta estado: devuelve una intención.

import type { Rng } from '../shared';
import { intRange } from '../shared';
import type { Slot } from '../shared';
import type {
  ActionableSlot,
  AttackInput,
  FighterState,
  Side,
} from './types';

/** Slots objetivo preferidos según el temperamento. */
const TARGET_PRIORITY: Record<FighterState['temperament'], Slot[]> = {
  // Agresivo: va directo a la cabeza (victoria rápida).
  aggressive: ['head', 'rightArm', 'leftArm', 'torso', 'legs'],
  // Defensivo: desarma primero (brazos), deja la cabeza para el final.
  defensive: ['rightArm', 'leftArm', 'legs', 'torso', 'head'],
  // Balanceado: neutraliza ofensiva y luego remata.
  balanced: ['rightArm', 'head', 'leftArm', 'torso', 'legs'],
  // Errático: el orden lo decide el RNG (ver pickTargetErratic).
  erratic: ['head', 'rightArm', 'leftArm', 'torso', 'legs'],
};

/** Todas las piezas en orden estable (para tiradas de objetivo del errático). */
const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/**
 * Probabilidad de que el errático ignore su prioridad y apunte al azar.
 * `bond` alto lo "enfoca": baja el ruido (jugar con el núcleo lo centra).
 */
function erraticNoise(bond: number): number {
  // bond 0 ⇒ 0.9 de ruido; bond 100 ⇒ 0.3. Lineal.
  return 0.9 - 0.6 * (bond / 100);
}

/** Primera pieza viva (no rota) según una lista de prioridad. */
function firstAlive(enemy: FighterState, priority: Slot[]): Slot | undefined {
  for (const slot of priority) {
    if (!enemy.pieces[slot].broken) return slot;
  }
  return undefined;
}

/** Elige la pieza enemiga a apuntar según temperamento + bond. */
export function pickTarget(
  rng: Rng,
  self: FighterState,
  enemy: FighterState,
): Slot | undefined {
  const priority = TARGET_PRIORITY[self.temperament];

  if (self.temperament === 'erratic') {
    const noise = erraticNoise(self.bond);
    if (rng() < noise) {
      // Tira entre las piezas vivas uniformemente.
      const alive = ALL_SLOTS.filter((s) => !enemy.pieces[s].broken);
      if (alive.length === 0) return undefined;
      return alive[intRange(rng, 0, alive.length - 1)];
    }
    return firstAlive(enemy, priority);
  }

  // Los demás temperamentos: siguen su prioridad de forma estable, pero el
  // bond alto da una pequeña probabilidad de "leer" al rival y saltar a la
  // cabeza si ya está expuesta (brazos rotos).
  const armsDown =
    enemy.pieces.leftArm.broken && enemy.pieces.rightArm.broken;
  if (armsDown && !enemy.pieces.head.broken) {
    const focus = 0.3 + 0.5 * (self.bond / 100);
    if (rng() < focus) return 'head';
  }
  return firstAlive(enemy, priority);
}

/**
 * Elige qué parte propia accionar entre las disponibles (en IDLE, no rotas,
 * con acción). Devuelve undefined si no hay ninguna lista.
 * El sesgo por temperamento prioriza qué arma preferir.
 */
export function pickPart(
  rng: Rng,
  self: FighterState,
  available: ActionableSlot[],
): ActionableSlot | undefined {
  if (available.length === 0) return undefined;
  if (available.length === 1) return available[0];

  // Preferencias de arma por temperamento (melee=pega duro, aim=head, etc.).
  // Mapeamos por el tipo de acción efectiva.
  const score = (slot: ActionableSlot): number => {
    const action = self.stats.actions[slot];
    if (!action) return -1;
    switch (self.temperament) {
      case 'aggressive':
        // Prefiere el mayor poder.
        return action.power;
      case 'defensive':
        // Prefiere la mayor precisión (golpe seguro).
        return action.success;
      case 'balanced':
        // Equilibra poder y precisión.
        return action.power * 0.5 + action.success * 0.5;
      case 'erratic':
        // Elección ruidosa.
        return rng();
    }
  };

  let best = available[0];
  let bestScore = score(best);
  for (let i = 1; i < available.length; i += 1) {
    const s = score(available[i]);
    if (s > bestScore) {
      best = available[i];
      bestScore = s;
    }
  }
  return best;
}

/**
 * Decide la acción completa de la IA: parte propia + pieza objetivo + tipo.
 * `available` son las partes propias listas para accionar (IDLE, no rotas).
 * Devuelve un AttackInput o null si no hay jugada posible este instante.
 */
export function decideAction(
  rng: Rng,
  self: FighterState,
  enemy: FighterState,
  available: ActionableSlot[],
): AttackInput | null {
  const part = pickPart(rng, self, available);
  if (!part) return null;
  const target = pickTarget(rng, self, enemy);
  if (!target) return null;
  const action = self.stats.actions[part];
  if (!action) return null;
  return {
    kind: 'attack',
    side: self.side as Side,
    part,
    type: action.type,
    target,
  };
}
