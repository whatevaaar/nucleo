import type { SaveState } from '../shared';

/** Returning players and legacy saves with matches do not see the welcome copy. */
export function firstDuel(save: Pick<SaveState,'matches'|'arena'|'nucleos'>) {
  return !save.matches && !save.arena && !save.nucleos[0]?.life?.agency?.battleCount;
}

/** No workshop before the first sparring session or real combat. Legacy profiles stay open. */
export function workshopLocked(save:SaveState) {
  return !!save.nucleos[0]?.medal && firstDuel(save) && !save.tutorialCompleted;
}
