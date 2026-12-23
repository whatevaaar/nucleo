import { traits } from './agency';
import type { Nucleo, Slot } from '../shared';
import { initialLife } from './companion';

export type BattleStory = {
  history?: import('./battleMemory').BattleMemory;
  rival: string;
  won: boolean;
  draw: boolean;
  card?: string;
  piece?: string;
  assist?: string;
};
export type Ritual =
  | { kind: 'nap' | 'charge' | 'greeting' }
  | { kind: 'mended'; pieces?: string[]; rival?: string }
  | { kind: 'tune'; notes: number[] }
  | { kind: 'battle'; battle: BattleStory };
export interface Keepsakes {
  tune?: number[];
  greetings?: number;
  battle?: BattleStory;
  repair?: { pieces: string[]; rival?: string };
  battles?: import('./battleMemory').BattleMemory;
  recent?: { kind: Ritual['kind']; at: number };
}
function reaction(k: Keepsakes | undefined, now: number) {
  const recent = k?.recent;
  if (!recent || now < recent.at || now - recent.at >= (recent.kind === 'nap' ? 8500 : 4700))
    return;
  if (recent.kind === 'battle') return k?.battle?.won ? ('victory' as const) : undefined;
  return (
    { mended: 'test', nap: 'nap', charge: 'charge', tune: 'hum', greeting: 'salute' } as const
  )[recent.kind];
}
type Routine =
  | 'invite'
  | 'watch'
  | 'rest'
  | 'stretch'
  | 'practice'
  | 'hum'
  | 'hand'
  | 'salute'
  | 'ball'
  | 'inspect'
  | 'retry'
  | 'warm'
  | 'juggle'
  | 'stalk'
  | 'repair'
  | 'tired';
