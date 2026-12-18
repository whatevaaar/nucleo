import type { Nucleo } from '../shared';

export type Side = 'left' | 'right' | 'center';
export type Moment = 'touch' | 'loss' | 'comfort' | 'catch' | 'bank' | 'rally' | 'gift' | 'duet';
export type Experience =
  | { kind: 'touch' | 'loss' | 'miss' }
  | { kind: 'catch'; side: Side; streak: number; tricks?: number };
export interface Life {
  affection: number;
  catches: number;
  sides: Record<Side, number>;
  pressure: number;
  touched?: number;
  spaceUntil: number;
  sadUntil: number;
  misses: number;
  memories: { kind: Moment; at: number }[];
}
export const initialLife: Life = {
  affection: 0,
  catches: 0,
  sides: { left: 0, right: 0, center: 0 },
  pressure: 0,
  spaceUntil: 0,
  sadUntil: 0,
  misses: 0,
  memories: [],
};
export const captions: Record<Moment, string> = {
  touch: 'La primera vez que acercaste la mano, se quedó muy quieto.',
  loss: 'Al volver de una derrota se sentó en el banco, de espaldas.',
  comfort: 'Te sentaste a su lado después de perder. Se recargó en tu mano.',
  catch: 'Por fin atrapó la pelota roja. Tardó un poco en devolvértela.',
  bank: 'Descubrieron que también se vale pasar la pelota contra la pared.',
  rally: 'Tres pases seguidos sin dejarla caer.',
  duet: 'Le seguiste el juego. Tres veces señaló una pared y tres veces acertaste.',
  gift: 'Marcó la pelota con una estrella y te la dejó en el banco.',
};
export function experience(n: Nucleo, e: Experience, now: number): Nucleo {
  const l = { ...(n.life ?? initialLife) };
  function remember(kind: Moment) {
    if (!l.memories.some((m) => m.kind === kind)) l.memories = [{ kind, at: now }, ...l.memories];
  }
  if (e.kind === 'loss') {
    l.sadUntil = now + 90000;
    remember('loss');
  } else if (e.kind === 'touch') {
    if (now < l.spaceUntil) return n;
    l.pressure = l.touched !== undefined && now - l.touched < 1700 ? l.pressure + 1 : 1;
    l.touched = now;
    const patience = { Gato: 2, Abeja: 3, Oso: 4 }[n.medal ?? 'Oso'];
    if (l.pressure > patience + Number(l.affection >= 5)) {
      l.spaceUntil = now + 7500;
      l.pressure = 0;
    } else {
      remember('touch');
      if (l.sadUntil > now) remember('comfort');
      l.sadUntil = 0;
      if (l.pressure === 1) l.affection = Math.min(12, l.affection + 1);
    }
  } else if (e.kind === 'catch') {
    l.misses = 0;
    l.catches++;
    l.sides = { ...l.sides, [e.side]: l.sides[e.side] + 1 };
    remember('catch');
    if (e.side !== 'center') remember('bank');
    if (e.streak >= 3) remember('rally');
    if (e.tricks === 3) remember('duet');
    if (l.catches >= 5) remember('gift');
  } else l.misses = Math.min(4, l.misses + 1);
  return { ...n, life: l };
}
export function habit(l: Life) {
  const { left, right, center } = l.sides;
  if (left >= 3 && left > Math.max(right, center)) return -1;
  if (right >= 3 && right > Math.max(left, center)) return 1;
  return 0;
}
export function initiative(n: Nucleo, now: number, tick: number) {
  const l = n.life ?? initialLife;
  if (now < l.spaceUntil) return 'space';
  if (now < l.sadUntil) return l.memories.some((m) => m.kind === 'comfort') ? 'hand' : 'sad';
  if (l.misses >= 2 && tick % 3 === 0) return 'retry';
  const social = l.affection + (n.medal === 'Oso' ? 3 : 0);
  const playful = Math.min(10, l.catches) + (n.medal === 'Abeja' ? 3 : 0);
  const favorite = social > playful ? 'hand' : playful > 0 ? 'ball' : 'watch';
  if (!tick) return favorite;
  // Utility varies per animal and time slot, reproducibly without a global RNG.
  const scores = {
    hand: 2 + social * 0.45,
    ball: 2 + playful * 0.45,
    watch: n.medal === 'Gato' ? 5 : 3,
    rest: n.energy < 25 ? 7 : 2,
    inspect: l.catches >= 5 ? 5 : 3,
  };
  type Choice = keyof typeof scores;
  let best: Choice = 'watch';
  let high = -1;
  for (const [index, key] of (Object.keys(scores) as Choice[]).entries()) {
    let x = n.seed ^ Math.imul(tick, 2654435761) ^ Math.imul(index + 1, 1597334677);
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
    const score = scores[key] + ((x >>> 0) / 4294967296) * 10;
    if (score > high) {
      high = score;
      best = key;
    }
  }
  return best;
}
