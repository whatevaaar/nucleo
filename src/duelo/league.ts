import { CHATARRA_NOVATA, PUNO_DE_HIERRO, FANTASMA_GRIS, type RivalDef } from './rivals';
import { pieceModel } from './pieces';
import { DUEL_SLOTS } from './setup';
import type { DuelState } from './types';

export interface League {
  route?: import('./routes').Route;
  wins: 0 | 1 | 2 | 3;
  losses: number;
  titles: number;
  unbeaten: number;
  ritual?: {title:number; kind:'echo'|'hold'};
  adaptation?: 'arms' | 'head';
  lastSet?: string;
  changes: number;
  setback?: 'loss' | 'quit' | 'draw';
}

export const opening: League = { wins: 0, losses: 0, titles: 0, unbeaten: 0, changes: 0 };
export const venues = ['El tianguis', 'El viaducto', 'Las azoteas'];
const ids = ['liga-remache', 'liga-yunque', 'liga-final'];

export function inLeague(duel?: DuelState) {
  return !!duel && ids.includes(duel.b.botId);
}

// Remache conserva el refuerzo de la final al cambiar la pieza del taller.
const reinforced = FANTASMA_GRIS.models.head;

export function opponent(league: League): RivalDef {
  if (league.wins === 0) return {
    ...CHATARRA_NOVATA, id: ids[0], name: 'Remache',
    teaches: 'El misil busca tus armas; al desarmarte apunta a la cabeza.',
  };
  if (league.wins === 1) return {
    ...PUNO_DE_HIERRO, id: ids[1], name: 'Yunque',
    models: { ...PUNO_DE_HIERRO.models, head: pieceModel('Escarabajo-head') },
    pattern: { ...PUNO_DE_HIERRO.pattern, focus: 'head' },
    teaches: 'Yunque alterna guardia y martillazos. En rondas pares carga el doble martillo contra tu blindaje.',
  };
  if (league.adaptation === 'arms') return {
    ...FANTASMA_GRIS, id: ids[2], name: 'Remache',
    models: { ...FANTASMA_GRIS.models, legs: pieceModel('piernas-aracnidas') },
    teaches: 'Rastro térmico · Con 30 o más de calor, Remache carga una carta y energía extra y apunta al reactor.',
  };
  return {
    ...PUNO_DE_HIERRO, id: ids[2], name: 'Remache',
    models: { ...PUNO_DE_HIERRO.models, head: reinforced,
      rightArm: CHATARRA_NOVATA.models.rightArm },
    pattern: { ...PUNO_DE_HIERRO.pattern, prefer: ['misil', 'aplastar', 'perforante'] },
    teaches: 'Coraza frontal · +6 de escudo en la cabeza en rondas impares. Daña el brazo izquierdo para quitar la coraza y marcar la cabeza.',
  };
}

export function enterLeague(previous: League, duel: DuelState): League {
  const run = previous.wins === 3
    ? { ...opening, titles: previous.titles, unbeaten: previous.unbeaten, ritual: previous.ritual }
    : previous;
  const lastSet = DUEL_SLOTS.map(slot => duel.a.pieces[slot].modelId).join('|');
  const changed = run.lastSet !== undefined && run.lastSet !== lastSet;
  return { ...run, lastSet, changes: run.changes + Number(changed) };
}

export function finishLeague(league: League, duel: DuelState): League {
  if (duel.draw) return { ...league, setback: 'draw' };
  if (duel.winner !== 'a') return { ...league, losses: league.losses + 1, setback: 'loss' };
  const won = { ...league, setback: undefined };
  if (league.wins === 0) {
    const disarmed = duel.b.pieces.leftArm.broken || duel.b.pieces.rightArm.broken;
    return { ...won, wins: 1, adaptation: disarmed ? 'arms' : 'head' };
  }
  if (league.wins === 1) return { ...won, wins: 2 };
  return { ...won, wins: 3, titles: league.titles + 1,
    unbeaten: league.unbeaten + Number(league.losses === 0) };
}

export function titleLine(league: League, name: string) {
  return 'Liga del Barrio · ' + name + (league.losses ? ' ganó la copa' : ' ganó la copa sin derrotas') +
    ' · Cambios de armado · ' + league.changes;
}