export type History = { count: number; recent: Routine[] };
export function advance(h: History | undefined, pose: Routine): History {
  return { count: (h?.count ?? 0) + 1, recent: [pose, ...(h?.recent ?? [])].slice(0, 4) };
}
function sample(seed: number, index: number) {
  let x = seed ^ Math.imul(index + 1, 0x9e3779b1);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
export function eligible(n: Nucleo, broken: readonly Slot[]) {
  const l = n.life ?? initialLife;
  const k = l.keepsakes;
  const arms = !broken.includes('leftArm') && !broken.includes('rightArm');
  const mobile = !broken.includes('legs');
  const inviteWeight = n.medal === 'Abeja' ? 7 : n.medal === 'Oso' ? 4 : 5;
  const weights: Partial<Record<Routine, number>> = {
    invite: n.medal && arms && (mobile || n.medal !== 'Gato') ? inviteWeight : 0,
    watch: n.medal === 'Gato' ? 4 : 2,
    rest: n.energy < 25 ? 8 : n.medal === 'Oso' ? 4 : 2,
    inspect: l.catches >= 5 ? 4 : 1,
    ball: mobile && arms ? 2 + Math.min(l.catches, 6) : 0,
    retry: mobile && arms && l.misses >= 2 ? 7 : 0,
    hand: arms ? (n.medal === 'Oso' ? 5 : 2) + Math.min(l.affection, 6) : 0,
    stretch: arms ? 2 : 0,
    hum: k?.tune ? (n.medal === 'Abeja' ? 9 : 5) : 0,
    practice: k?.battle && arms ? 5 : 0,
    salute: k?.greetings && arms ? 5 : 0,
    repair: broken.length ? 9 : 0,
    tired: n.energy < 25 ? 8 : 0,
    warm: n.medal === 'Oso' && arms ? 9 : 0,
    juggle: n.medal === 'Abeja' && arms ? 9 : 0,
    stalk: n.medal === 'Gato' ? 9 : 0,
  };
  const t=traits(n);
  if (arms) { weights.hand! += t.care; weights.practice! += k?.battle ? t.courage : 0; }
  weights.watch! += t.curiosity;
  weights.rest! += Math.floor(t.care/2);
  return weights;
}
export function choose(n: Nucleo, broken: readonly Slot[]) {
  const history = n.life?.history;
  const count = history?.count ?? 0;
  const weights = eligible(n, broken);
  const candidates = (Object.keys(weights) as Routine[])
    .map((pose) => {
      const family = (name: Routine) => (name === 'retry' ? 'ball' : name);
      const age = history?.recent.findIndex((item) => family(item) === family(pose)) ?? -1;
      if (pose === 'invite' && age >= 0 && age < 3) return { pose, weight: 0 };
      return { pose, weight: (weights[pose] ?? 0) * ([0, 0.16, 0.38, 0.68][age] ?? 1) };
    })
    .filter((item) => item.weight > 0);
  const total = candidates.reduce((sum, item) => sum + item.weight, 0);
  let draw = total * sample(n.seed, count * 2);
  let pose: Routine = 'rest';
  for (const item of candidates) {
    draw -= item.weight;
    if (draw < 0) {
      pose = item.pose;
      break;
    }
  }
  const [minimum, spread] =
    pose === 'watch' ? [1000, 2000] : pose === 'rest' ? [3000, 9000] : [4000, 6000];
  const duration =
    pose === 'invite' ? 9200 : Math.round(minimum + spread * sample(n.seed, count * 2 + 1));
  return { pose, duration, trace: import.meta.env.DEV ? candidates : undefined };
}
export function immediate(n: Nucleo, now: number, broken: readonly Slot[]) {
  const l = n.life ?? initialLife;
  if (now < l.spaceUntil) return 'space';
  const sinceLoss = now - (l.sadUntil - 90000);
  const recovering = l.sadUntil > 0 && sinceLoss >= 0 && sinceLoss < 15000;
  if (
    n.medal === 'Oso' &&
    recovering &&
    sinceLoss < 9200 &&
    !broken.includes('leftArm') &&
    !broken.includes('rightArm')
  )
    return 'invite';
  if (n.medal === 'Oso' && recovering) return 'rest';
  if (recovering)
    return l.memories.some((m) => m.kind === 'comfort') && !broken.includes('leftArm')
      ? 'hand'
      : 'sad';
  const cue = reaction(l.keepsakes, now);
  if (cue === 'salute' && broken.includes('leftArm')) return 'watch';
  return cue;
}
export type Act = Routine | NonNullable<ReturnType<typeof immediate>>;
export function voice(n: Nucleo, pose: Act) {
  const life = n.life ?? initialLife;
  const familiar = life.memories.length >= 3 && n.playerName;
  const battle = life.keepsakes?.battle;
  const lines: Partial<Record<Act, string>> = {
    warm: familiar ? '¿Tienes frío?' : '( ˘.˘ )',
    juggle: familiar ? '¡Uno más!' : 'o.o!',
    stalk: '¬.¬ … !',
    stretch: '~ ~',
    practice: battle?.assist ?? battle?.card ?? '!!',
    victory: '\\o/',
    repair: '⚙ ?',
    inspect: life.keepsakes?.battles?.favorite ? '(^.^)' : undefined,
    charge: '▰▰▰',
    nap: 'z Z',
    tired: '▱ …',
    test: familiar ? '¡Como nuevo!' : '(^.^)/',
    salute: familiar ? n.playerName + '!' : '(^.^)/',
    hum: life.keepsakes?.tune?.map((v) => ['▂', '▄', '▇'][v]).join(' '),
  };
  return lines[pose];
}
export const echo = {
  Oso: 'Esas manos ya conocían el tamaño de unas manoplas. Hoy aprendieron el de tu mano.',
  Abeja: 'En el viejo taller eran seis voces. Dejó un compás vacío para ti.',
  Gato: 'Las tres notas de aquella ventana eran una llamada. Ahora también reconoce la tuya.',
};
