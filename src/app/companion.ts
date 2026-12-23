import type { Ritual, Keepsakes } from './ritual';
import { decide, type Agency, type Answer } from './agency';
import { withBond } from '../nucleo';
import type { Nucleo } from '../shared';

export type Side = 'left' | 'right' | 'center';
export type Moment =
  | 'pass'
  | 'ending'
  | 'palm'
  | 'touch'
  | 'loss'
  | 'comfort'
  | 'catch'
  | 'bank'
  | 'rally'
  | 'gift'
  | 'duet'
  | 'tune'
  | 'nap'
  | 'mended'
  | 'greeting';
export type Experience =
  | { kind: 'reply'; direction: Side; note: number }
  | Ritual
  | { kind: 'agency'; id: string; answer: Answer }
  | { kind: 'touch' }
  | { kind: 'loss' }
  | { kind: 'miss' }
  | { kind: 'catch'; side: Side; streak: number; tricks?: number };
export interface Life {
  agency?: Agency;
  history?: import('./ritual').History;
  keepsakes?: Keepsakes;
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
  pass: 'Te pasó la pelota sin que se lo pidieras. Se la devolviste.',
  ending: 'Dejó un silencio y tú le diste un final a su compás.',
  palm: 'Se quedó con tu mano entre las suyas hasta que entró en calor.',
  tune: 'Guardó una melodía tuya en la medalla.',
  nap: 'Se durmió a tu lado con el ventilador casi en silencio.',
  mended: 'Probó la pieza recién ajustada. Luego te ofreció chocar los cinco.',
  greeting: 'Inventaron un saludo para cuando vuelvas al taller.',
  touch: 'La primera vez que acercaste la mano, se quedó muy quieto.',
  loss: 'Al volver de una derrota se sentó en el banco, de espaldas.',
  comfort: 'Te sentaste a su lado después de perder. Se recargó en tu mano.',
  catch: 'Por fin atrapó la pelota roja. Tardó un poco en devolvértela.',
  bank: 'Descubrieron que también se vale pasar la pelota contra la pared.',
  rally: 'Tres pases seguidos sin dejarla caer.',
  duet: 'Le seguiste el juego. Tres veces señaló una pared y tres veces acertaste.',
  gift: 'Marcó la pelota con una estrella y te la dejó en el banco.',
};
// Shared first experiences unlock trust, not a farmable affection currency.
export function hasSharedMoment(n: Nucleo) {
  return !!n.life?.memories.some(m=>['catch','palm','pass','ending','tune','greeting'].includes(m.kind));
}
export function sharedExperience(n:Nucleo,next:Nucleo) {
  return !hasSharedMoment(n) && hasSharedMoment(next) && next.bond<18 ? withBond(next,18) : next;
}
export function experience(n: Nucleo, e: Experience, now: number): Nucleo {
  const l = { ...(n.life ?? initialLife) };
  function remember(kind: Moment) {
    if (!l.memories.some((m) => m.kind === kind)) l.memories = [{ kind, at: now }, ...l.memories];
  }
  if (e.kind === 'agency') {
    const decision = decide(n, e.id, e.answer, now);
    if (!decision) return n;
    l.agency = decision.agency;
    return { ...n, life: l };
  }
  if (e.kind === 'reply') {
    if (now < l.spaceUntil || !n.medal) return n;
    if (n.medal === 'Gato') {
      l.sides = { ...l.sides, [e.direction]: l.sides[e.direction] + 1 };
      remember('pass');
    } else if (n.medal === 'Abeja') {
      if (![0, 1, 2].includes(e.note)) return n;
      const prior = l.keepsakes?.tune ?? [0, 1, 0, 1];
      l.keepsakes = { ...l.keepsakes, tune: [...prior.slice(0, 3), e.note] };
      remember('ending');
    } else {
      remember('palm');
      if (l.sadUntil > now) remember('comfort');
      l.sadUntil = 0;
    }
    return { ...n, life: l };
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
  } else if (e.kind === 'miss') l.misses = Math.min(4, l.misses + 1);
  else {
    return rememberRitual(n, l, e, now, remember);
  }
  return { ...n, life: l };
}
function rememberRitual(
  n: Nucleo,
  l: Life,
  e: Ritual,
  now: number,
  remember: (kind: Moment) => void,
) {
  const k: Keepsakes = { ...l.keepsakes, recent: { kind: e.kind, at: now } };
  if (e.kind === 'battle') {
    const {history,...story} = e.battle;
    if (history) k.battles = history;
    k.battle = story;
    l.agency = { ...l.agency, battleCount: (l.agency?.battleCount ?? 0) + 1 };
    if (e.battle.won || e.battle.draw) l.sadUntil = 0;
  } else if (e.kind === 'tune') {
    if (e.notes.length !== 4 || !e.notes.every((v) => [0, 1, 2].includes(v))) return n;
    k.tune = [...e.notes];
    remember('tune');
  } else if (e.kind === 'greeting') {
    if (now < l.spaceUntil) return n;
    k.greetings = (k.greetings ?? 0) + 1;
    remember('greeting');
  } else if (e.kind === 'mended') {
    if (e.pieces?.length) k.repair = { pieces: [...e.pieces], rival: e.rival };
    remember(e.kind);
  } else if (e.kind === 'nap') remember(e.kind);
  l.keepsakes = k;
  if (e.kind === 'nap') return { ...n, energy: Math.min(100, n.energy + 5), life: l };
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
