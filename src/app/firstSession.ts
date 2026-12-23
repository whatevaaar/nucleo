import type { SaveState } from '../shared';

/** Returning players and legacy saves with matches do not see the welcome copy. */
export function firstDuel(save: Pick<SaveState,'matches'|'arena'|'nucleos'>) {
  return !save.matches && !save.arena && !save.nucleos[0]?.life?.agency?.battleCount;
}
