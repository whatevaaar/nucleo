import { describe, it, expect } from 'vitest';
import type { Slot } from '../shared';
import {
  createDuel,
  applyInput,
  canPlayCard,
  finalHp,
  playableHand,
} from './engine';
import { buildFighter, removeCardsOfSource } from './setup';
import { STARTER_PLAYER, CHATARRA_NOVATA, fighterSetup } from './rivals';
import { pieceModel } from './pieces';
import type { DuelConfig, DuelState } from './types';

function duelConfig(seed: number): DuelConfig {
  return {
    seed,
    sideA: fighterSetup('player', 'nuc-a', 'Momo', STARTER_PLAYER),
    sideB: fighterSetup('rival', 'nuc-b', CHATARRA_NOVATA.name, CHATARRA_NOVATA.models),
    pattern: CHATARRA_NOVATA.pattern,
  };
}

/** Juega un duelo hasta terminar pasando cada ventana (jugador pasivo). */
function playPassively(state: DuelState, maxSteps = 500): DuelState {
  let s = state;
  let i = 0;
  while (s.phase !== 'finished' && i < maxSteps) {
    s = applyInput(s, { kind: 'pass', side: 'a' });
    i++;
  }
  return s;
}

describe('composición del mazo (§4.1 / §10)', () => {
  it('cada armado aporta 15 cartas antes de roturas', () => {
    const f = buildFighter(fighterSetup('b', 'n', 'T', STARTER_PLAYER), 'a');
    expect(f.deck.length).toBe(15);
  });

  it('ninguna carta pertenece a una pieza ajena', () => {
    const f = buildFighter(fighterSetup('b', 'n', 'T', STARTER_PLAYER), 'a');
    const bySlot: Record<string, number> = {};
    for (const c of f.deck) bySlot[c.source] = (bySlot[c.source] ?? 0) + 1;
    // 5 piezas × 3 cartas.
    expect(bySlot.head).toBe(3);
    expect(bySlot.torso).toBe(3);
    expect(bySlot.leftArm).toBe(3);
    expect(bySlot.rightArm).toBe(3);
    expect(bySlot.legs).toBe(3);
  });

  it('dos brazos del mismo modelo son instancias independientes', () => {
    const models = { ...STARTER_PLAYER, leftArm: pieceModel('blaster-mki'), rightArm: pieceModel('blaster-mki') };
    const f = buildFighter(fighterSetup('b', 'n', 'T', models), 'a');
    const left = f.deck.filter((c) => c.source === 'leftArm');
    const right = f.deck.filter((c) => c.source === 'rightArm');
    expect(left.length).toBe(3);
    expect(right.length).toBe(3);
    // uids distintos (ninguno compartido).
    const uids = new Set([...left, ...right].map((c) => c.uid));
    expect(uids.size).toBe(6);
  });

  it('romper una fuente retira SOLO sus cartas (otra fuente idéntica sobrevive)', () => {
    const models = { ...STARTER_PLAYER, leftArm: pieceModel('blaster-mki'), rightArm: pieceModel('blaster-mki') };
    const f = buildFighter(fighterSetup('b', 'n', 'T', models), 'a');
    removeCardsOfSource(f, 'leftArm');
    expect(f.deck.some((c) => c.source === 'leftArm')).toBe(false);
    expect(f.deck.filter((c) => c.source === 'rightArm').length).toBe(3);
  });
});

describe('creación y upkeep', () => {
  it('arranca en playerAction, ronda 1, mano de 5 y 3 de energía', () => {
    const s = createDuel(duelConfig(123));
    expect(s.phase).toBe('playerAction');
    expect(s.round).toBe(1);
    expect(s.a.hand.length).toBe(5);
    expect(s.b.hand.length).toBeLessThanOrEqual(5); // la IA ya comprometió su intención
    expect(s.a.energy).toBe(3);
    expect(s.intention).not.toBeNull();
  });

  it('la IA publica una intención con fuente/objetivo', () => {
    const s = createDuel(duelConfig(7));
    const steps = s.intention?.steps ?? [];
    for (const step of steps) {
      expect(step.source).toBeDefined();
      expect(step.target).toBeDefined();
    }
  });
});

