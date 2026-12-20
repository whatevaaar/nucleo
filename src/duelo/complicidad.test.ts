import { expect, it } from 'vitest';
import {
  applyInput,
  createDuel,
  STARTER_PLAYER,
  fighterSetup,
  LEAGUE_RIVALS,
  pieceModel,
  type DuelState,
  type Loadout,
} from './index';
import { guardSource } from './guard';
import { signalChoices } from './signal';
import { stepInvalid } from './engine';
import type { Slot } from '../shared';

function round(models: Partial<Loadout> = {}, rival = LEAGUE_RIVALS[0]) {
  const state = createDuel({
    seed: 717,
    sideA: fighterSetup('player', 'a', 'Tuerca', { ...STARTER_PLAYER, ...models }),
    sideB: fighterSetup(rival.id, 'b', rival.name, rival.models),
    pattern: rival.pattern,
  });
  state.round = 2;
  state.a.hand.push(...state.a.deck.splice(0));
  return state;
}
function play(s: DuelState, id: string, target: Slot) {
  const uid = s.a.hand.find((c) => c.cardId === id)!.uid;
  return applyInput(s, { kind: 'play', side: 'a', uid, target });
}
it('la cobertura resta 16 antes de repartir y solo se consume con un golpe pesado', () => {
  const s = round({ head: pieceModel('visor-guerra') });
  const a = play(s, 'rafaga', 'head');
  expect(guardSource(a)).toBe('rightArm');
  // Both the visor and the Blaster provide Perforante. The latter gains +4 on its second shot.
  const heavy = (source: Slot) =>
    applyInput(a, {
      kind: 'play',
      side: 'a',
      uid: a.a.hand.find((c) => c.source === source && c.cardId === 'perforante')!.uid,
      target: 'head',
    });
  const b = heavy('head');
  expect(a.b.pieces.head.hp - b.b.pieces.head.hp).toBe(2);
  expect(a.b.pieces.head.hp - heavy('leftArm').b.pieces.head.hp).toBe(4);
  expect(guardSource(b)).toBeUndefined();
  expect(s.a.energy).toBe(3);
  expect(guardSource(s)).toBe('rightArm');
});
it('abrir con Corte marca la cabeza y el ataque siguiente aprovecha la marca', () => {
  const s = round();
  const a = play(s, 'corte', 'rightArm');
  expect(a.b.pieces.head.marked).toBe(true);
  expect(guardSource(a)).toBeUndefined();
  const b = play(a, 'perforante', 'head');
  expect(a.b.pieces.head.hp - b.b.pieces.head.hp).toBe(18);
  expect(b.b.pieces.head.marked).toBe(false);
});
it.each(LEAGUE_RIVALS)('la cobertura de $name depende de una pieza viva y de la ronda', (r) => {
  const s = round({}, r);
  const support = guardSource(s)!;
  s.round = 3;
  expect(guardSource(s)).toBeUndefined();
  s.round = 4;
  s.b.pieces[support].disabledTtl = 1;
  expect(guardSource(s)).toBeUndefined();
  s.b.pieces[support].disabledTtl = 0;
  s.b.pieces[support].broken = true;
  expect(guardSource(s)).toBeUndefined();
});
it('el calor del lanzallamas cancela las amenazas antes de que se resuelvan', () => {
  const s = round({ leftArm: pieceModel('lanzallamas') });
  s.b.heat = 80;
  const next = play(s, 'incinerar', 'legs');
  expect(next.b.overheatedThisRound).toBe(true);
  expect(
    stepInvalid(next, { cardId: 'misil', target: 'head', source: 'rightArm', resolved: false }),
  ).toBe('apagado');
  const end = applyInput(next, { kind: 'pass', side: 'a' });
  expect(end.a.pieces.head.hp).toBe(s.a.pieces.head.hp);
  expect(end.phase).toBe('endRound');
});
it('una señal mueve la carta sin clonarla, no mueve RNG ni energía y persiste', () => {
  const s = round();
  const c = s.a.hand.splice(
    s.a.hand.findIndex((c) => c.cardId === 'corte'),
    1,
  )[0];
  s.a.discard.push(c);
  s.signal = { level: 1, focus: 'melee' };
  expect(signalChoices(s)).toEqual([]);
  s.signal.level = 2;
  expect(signalChoices(s)).toEqual([c]);
  const input = { kind: 'signal', side: 'a', uid: c.uid } as const;
  const next = applyInput(s, input);
  expect(next.a.hand).toHaveLength(15);
  expect(next.a.discard).toEqual([]);
  expect(next.rngState).toBe(s.rngState);
  expect(next.a.energy).toBe(3);
  expect(play(next, 'corte', 'legs').a.energy).toBe(2);
  const restored = JSON.parse(JSON.stringify(next));
  expect(applyInput(restored, input)).toBe(restored);
});
it('sin vínculo, con una pieza rota o durante una reacción no hay señal', () => {
  const s = round();
  s.a.deck = s.a.hand.splice(0);
  expect(signalChoices(s)).toEqual([]);
  s.signal = { level: 1, focus: 'melee' };
  expect(signalChoices(s)).toHaveLength(1);
  s.a.pieces.rightArm.broken = true;
  expect(signalChoices(s)).toEqual([]);
  s.signal.level = 3;
  expect(signalChoices(s).map((c) => c.cardId)).toContain('esquivar');
  s.phase = 'reactionWindow';
  expect(signalChoices(s)).toEqual([]);
});

it('una señal puede recuperar su programa favorito compatible, sin regalar coste ni otro uso',()=>{
  const s=round();
  const program={uid:'favorite',source:'core' as const,sourceModelId:'program',cardId:'inyeccion'};
  s.a.deck.push(program,{...program,uid:'other',cardId:'piston'});
  s.signal={focus:'shoot',level:2,favorite:'inyeccion'};
  expect(signalChoices(s)).toEqual([program]);
  const t=applyInput(s,{kind:'signal',side:'a',uid:program.uid});
  expect(t.a.energy).toBe(s.a.energy);
  expect(t.a.hand).toContainEqual(program);
  expect(signalChoices(t)).toEqual([]);
  expect(play(t,'inyeccion','head').a.energy).toBe(t.a.energy-1);
  s.signal.focus='melee';
  expect(signalChoices(s)).toEqual([]);
});
