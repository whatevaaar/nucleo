import type { Slot } from '../../../shared';

export const SLOT_LABEL: Record<Slot, string> = {
  head: 'Cabeza',
  torso: 'Torso',
  leftArm: 'Brazo izq.',
  rightArm: 'Brazo der.',
  legs: 'Piernas',
};

export function origin(slot: Slot | 'core') {
  return slot === 'core' ? 'Núcleo' : SLOT_LABEL[slot];
}
