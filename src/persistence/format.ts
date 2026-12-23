import type { SaveState } from '../shared';
import { DUEL_SLOTS } from '../duelo/setup';
import { PIECE_BY_ID } from '../duelo/pieces';
import { CARDS } from '../duelo/cards';
import { catalog } from '../duelo/programs';
import type { DuelState, Fighter } from '../duelo/types';
import { currentSchema, type Snapshot } from './types';

export const maxBytes = 8 * 1024 * 1024;
export const invalid = 'El archivo está incompleto o dañado.';
const knownCard = (id: string) => Object.hasOwn(CARDS, id) || Object.hasOwn(catalog, id);
const validKit = (kit: SaveState['loadout']) =>
  !kit ||
  DUEL_SLOTS.every((slot) => {
    const kind = slot.endsWith('Arm') ? 'arm' : slot;
    return PIECE_BY_ID[kit[slot]]?.kind === kind;
  });
function validFighter(f: Fighter) {
  const zones = [f.deck, f.hand, f.discard, f.reserved, f.prepared ?? [], f.exile ?? []];
  return (
    typeof f.name === 'string' &&
    Number.isFinite(f.energy) &&
    Number.isFinite(f.heat) &&
    DUEL_SLOTS.every(
      (slot) => Number.isFinite(f.pieces[slot].hp) && Object.hasOwn(PIECE_BY_ID, f.pieces[slot].modelId),
    ) &&
    zones.every(
      (zone) =>
        Array.isArray(zone) &&
        zone.every((c) => knownCard(c.cardId) && (c.source === 'core' || DUEL_SLOTS.includes(c.source))),
    )
  );
}
function validDuel(d: DuelState) {
  return (
    ['playerAction', 'reactionWindow', 'endRound', 'finished'].includes(d.phase) &&
    Number.isInteger(d.round) &&
    Number.isFinite(d.rngState) &&
    Array.isArray(d.log) &&
    (!d.calibration || ['boost','unstable'].includes(d.calibration)) &&
    typeof d.aiPattern.id === 'string' &&
    Array.isArray(d.aiPattern.prefer) &&
    validFighter(d.a) &&
    validFighter(d.b) &&
    (d.intention === null || d.intention.steps.every((s) => knownCard(s.cardId)))
  );
}
function validProfile(s: SaveState) {
  const n = s.nucleos[0];
  const traits=n.life?.agency?.traits;
  return (
    typeof n.id === 'string' &&
    typeof n.name === 'string' &&
    !!n.affinities &&
    [n.seed, n.bond, n.energy, n.hatchAt, s.savedAt, s.lastSeenAt].every(Number.isFinite) &&
    ['egg', 'hatching', 'hatched'].includes(n.stage) &&
    (!n.medal || ['Abeja', 'Gato', 'Oso'].includes(n.medal)) &&
    (!traits || [traits.care,traits.courage,traits.curiosity].every(t=>Number.isInteger(t)&&t>=0&&t<=4)) &&
    (!n.life || (Array.isArray(n.life.memories) && !!n.life.sides))
  );
}
function validCollections(s: SaveState) {
  return (
    (s.tutorialCompleted === undefined || typeof s.tutorialCompleted === 'boolean') &&
    (!s.nextCalibration || ['boost','unstable'].includes(s.nextCalibration)) &&
    (!s.repairSession || (Array.isArray(s.repairSession.rotations) && s.repairSession.rotations.length===12 &&
      s.repairSession.rotations.every(r=>Number.isInteger(r)&&r>=0&&r<=3) &&
      Number.isSafeInteger(s.repairSession.moves)&&s.repairSession.moves>=0 &&
      [0,1].includes(s.repairSession.faults) && !!s.damage?.length)) &&
    (!s.photos || (Array.isArray(s.photos) && s.photos.length <= 30 && s.photos.every(p =>
      typeof p.id === 'string' && typeof p.caption === 'string' && typeof p.name === 'string' &&
      Number.isFinite(p.seed) && Number.isFinite(p.at) && typeof p.happy === 'boolean' &&
      ['home','battle','bench','cup'].includes(p.scene) && !!p.parts && validKit(p.parts) &&
      Array.isArray(p.damage) && p.damage.every(slot=>DUEL_SLOTS.includes(slot)) &&
      (!p.rival || (typeof p.rival.name==='string'&&typeof p.rival.id==='string'&&!!p.rival.parts&&validKit(p.rival.parts)&&Array.isArray(p.rival.damage)&&p.rival.damage.every(slot=>DUEL_SLOTS.includes(slot))))))) &&
    (!s.memories || s.memories.every((m) => typeof m === 'string')) &&
    (!s.ownedModels || s.ownedModels.every((id) => Object.hasOwn(PIECE_BY_ID, id))) &&
    (!s.damage || s.damage.every((slot) => DUEL_SLOTS.includes(slot))) &&
    (!s.rhythms || s.rhythms.every(Number.isFinite))
  );
}
function validProgress(s: SaveState) {
  const l = s.library;
  if (
    l &&
    !(
      l.collection.every((id) => Object.hasOwn(catalog, id)) &&
      l.decks.some((d) => d.name === l.active) &&
      l.decks.every((d) => validKit(d.loadout) && d.cards.every(knownCard))
    )
  )
    return false;
  const run = s.league;
  return (
    !run ||
    ([0, 1, 2, 3].includes(run.wins) &&
      Number.isInteger(run.titles) &&
      (!run.route || ['street', 'foundry', 'bunker'].includes(run.route)))
  );
}

export function readable(raw: unknown): raw is SaveState {
  try {
    const s = raw as SaveState;
    return (
      [3, 4, 5, 6, currentSchema].includes(s.schemaVersion) &&
      Array.isArray(s.nucleos) &&
      validProfile(s) &&
      Array.isArray(s.bots) &&
      Array.isArray(s.inventory) &&
      Array.isArray(s.ghostSeeds) &&
      validKit(s.loadout) &&
      validCollections(s) &&
      validProgress(s) &&
      (!s.arena || validDuel(s.arena))
    );
  } catch {
    return false;
  }
}

async function checksum(data: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
  return Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, '0')).join('');
}
export async function encode(snapshot: Snapshot) {
  const data = JSON.stringify(snapshot);
  const text = JSON.stringify({ format: 'nucleo', version: 1, data, sha256: await checksum(data) });
  if (new Blob([text]).size > maxBytes) throw new Error('La partida supera 8 MB.');
  return text;
}
export async function decode(text: string): Promise<Snapshot> {
  if (text.length > maxBytes) throw new Error('El archivo supera 8 MB.');
  const file = JSON.parse(text);
  if (file?.format !== 'nucleo' || file.version !== 1) throw new Error('Formato de cartucho incompatible.');
  if (typeof file.data !== 'string' || (await checksum(file.data)) !== file.sha256) throw new Error(invalid);
  const data = JSON.parse(file.data);
  if (
    !data ||
    typeof data.id !== 'string' ||
    !data.id ||
    !Number.isSafeInteger(data.revision) ||
    data.revision < 0 ||
    !Number.isFinite(new Date(data.createdAt).getTime()) ||
    !readable(data.save)
  )
    throw new Error(invalid);
  return data;
}
