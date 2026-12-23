import { it, expect } from 'vitest';
import { library, loot, programs, starters, validDeck } from './programs';
import { applyInput, createDuel, fighterSetup, STARTER_PLAYER, legalTargets } from './index';
function duel(...ids: string[]) {
  const side = fighterSetup('p', 'n', 'Riko', STARTER_PLAYER);
  const s = createDuel({ seed: 45, sideA: side, sideB: side });
  s.a.hand = ids.map((cardId) => ({
    uid: cardId,
    cardId,
    source: 'core',
    sourceModelId: 'program',
  }));
  return s;
}
function play(s: ReturnType<typeof duel>, uid: string) {
  return applyInput(s, {
    kind: 'play',
    side: 'a',
    uid,
    target: uid === 'despiece' ? 'leftArm' : 'head',
  });
}
it('100 cartas en colección y de cinco a doce programas válidos', () => {
  const l = library();
  l.collection = Array.from({ length: 100 }, (_, i) => programs[i % 30].id);
  expect(validDeck(l, starters[1])).toBe(true);
  expect(validDeck(l,{name:'Táctico',cards:programs.slice(0,8).map(c=>c.id)})).toBe(true);
  expect(validDeck(l,{name:'Demasiados',cards:programs.slice(0,13).map(c=>c.id)})).toBe(false);
  expect(validDeck(l, { name: 'x', cards: Array(5).fill('bunker') })).toBe(false);
  expect(validDeck(l, { name: 'x', cards: [] })).toBe(false);
  expect(
    validDeck(library(), { name: 'x', cards: ['latido', 'latido', 'piston', 'bunker', 'ariete'] }),
  ).toBe(false);
});
it('tres opciones distintas y pieza poco frecuente con semilla reproducible', () => {
  let parts = 0;
  for (let i = 0; i < 1000; i++) {
    const out = loot(i, ['pieza'], []);
    expect(new Set(out.cards.map((c) => c.id)).size).toBe(3);
    if (out.part) parts++;
  }
  expect(parts).toBeGreaterThan(50);
  expect(parts).toBeLessThan(110);
  expect(loot(6, [], [])).toEqual(loot(6, [], []));
});
it('recicla solo el cementerio sin volver a robar la carta en resolución', () => {
  const s = duel('arranque', 'analizar');
  s.a.discard = s.a.deck.splice(0, 1);
  s.a.deck = [];
  const t = play(s, 'arranque');
  expect(t.a.hand[1]).toEqual(s.a.discard[0]);
  expect(t.a.exile?.[0].cardId).toBe('arranque');
  const u = play(t, 'analizar');
  expect(u.a.hand).toHaveLength(0);
  expect(u.a.discard).toHaveLength(2);
  expect(u.a.exile).toEqual(t.a.exile);
});
it('despiece solo permite brazos y retira sus cartas antes de robar', () => {
  const s = duel('despiece');
  expect(legalTargets(s, 'despiece')).toEqual(['leftArm', 'rightArm']);
  const t = play(s, 'despiece');
  expect(t.a.pieces.leftArm.broken).toBe(true);
  expect(t.a.hand).toHaveLength(2);
  expect(t.a.exile?.filter((c) => c.source === 'leftArm').length).toBe(
    s.a.deck.filter((c) => c.source === 'leftArm').length,
  );
  expect(t.a.exile?.at(-1)?.cardId).toBe('despiece');
});
it('fusión ignora escudo, puede matar y fusible solo evita una', () => {
  const s = duel('fusible', 'inyeccion');
  s.a.heat = 70;
  s.a.pieces.head.shield = 100;
  s.a.pieces.head.hp = 12;
  expect(play(s, 'inyeccion').winner).toBe('b');
  const t = play(play(s, 'fusible'), 'inyeccion');
  expect(t.a.heat).toBe(40);
  expect(t.a.fuse).toBe(false);
  expect(t.a.pieces.head.hp).toBe(12);
});
it('un golpe letal termina el duelo antes de la fusión', () => {
  const s = duel('latido');
  s.a.heat = 95;
  s.a.pieces.head.hp = 1;
  s.b.pieces.head.hp = 1;
  s.b.pieces.torso.broken = true;
  expect(play(s, 'latido').winner).toBe('a');
});
it('el escudo alimenta al ariete', () => {
  const s = duel('bunker', 'ariete');
  s.b.pieces.torso.broken = true;
  expect(play(play(s, 'bunker'), 'ariete').b.pieces.head.hp).toBeLessThan(
    play(s, 'ariete').b.pieces.head.hp,
  );
});
it.each(programs)('consume una instancia de $name', ({ id, exhaust }) => {
  const s = duel(id);
  const t = play(s, id);
  expect((exhaust ? t.a.exile : t.a.discard)?.some((c) => c.uid === id)).toBe(true);
  expect(t.a.hand.some((c) => c.uid === id)).toBe(false);
  expect(s.a.hand[0].uid).toBe(id);
});

