import type { Nucleo } from '../shared';
import { initiative, initialLife } from './companion';

export type BattleStory = {
  rival: string;
  won: boolean;
  draw: boolean;
  card?: string;
  piece?: string;
  assist?: string;
};
export type Ritual =
  | { kind: 'nap' | 'mended' | 'charge' | 'greeting' }
  | { kind: 'tune'; notes: number[] }
  | { kind: 'battle'; battle: BattleStory };
export interface Keepsakes {
  tune?: number[];
  greetings?: number;
  battle?: BattleStory;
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
export function act(n: Nucleo, now: number, tick: number, damaged: boolean) {
  const l = n.life ?? initialLife;
  const k = l.keepsakes;
  const base = initiative(n, now, tick);
  if (base === 'space') return base;
  const cue = reaction(k, now);
  if (cue) return cue;
  if (now < l.sadUntil) return base;
  if (damaged && tick % 3 === 0) return 'repair';
  if (n.energy < 25 && tick % 3 === 0) return 'tired';
  if (tick === 0) return k?.greetings ? 'salute' : base;
  // Interleave learned routines with utility choices. Never repeat the same vignette twice.
  if (tick % 2 === 0) return base;
  const choices = ['Oso', 'Abeja', 'Gato'] as const;
  const signature = ({ Oso: 'warm', Abeja: 'juggle', Gato: 'stalk' } as const)[
    n.medal ?? choices[n.seed % 3]
  ];
  const acts = [signature, 'stretch'] as const;
  const repertoire = [
    ...acts,
    ...(k?.tune ? ['hum' as const] : []),
    ...(k?.battle ? ['practice' as const] : []),
    ...(k?.greetings ? ['salute' as const] : []),
  ];
  return repertoire[Math.floor(tick / 2) % repertoire.length];
}
export type Act = ReturnType<typeof act>;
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
