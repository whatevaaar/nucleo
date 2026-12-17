// Tests de los HELPERS PUROS del sistema de fantasmas (S4-1).
// Sin DOM/testing-library: solo lógica determinista.
//   - SAMPLE_GHOSTS / sampleGhosts: deterministas (mismos datos en cada arranque),
//   - toGhostSnapshot + round-trip de serialización (JSON ⇒ parse ⇒ equivalente),
//   - replayGhostBattle: corre simulateBattle con la seed del fantasma,
//   - verifyGhostReplay: mismo fantasma+inputs+seed ⇒ BattleResult idéntico;
//     inputs/seed distintos divergen.
// Vitest globals habilitados por vite.config.ts.

import type { Slot } from '../shared';
import type { ScriptedInput } from '../combate';
import { makeOpponent } from './opponents';
import {
  battleResultsEqual,
  fromGhostSnapshot,
  ghostAsOpponent,
  isGhostSnapshot,
  makeGhost,
  replayGhostBattle,
  SAMPLE_GHOSTS,
  sampleGhosts,
  toGhostSnapshot,
  verifyGhostReplay,
  type GhostSnapshot,
} from './ghosts';

const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Un jugador determinista para los replays (bot + núcleo desde una seed fija). */
function makePlayer(seed = 0x7357) {
  const { bot, nucleo } = makeOpponent(seed, 'Jugador');
  return { bot, nucleo };
}

/** Guion corto de inputs del jugador (ataques fechados, deterministas). */
function sampleScript(): ScriptedInput[] {
  return [
    { tick: 0, input: { kind: 'ability', side: 'a', slot: 'head', target: 'head' } },
    { tick: 2, input: { kind: 'ability', side: 'a', slot: 'leftArm', target: 'head' } },
    { tick: 4, input: { kind: 'ability', side: 'a', slot: 'rightArm', target: 'head' } },
  ];
}