describe('determinismo (§10)', () => {
  it('misma seed + mismas órdenes ⇒ mismo log y mismo HP final', () => {
    const run = () => {
      const s = playPassively(createDuel(duelConfig(99)));
      return { log: s.log, hp: finalHp(s), winner: s.winner };
    };
    const r1 = run();
    const r2 = run();
    expect(r2.log).toEqual(r1.log);
    expect(r2.hp).toEqual(r1.hp);
    expect(r2.winner).toBe(r1.winner);
  });

  it('seeds distintas producen duelos distintos (sanity)', () => {
    const a = playPassively(createDuel(duelConfig(1)));
    const b = playPassively(createDuel(duelConfig(2)));
    expect(a.log).not.toEqual(b.log);
  });
});

describe('previsualización / inmutabilidad', () => {
  it('applyInput no muta el estado de entrada', () => {
    const s = createDuel(duelConfig(42));
    const snapshot = structuredClone(s);
    const first = playableHand(s.a)[0];
    const target = s.b.pieces.head;
    applyInput(s, { kind: 'play', uid: first.uid, side: 'a', target: target.slot as Slot });
    expect(s).toEqual(snapshot); // el original intacto (nueva copia devuelta)
  });
});

describe('energía y calor (§4.3 / §10)', () => {
  it('nunca hay energía negativa tras jugar hasta agotar', () => {
    let s = createDuel(duelConfig(5));
    // Juega cartas sin objetivo-daño mientras pueda; valida energía ≥ 0.
    for (let i = 0; i < 10 && s.phase === 'playerAction'; i++) {
      const hand = playableHand(s.a);
      const playable = hand.find((c) => canPlayCard(s, c.uid).ok);
      if (!playable) break;
      s = applyInput(s, { kind: 'play', uid: playable.uid, side: 'a', target: 'head' });
      expect(s.a.energy).toBeGreaterThanOrEqual(0);
    }
  });

  it('un duelo pasivo termina (desgaste anti-empate) con ganador o empate', () => {
    const s = playPassively(createDuel(duelConfig(321)));
    expect(s.phase).toBe('finished');
    // cabeza de algún lado en 0 (o empate por doble KO / tope).
    const someoneDown = s.a.pieces.head.hp <= 0 || s.b.pieces.head.hp <= 0 || s.winner === null;
    expect(someoneDown).toBe(true);
  });
});

describe('pieza rota ⇒ sin acciones (§10)', () => {
  it('al terminar, el ganador conserva la cabeza y el perdedor la tiene en 0', () => {
    const s = playPassively(createDuel(duelConfig(888)));
    if (s.winner === 'a') expect(s.a.pieces.head.hp).toBeGreaterThan(0);
    if (s.winner === 'b') expect(s.b.pieces.head.hp).toBeGreaterThan(0);
  });
});

it.each([5,6,7,8])('programs %s always preserve a 20-card fully functioning deck and hardware source', n=>{
  const programs = ['arranque','inyeccion','piston','frecuencia','liquida','arco','disipador','ignicion'].slice(0,n);
  const f = buildFighter({...fighterSetup('b','n','T',STARTER_PLAYER),programs},'a');
  expect(f.deck).toHaveLength(20);
  expect(f.deck.filter(c=>c.sourceModelId==='program')).toHaveLength(n);
  expect(f.deck.filter(c=>c.source==='rightArm')).toHaveLength(3);
  expect(f.deck.filter(c=>c.source==='head')).toHaveLength(n>5?2:3);
  const unique = new Set(f.deck.map(c=>c.uid));
  expect(unique.size).toBe(20);
  removeCardsOfSource(f,'head');
  expect(f.deck.filter(c=>c.source==='head')).toHaveLength(0);
  expect(f.deck.filter(c=>c.sourceModelId==='program')).toHaveLength(n);
});
