import type { Slot } from '../shared';
import type { CardDef, CardEffect } from './types';
import { rngNext, shuffle } from './rng';
export const families = ['Overclock', 'Fortaleza', 'Chatarrero'] as const;
type Family = (typeof families)[number];
export type Deck = { name: string; cards: string[]; loadout?: Record<Slot,string>; hardwareOmit?: Partial<Record<Slot,number>> };
export type Library = { collection: string[]; decks: Deck[]; active: string };
export const MIN_PROGRAMS = 5;
export const LIMIT = 12;
export const RETALES = {base:10, perBroken:7};
function program(
  id: string,
  name: string,
  cost: number,
  text: string,
  effect: CardEffect,
  exhaust = false,
): CardDef {
  return {
    id,
    name,
    cost,
    text: text + (exhaust ? ' Exiliar.' : ''),
    effect,
    exhaust,
    tags: effect.damage ? ['dodgeable'] : [],
    needsTarget: !!effect.damage,
  };
}
const head = (amount: number) => ({ shield: { amount, target: 'head' as const } });
const sets: Record<Family, CardDef[]> = {
  Overclock: [
    program(
      'arranque',
      'Arranque en falso',
      0,
      '+35 calor. Roba 1.',
      { selfHeat: 35, draw: 1 },
      true,
    ),
    program('inyeccion', 'Inyección', 1, '12 daño. +30 calor.', { damage: 12, selfHeat: 30 }),
    program('piston', 'Pistón al rojo', 1, '8 daño +3 por cada 20 calor.', { damage: 8 }),
    program('frecuencia', 'Frecuencia prohibida', 2, '12 daño +1 por cada 4 calor. +20 calor.', {
      damage: 12,
      selfHeat: 20,
    }),
    program(
      'liquida',
      'Refrigeración líquida',
      1,
      'Baja a 50 calor si lo superas. Gana 9 escudo más la mitad de lo eliminado en cabeza.',
      head(9),
    ),
    program('arco', 'Arco eléctrico', 1, '8 daño. Dos impactos a partir de 70 calor.', {
      damage: 8,
    }),
    program(
      'disipador',
      'Disipador',
      0,
      '−25 calor. Roba 1.',
      { selfCool: 25, draw: 1 },
      true,
    ),
    program('ignicion', 'Ignición', 2, '24 daño. Desde 90 calor ignora escudo y armadura.', {
      damage: 24,
    }),
    program('fusible', 'Fusible', 1, 'Evita la próxima fusión y vuelve a 40 calor.', {}, true),
    program(
      'latido',
      'Último latido',
      3,
      'Daño base igual al 60% del calor. Provoca fusión.',
      { damage: 1, selfHeat: 100 },
      true,
    ),
  ],
  Fortaleza: [
    program('bunker', 'Búnker', 1, '14 escudo a la cabeza.', head(14)),
    program('ariete', 'Ariete', 1, '8 daño + la mitad del escudo de cabeza (máx. +12).', {
      damage: 8,
    }),
    program('placa', 'Placa fría', 1, '12 escudo a la cabeza. −15 calor.', {
      ...head(12),
      selfCool: 15,
    }),
    program('vigia', 'Vigía', 0, '6 escudo a la cabeza. Roba 1.', { ...head(6), draw: 1 }, true),
    program('asedio', 'Asedio', 2, '17 daño. +7 si la cabeza tiene escudo.', { damage: 17 }),
    program('muro', 'Muro de carga', 2, '30 escudo a la cabeza. Roba 1.', { ...head(30), draw: 1 }),
    program('fortin', 'Fortín', 1, '8 escudo a cada pieza intacta.', {}),
    program('rebote', 'Rebote', 1, '9 daño y 6 escudo a la cabeza.', { damage: 9 }),
    program(
      'catapulta',
      'Catapulta',
      2,
      '16 daño. Consume el escudo de cabeza y suma hasta 24 de daño.',
      { damage: 16 },
    ),
    program(
      'trinchera',
      'Trinchera',
      0,
      '14 escudo a la cabeza. +15 calor.',
      { ...head(14), selfHeat: 15 },
      true,
    ),
  ],
  Chatarrero: [
    {
      ...program(
        'despiece',
        'Despiece voluntario',
        0,
        'Destruye un brazo propio. +1 energía. Roba 2.',
        { energyGain: 1, draw: 2 },
        true,
      ),
      needsTarget: true,
      selfTarget: true,
    },
    program('metralla', 'Metralla', 1, '9 daño +3 por pieza propia rota.', { damage: 9 }),
    program(
      'reciclaje',
      'Reciclaje',
      1,
      'Roba 2. Si tienes una pieza rota, +1 energía.',
      { draw: 2 },
      true,
    ),
    program('iman', 'Imán', 1, '7 daño +1 por carta exiliada (máx. +9).', { damage: 7 }),
    program('vertedero', 'Vertedero', 2, '20 daño +6 por pieza propia rota.', { damage: 20 }),
    program('escoria', 'Escoria', 0, '5 daño. +10 calor.', { damage: 5, selfHeat: 10 }, true),
    program('retales', 'Retales', 1, `${RETALES.base} escudo a la cabeza +${RETALES.perBroken} por pieza propia rota.`, {}),
    program('grua', 'Grúa', 0, 'Recupera la última carta del cementerio.', {}, true),
    program(
      'compactar',
      'Compactar',
      1,
      'Exilia hasta 3 cartas del cementerio. 7 daño +3 por carta exiliada así.',
      { damage: 7 },
    ),
    program('fundicion', 'Fundición', 2, '16 daño +2 por carta exiliada (máx. +18). +15 calor.', {
      damage: 16,
      selfHeat: 15,
    }),
  ],
};
export const programs = families.flatMap((f) =>
  sets[f].map((c, i) => ({ ...c, family: f, rare: i >= 8 })),
);
export const catalog = Object.fromEntries(programs.map((c) => [c.id, c]));
export const starters = families.map((name) => ({
  name,
  cards: [...sets[name].slice(0,8), ...sets[name].filter(c=>c.effect?.damage).slice(0,2)].map(c=>c.id),
}));
export function library(l?: Library): Library {
  return (
    l ?? { collection: starters.flatMap((d) => d.cards), decks: starters, active: starters[0].name }
  );
}
export function activeDeck(l: Library): Deck {
  return l.decks.find((d) => d.name === l.active) ?? starters[0];
}
export function count(ids: string[], id: string) {
  return ids.filter((x) => x === id).length;
}
export function validDeck(l: Library, d: Deck) {
  return (
    d.name.trim().length > 0 &&
    d.name.length <= 28 &&
    d.cards.length >= MIN_PROGRAMS && d.cards.length <= LIMIT &&
    d.cards.every(
      (id) =>
        Object.hasOwn(catalog, id) && count(d.cards, id) <= Math.min(2, count(l.collection, id)),
    )
  );
}
export function loot(seed: number, models: string[], collection: string[], battlePrograms?: string[], discovery = false) {
  const roll = rngNext(seed ^ 0x58ce);
  const part = roll.value < 0.08 ? shuffle(models, roll.state).items[0] : undefined;
  let rng = roll.state;
  const cards: typeof programs = [];
  const ordered = battlePrograms?.length ? [...families].sort((a,b) =>
    battlePrograms.filter(id=>catalog[id]?.family===b).length - battlePrograms.filter(id=>catalog[id]?.family===a).length) : undefined;
  for (let i = 0; i < 3; i++) {
    const r = rngNext(rng);
    const pool = shuffle(
      programs.filter((p) => p.rare === (r.value < 0.05) && !cards.includes(p) && (!ordered || p.family === ordered[i])),
      r.state,
    );
    rng = pool.state;
    cards.push(pool.items.find((c) => count(collection, c.id) < 2) ?? pool.items[0]);
  }
  if (discovery) {
    const candidates = programs.filter(p => p.family === cards[0].family && p.rare && !collection.includes(p.id));
    if (candidates.length) cards[0] = shuffle(candidates,rng).items[0];
  }
  return { cards, part };
}
