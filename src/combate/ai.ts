// IA del oponente (combate por turnos): determinista (usa el RNG seedeado),
// parametrizada por `temperament` y modulada por `bond`. Decide QUÉ habilidad
// activar y QUÉ pieza enemiga apuntar DENTRO de un turno. No muta estado: devuelve
// una intención (CombatInput). El motor la llama en bucle mientras queden Cycles.
//
// Orden de consumo del RNG (CONGELADO, clave del determinismo):
//   1) si el errático elige objetivo al azar: 1 tirada (ruido) + 1 tirada (índice).
//   2) desempate de arma del errático: pickAbility usa 1 tirada por candidato.
//   3) "foco" por bond cuando los brazos enemigos caen: 1 tirada.
// El motor resuelve cada ataque (hit+crit) DESPUÉS, fuera de la IA.

import type { Rng } from '../shared';
import { intRange } from '../shared';
import type { Slot } from '../shared';
import { canUseAbility } from './abilities';
import type { CombatInput, FighterState } from './types';

/** Slots objetivo preferidos según el temperamento. */
const TARGET_PRIORITY: Record<FighterState['temperament'], Slot[]> = {
  aggressive: ['head', 'rightArm', 'leftArm', 'torso', 'legs'],
  defensive: ['rightArm', 'leftArm', 'legs', 'torso', 'head'],
  balanced: ['rightArm', 'head', 'leftArm', 'torso', 'legs'],
  erratic: ['head', 'rightArm', 'leftArm', 'torso', 'legs'],
};

/** Todas las piezas en orden estable (para tiradas de objetivo del errático). */
const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];
/** Slots con habilidad ofensiva, en orden estable. */
const OFFENSIVE_SLOTS: readonly Slot[] = ['head', 'leftArm', 'rightArm'];

/** Ruido del errático; `bond` alto lo "enfoca" (baja el ruido). */
function erraticNoise(bond: number): number {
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
      const alive = ALL_SLOTS.filter((s) => !enemy.pieces[s].broken);
      if (alive.length === 0) return undefined;
      return alive[intRange(rng, 0, alive.length - 1)];
    }
    return firstAlive(enemy, priority);
  }

  const armsDown = enemy.pieces.leftArm.broken && enemy.pieces.rightArm.broken;
  if (armsDown && !enemy.pieces.head.broken) {
    const focus = 0.3 + 0.5 * (self.bond / 100);
    if (rng() < focus) return 'head';
  }
  return firstAlive(enemy, priority);
}

/**
 * Elige QUÉ habilidad ofensiva usar entre las usables (no rota, sin cooldown,
 * con Cycles suficientes). Devuelve el slot o undefined si ninguna es usable.
 */
export function pickAbility(
  rng: Rng,
  self: FighterState,
  cyclesLeft: number,
): Slot | undefined {
  const usable = OFFENSIVE_SLOTS.filter((slot) =>
    canUseAbility(self, slot, cyclesLeft),
  );
  if (usable.length === 0) return undefined;
  if (usable.length === 1) return usable[0];

  const score = (slot: Slot): number => {
    const action = self.stats.actions[slot as 'head' | 'leftArm' | 'rightArm'];
    if (!action) return -1;
    switch (self.temperament) {
      case 'aggressive':
        return action.power;
      case 'defensive':
        return action.success;
      case 'balanced':
        return action.power * 0.5 + action.success * 0.5;
      case 'erratic':
        return rng();
    }
  };

  let best = usable[0];
  let bestScore = score(best);
  for (let i = 1; i < usable.length; i += 1) {
    const s = score(usable[i]);
    if (s > bestScore) {
      best = usable[i];
      bestScore = s;
    }
  }
  return best;
}

/**
 * Decide la SIGUIENTE acción de la IA en su turno: liberar Overclock si está
 * lista (defensivos/balanceados la aprovechan antes), o usar la mejor habilidad
 * ofensiva contra el objetivo preferido. Devuelve null si no hay jugada (⇒ fin de
 * turno). El motor la llama repetidamente mientras queden Cycles.
 */
export function decideTurn(
  rng: Rng,
  self: FighterState,
  enemy: FighterState,
  cyclesLeft: number,
): CombatInput | null {
  // Libera Overclock en cuanto esté llena (control agresivo del tempo).
  if (self.overclock >= 100 && !enemy.defeated) {
    return { kind: 'overclock', side: self.side };
  }

  const slot = pickAbility(rng, self, cyclesLeft);
  if (!slot) return null;
  const target = pickTarget(rng, self, enemy);
  if (!target) return null;
  return { kind: 'ability', side: self.side, slot, target };
}