describe('SAMPLE_GHOSTS — fantasmas de ejemplo deterministas', () => {
  it('siembra entre 3 y 5 fantasmas con la forma correcta', () => {
    expect(SAMPLE_GHOSTS.length).toBeGreaterThanOrEqual(3);
    expect(SAMPLE_GHOSTS.length).toBeLessThanOrEqual(5);
    for (const ghost of SAMPLE_GHOSTS) {
      expect(typeof ghost.id).toBe('string');
      expect(typeof ghost.label).toBe('string');
      expect(typeof ghost.seed).toBe('number');
      for (const slot of ALL_SLOTS) {
        expect(ghost.bot.parts[slot]).toBeDefined();
        expect(ghost.bot.parts[slot].slot).toBe(slot);
      }
      expect(ghost.nucleo.affinities).toBeDefined();
    }
  });

  it('ids únicos entre los fantasmas de ejemplo', () => {
    const ids = SAMPLE_GHOSTS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('es determinista: cada reconstrucción produce los mismos datos', () => {
    const a = sampleGhosts();
    const b = sampleGhosts();
    expect(a).toEqual(b);
    // Y coincide con la instancia exportada.
    expect(a).toEqual([...SAMPLE_GHOSTS]);
  });

  it('makeGhost es determinista: misma seed ⇒ snapshot idéntico', () => {
    const a = makeGhost('g', 'G', 0xc0ffee);
    const b = makeGhost('g', 'G', 0xc0ffee);
    expect(a).toEqual(b);
  });
});

describe('serialización — round-trip JSON de GhostSnapshot', () => {
  it('toGhostSnapshot ⇒ JSON ⇒ parse ⇒ equivalente', () => {
    const { bot, nucleo } = makePlayer();
    const ghost = toGhostSnapshot(bot, nucleo, 0xabc123, { id: 'mine', label: 'Mi Bot' });
    const roundTripped = JSON.parse(JSON.stringify(ghost)) as GhostSnapshot;
    expect(roundTripped).toEqual(ghost);
  });

  it('fromGhostSnapshot valida y reconstruye un snapshot deserializado', () => {
    const ghost = SAMPLE_GHOSTS[0];
    const parsed = JSON.parse(JSON.stringify(ghost));
    const restored = fromGhostSnapshot(parsed);
    expect(restored).toEqual(ghost);
  });

  it('isGhostSnapshot rechaza formas inválidas', () => {
    expect(isGhostSnapshot(null)).toBe(false);
    expect(isGhostSnapshot({})).toBe(false);
    expect(isGhostSnapshot({ id: 'x', label: 'y', seed: 1, bot: {}, nucleo: {} })).toBe(
      false,
    );
    expect(isGhostSnapshot(SAMPLE_GHOSTS[0])).toBe(true);
  });

  it('fromGhostSnapshot lanza ante forma inválida', () => {
    expect(() => fromGhostSnapshot({ id: 'x' })).toThrow();
  });

  it('toGhostSnapshot hace copia defensiva (no comparte referencias con el origen)', () => {
    const { bot, nucleo } = makePlayer();
    const ghost = toGhostSnapshot(bot, nucleo, 1);
    expect(ghost.bot).not.toBe(bot);
    expect(ghost.nucleo).not.toBe(nucleo);
    expect(ghost.bot).toEqual(bot);
    expect(ghost.nucleo).toEqual(nucleo);
  });
});

describe('ghostAsOpponent — adaptación al flujo de combate', () => {
  it('expone { bot, nucleo } del fantasma', () => {
    const ghost = SAMPLE_GHOSTS[0];
    const opp = ghostAsOpponent(ghost);
    expect(opp.bot).toBe(ghost.bot);
    expect(opp.nucleo).toBe(ghost.nucleo);
  });
});

describe('replayGhostBattle / verifyGhostReplay — replay determinista', () => {
  it('replay usa la seed del fantasma', () => {
    const { bot, nucleo } = makePlayer();
    const ghost = SAMPLE_GHOSTS[0];
    const result = replayGhostBattle(bot, nucleo, ghost, sampleScript());
    expect(result.seed).toBe(ghost.seed >>> 0);
    expect(result.ticks).toBeGreaterThan(0);
  });

  it('mismo fantasma + inputs + seed ⇒ BattleResult IDÉNTICO (finalHp + log)', () => {
    const { bot, nucleo } = makePlayer();
    const ghost = SAMPLE_GHOSTS[1];
    const script = sampleScript();
    const { result, identical } = verifyGhostReplay(bot, nucleo, ghost, script);
    expect(identical).toBe(true);
    // Reconfirmación directa: una tercera corrida también coincide.
    const third = replayGhostBattle(bot, nucleo, ghost, script);
    expect(battleResultsEqual(result, third)).toBe(true);
    expect(third.finalHp).toEqual(result.finalHp);
    expect(third.log).toEqual(result.log);
  });

  it('verifica el replay de TODOS los fantasmas de ejemplo', () => {
    const { bot, nucleo } = makePlayer();
    for (const ghost of SAMPLE_GHOSTS) {
      const { identical } = verifyGhostReplay(bot, nucleo, ghost, sampleScript());
      expect(identical).toBe(true);
    }
  });

  it('un snapshot round-trip replaya idéntico al original (seed replayable)', () => {
    const { bot, nucleo } = makePlayer();
    const ghost = SAMPLE_GHOSTS[2];
    const restored = fromGhostSnapshot(JSON.parse(JSON.stringify(ghost)));
    const a = replayGhostBattle(bot, nucleo, ghost, sampleScript());
    const b = replayGhostBattle(bot, nucleo, restored, sampleScript());
    expect(battleResultsEqual(a, b)).toBe(true);
  });

  it('inputs distintos DIVERGEN del replay base', () => {
    const { bot, nucleo } = makePlayer();
    const ghost = SAMPLE_GHOSTS[1];
    const base = replayGhostBattle(bot, nucleo, ghost, sampleScript());
    const otherScript: ScriptedInput[] = [
      { tick: 0, input: { kind: 'ability', side: 'a', slot: 'head', target: 'legs' } },
      { tick: 1, input: { kind: 'ability', side: 'a', slot: 'leftArm', target: 'legs' } },
    ];
    const other = replayGhostBattle(bot, nucleo, ghost, otherScript);
    expect(battleResultsEqual(base, other)).toBe(false);
  });

  it('seed distinta DIVERGE (fantasma con otra seed de combate)', () => {
    const { bot, nucleo } = makePlayer();
    const ghost = SAMPLE_GHOSTS[1];
    const script = sampleScript();
    const base = replayGhostBattle(bot, nucleo, ghost, script);
    const reseeded: GhostSnapshot = { ...ghost, seed: (ghost.seed ^ 0x1234) >>> 0 };
    const other = replayGhostBattle(bot, nucleo, reseeded, script);
    expect(battleResultsEqual(base, other)).toBe(false);
  });
});
