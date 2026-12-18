import { it, expect } from 'vitest';
import type { Nucleo, Slot } from '../shared';
import { bootstrapNewGame } from './gameState';
import { experience, initialLife } from './companion';
import { advance, choose, immediate } from './ritual';

const original = bootstrapNewGame(5, 0).nucleos[0];
for (const medal of ['Oso', 'Abeja', 'Gato'] as const) {
  for (const scenario of ['fresh', 'experienced', 'damage', 'loss']) {
    it(medal + ' · ' + scenario + ' · 100 seeds', () => {
      const starts = new Set<string>();
      const frequency: Record<string, number> = {};
      let decisions = 0,
        repeats = 0,
        invalid = 0,
        maxWait = 0,
        total = 0;
      for (let seed = 1; seed <= 100; seed++) {
        const broken: Slot[] = scenario === 'damage' ? ['legs', 'leftArm'] : [];
        let n: Nucleo = { ...original, seed, medal, stage: 'hatched', life: { ...initialLife } };
        if (scenario === 'experienced') {
          n = experience(n, { kind: 'tune', notes: [0, 2, 1, 0] }, -5000);
          n = experience(n, { kind: 'greeting' }, -5000);
          n = experience(
            n,
            { kind: 'battle', battle: { won: true, draw: false, rival: 'Sol' } },
            -5000,
          );
          for (let j = 0; j < 5; j++)
            n = experience(n, { kind: 'catch', side: 'left', streak: j }, -5000);
        }
        if (scenario === 'loss') n = experience(n, { kind: 'loss' }, 0);
        let last = '',
          elapsed = 0,
          first = true;
        while (elapsed < 180000) {
          const cue = immediate(n, elapsed, broken);
          if (cue) {
            elapsed += 500;
            continue;
          }
          const d = choose(n, broken);
          if (first) starts.add(d.pose);
          first = false;
          const family = d.pose === 'retry' ? 'ball' : d.pose;
          if (last === family) repeats++;
          if (d.pose === 'invite' && n.life?.history?.recent.slice(0, 3).includes('invite'))
            invalid++;
          if (
            broken.length &&
            [
              'hand',
              'salute',
              'stretch',
              'practice',
              'juggle',
              'warm',
              'invite',
              'ball',
              'retry',
            ].includes(d.pose)
          )
            invalid++;
          if (d.pose === 'hum' && !n.life?.keepsakes?.tune) invalid++;
          if (d.pose === 'practice' && !n.life?.keepsakes?.battle) invalid++;
          last = family;
          frequency[d.pose] = (frequency[d.pose] ?? 0) + 1;
          maxWait = Math.max(maxWait, d.duration);
          total += d.duration;
          decisions++;
          elapsed += d.duration;
          n = { ...n, life: { ...n.life!, history: advance(n.life?.history, d.pose) } };
        }
        expect([n.bond, n.energy]).toEqual([original.bond, original.energy]);
      }
      expect(invalid + repeats).toBe(0);
      expect(starts.size).toBeGreaterThanOrEqual(4);
      expect(maxWait).toBeLessThanOrEqual(12000);
      console.info(
        'sample',
        medal,
        scenario,
        decisions,
        starts.size,
        Math.round(total / decisions),
        maxWait,
        JSON.stringify(frequency),
      );
    });
  }
}
it('retains quiet time between invitations', () => {
  const n: Nucleo = {
    ...original,
    medal: 'Gato',
    stage: 'hatched',
    life: { ...initialLife, history: { count: 5, recent: ['watch', 'rest', 'invite'] } },
  };
  for (let seed = 0; seed < 100; seed++) expect(choose({ ...n, seed }, []).pose).not.toBe('invite');
});