it.each([0,1,2])('Retales cumple el escudo anunciado con %i roturas', count=>{
  const s=duel('retales');
  for (const k of (['leftArm','rightArm'] as const).slice(0,count))
    Object.assign(s.a.pieces[k],{hp:0,broken:true});
  expect(play(s,'retales').a.pieces.head.shield).toBe(10+7*count);
});

it('Pistón al rojo recompensa conservar calor sin aumentar el riesgo por sí mismo', () => {
  const cool = duel('piston');
  cool.b.pieces.torso.broken = true;
  const hot = structuredClone(cool);
  hot.a.heat = 80;
  const low = play(cool,'piston');
  const high = play(hot,'piston');
  expect(low.b.pieces.head.hp - high.b.pieces.head.hp).toBe(17); // 20 base × 1.25 menos 8 base
  expect(high.a.heat).toBe(80);
});
it.each([69,70])('Disipador enfría y roba una carta antes de exiliarse (%i)', heat => {
  const s = duel('disipador');
  s.a.heat = heat;
  const t = play(s,'disipador');
  expect(t.a.heat).toBe(heat-25);
  expect(t.a.hand).toHaveLength(1);
  expect(t.a.exile?.at(-1)?.cardId).toBe('disipador');
});
it.each([89,90])('Ignición respeta el umbral de penetración (%i)', heat => {
  const s = duel('ignicion');
  s.a.heat = heat;
  s.b.pieces.torso.broken = true;
  s.b.pieces.head.shield = 30;
  const t = play(s,'ignicion');
  expect(t.b.pieces.head.hp).toBe(s.b.pieces.head.hp - (heat>=90?33:0));
});

it.each(starters)('recompensa $name según el mazo usado, sin eliminar descubrimientos', starter => {
  for(let seed=0;seed<100;seed++){
    const drop=loot(seed,['pieza'],library().collection,starter.cards);
    expect(drop.cards[0].family).toBe(starter.name);
    expect(new Set(drop.cards.map(c=>c.family)).size).toBe(3);
    expect(drop).toEqual(loot(seed,['pieza'],library().collection,starter.cards));
    expect(drop.part).toBe(loot(seed,['pieza'],library().collection).part);
  }
});
it('congela los programas del duelo aunque se modifique el mazo en el taller',()=>{
  const a=fighterSetup('p','n','Riko',STARTER_PLAYER);
  const cards=[...starters[1].cards];
  const s=createDuel({seed:1,sideA:{...a,programs:cards},sideB:a});
  cards.splice(0,cards.length,...starters[0].cards);
  expect(s.rewardPrograms).toEqual(starters[1].cards);
  expect(loot(1,[],[],s.rewardPrograms).cards[0].family).toBe('Fortaleza');
});

it.each(starters)('first victory unlocks a rare program of $name without changing part odds',starter=>{
  for(let seed=0;seed<100;seed++) {
    const collection=library().collection;
    const normal=loot(seed,['pieza'],collection,starter.cards);
    const discovery=loot(seed,['pieza'],collection,starter.cards,true);
    expect(discovery.cards[0].family).toBe(starter.name);
    expect(discovery.cards[0].rare).toBe(true);
    expect(collection).not.toContain(discovery.cards[0].id);
    expect(discovery.cards.slice(1)).toEqual(normal.cards.slice(1));
    expect(discovery.part).toBe(normal.part);
    expect(discovery).toEqual(loot(seed,['pieza'],collection,starter.cards,true));
  }
});
