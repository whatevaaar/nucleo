import type { DuelState } from './types';
import type { Slot } from '../shared';

export const GUARD_REDUCTION = 16;
export const supports: Record<string, Slot> = {
  chatarra: 'rightArm',
  puno: 'leftArm',
  fantasma: 'legs',
};
export function supportName(id: string) {
  switch (supports[id]) {
    case 'leftArm':
      return 'Brazo izq.';
    case 'rightArm':
      return 'Brazo der.';
    case 'legs':
      return 'Piernas';
    default:
      return '';
  }
}
export function guardSource(s: DuelState) {
  const slot = supports[s.aiPattern.id];
  if (
    !slot ||
    s.round % 2 !== 0 ||
    s.phase !== 'playerAction' ||
    s.b.overheatedThisRound ||
    s.b.immobilized ||
    s.b.pieces[slot].broken ||
    s.b.pieces[slot].disabledTtl ||
    s.guardRound === s.round
  )
    return;
  return slot;
}
