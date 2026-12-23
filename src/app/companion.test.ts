import { describe, it, expect } from 'vitest';
import { bootstrapNewGame, loadWithDecayAndHatching } from './gameState';
import { experience, habit, initiative } from './companion';
import { launch, step } from './ball';
import type { Nucleo } from '../shared';
const save = bootstrapNewGame(13, 1000);
const cat: Nucleo = { ...save.nucleos[0], stage: 'hatched', medal: 'Gato' };
describe('vida en el taller', () => {
  it('acepta partidas previas y diferencia las medallas', () => {
    expect(initiative(cat, 1000, 0)).toBe('watch');
    expect(initiative({ ...cat, medal: 'Oso' }, 1000, 0)).toBe('hand');
    expect(initiative({ ...cat, medal: 'Abeja' }, 1000, 0)).toBe('ball');
  });
  it('pide espacio sin prolongar la espera ni castigar el vínculo', () => {
    let n = cat;
    for (let at = 1; at <= 3; at++) n = experience(n, { kind: 'touch' }, at);
    expect(initiative(n, 4, 0)).toBe('space');
    expect(experience(n, { kind: 'touch' }, 5)).toBe(n);
    expect(initiative(n, 8000, 0)).toBe('hand');
    expect(n.bond).toBe(cat.bond);
  });
  it('recuerda cómo lo consolaste', () => {
    const sad = experience(cat, { kind: 'loss' }, 5);
    expect(initiative(sad, 10, 0)).toBe('sad');
    const calm = experience(sad, { kind: 'touch' }, 20);
    expect(initiative(experience(calm, { kind: 'loss' }, 40), 41, 0)).toBe('hand');
    expect(initiative(sad, 100000, 0)).toBe('watch');
  });
  it('conserva hábitos y recuerdos únicos al volver y puede cambiar de costumbre', () => {
    let n = cat;
    for (let i = 1; i <= 5; i++)
      n = experience(n, { kind: 'catch', side: 'left', streak: i }, 1000 + i);
    const loaded = loadWithDecayAndHatching(structuredClone({ ...save, nucleos: [n] }), 2000)
      .nucleos[0];
    expect(habit(loaded.life!)).toBe(-1);
    expect(loaded.life!.memories.map((m) => m.kind)).toEqual(['gift', 'rally', 'bank', 'catch']);
    expect(initiative(loaded, 2000, 0)).toBe('ball');
    for (let i = 1; i <= 6; i++)
      n = experience(n, { kind: 'catch', side: 'right', streak: i }, 3000 + i);
    expect(habit(n.life!)).toBe(1);
    expect(cat.life).toBeUndefined();
  });
  it.each([0, -42, 42])('resuelve el pase %i una vez y devuelve la pelota', (dx) => {
    const b = launch(50, dx, -52);
    const results = [];
    for (let i = 0; i < 300; i++) {
      const outcome = step(b, cat, 1 / 120);
      if (outcome) results.push([outcome, b.side]);
    }
    expect(results).toEqual([['catch', dx === 0 ? 'center' : dx < 0 ? 'left' : 'right']]);
    expect(b.phase).toBe('ready');
  });
});

it('a first shared gesture earns trust exactly once without grinding touch', async()=>{
  const { sharedExperience } = await import('./companion');
  const { signalFor } = await import('../duelo/signal');
  const first=sharedExperience(cat,experience(cat,{kind:'catch',side:'center',streak:1},100));
  expect(first.bond).toBe(18);
  expect(signalFor(first).level).toBe(1);
  const next=sharedExperience(first,experience(first,{kind:'catch',side:'center',streak:2},101));
  expect(next.bond).toBe(18);
});
