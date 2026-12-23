import { expect, it } from 'vitest';
import {
  bootstrapNewGame, gameReducer, INITIAL_STATE, prizes, resolveInitialSave, type GameState,
} from '../app/gameState';
import { finishLeague, opening } from '../duelo/league';

const now = 60000;
const enter = { type: 'leagueStart', now } as const;
const leave = { type: 'leave', now } as const;
const free = { type: 'start', rival: 'chatarra-novata', now } as const;
const pulse = { type: 'move', now, input: {
  kind: 'play', side: 'a', uid: 'core-pulso-basico', target: 'head',
} } as const;

function reload({ save }: GameState) {
  return gameReducer(INITIAL_STATE, {
    type: 'hydrate', save: resolveInitialSave(structuredClone(save), 100, now),
  });
}
function home() {
  const save = bootstrapNewGame(7, 0);
  save.nucleos[0].name = 'Tuerca';
  return reload({ ...INITIAL_STATE, save });
}

function win(start: GameState, disarm = false) {
  const state = structuredClone(start);
  const rival = state.save!.arena!.b.pieces;
  if (disarm) Object.assign(rival.rightArm, { hp: 0, broken: true });
  rival.head.hp = 1;
  rival.head.shield = 0;
  const won = gameReducer(state, pulse);
  expect(won.save!.arena!.winner).toBe('a');
  return won;
}
function claim(s: GameState) {
  return gameReducer(s, { type: 'claim', model: prizes(s.save!).cards[0].id, now });
}

it.each([true, false])('Remache recuerda el desarme (%s) tras dos recargas', disarmed => {
  const first = gameReducer(home(), enter);
  expect(first.save!.arena!.b.name).toBe('Remache');
  expect(gameReducer(first, enter)).toBe(first);
  const pending = reload(win(first, disarmed));
  expect(gameReducer(pending, enter)).toBe(pending);
  expect(gameReducer(pending, free)).toBe(pending);
  const second = gameReducer(claim(pending), enter);
  expect(second.save!.arena!.b.name).toBe('Yunque');
  const final = reload(gameReducer(claim(win(second)), enter));
  const duel = final.save!.arena!;
  expect(final.screen).toBe('arena');
  expect(duel.b.name).toBe('Remache');
  expect(duel.b.pieces.head.modelId).toBe('visor-guerra');
  expect(duel.b.pieces.rightArm.modelId).toBe(disarmed ? 'hoja' : 'lanzador');
  expect(duel.aiPattern.id).toBe(disarmed ? 'fantasma' : 'puno');
  const end = reload(win(final));
  expect(end.save!.league).toMatchObject({ titles: 1, unbeaten: 1, wins: 3 });
  expect(gameReducer(end, pulse)).toBe(end);
  expect(gameReducer(end, enter)).toBe(end);
  const paid = claim(end);
  expect(claim(paid)).toBe(paid);
  const again = gameReducer(reload(paid), enter);
  expect(again.save!.league).toMatchObject({ titles: 1, unbeaten: 1, wins: 0, changes: 0 });
  expect(again.save!.league!.adaptation).toBeUndefined();
  expect(again.save!.library!.collection).toHaveLength(33);
  expect(again.save!.memories?.filter(m => m.includes('ganó la copa'))).toHaveLength(1);
});

it('perder, reparar, cambiar un brazo y retirarse conserva el pase pero cuesta el invicto', () => {
  let s = gameReducer(claim(win(gameReducer(home(), enter))), enter);
  for (let i = 0; i < 100 && s.save!.arena!.phase !== 'finished'; i++)
    s = gameReducer(s, { type: 'move', input: { kind: 'pass', side: 'a' }, now });
  expect(s.save!.league).toMatchObject({ wins: 1, losses: 1, setback: 'loss' });
  expect(gameReducer(s, enter)).toBe(s);
  s = gameReducer(reload(s), { type: 'mend', now });
  s = gameReducer(s, { type: 'setLoadout', now, loadout: {
    ...s.save!.loadout!, rightArm: 'martillo-hidraulico',
  } });
  s = gameReducer(s, enter);
  expect(s.save!.league!.changes).toBe(1);
  s = gameReducer(s, leave);
  expect(gameReducer(s, leave)).toBe(s);
  expect(s.save!.league).toMatchObject({ wins: 1, losses: 2, setback: 'quit' });
  const next = gameReducer(reload(s), enter);
  expect(next.save!.arena!.b.name).toBe('Yunque');
  const end = win(gameReducer(claim(win(next)), enter));
  expect(end.save!.league).toMatchObject({ wins: 3, titles: 1, unbeaten: 0, changes: 1 });
});

it('un duelo libre no avanza la liga ni permite saltar a la final', () => {
  const one = claim(win(gameReducer(home(), enter)));
  expect(gameReducer(one, { ...free, rival: 'liga-final' })).toBe(one);
  const freeWin = claim(win(gameReducer(one, free)));
  expect(freeWin.save!.league).toEqual(one.save!.league);
  expect(gameReducer(freeWin, enter).save!.arena!.b.name).toBe('Yunque');
});

it('un empate no otorga una copa ni quita el invicto', () => {
  const duel = gameReducer(home(), enter).save!.arena!;
  const run = { ...opening, wins: 2 as const };
  expect(finishLeague(run, { ...duel, draw: true })).toEqual({ ...run, setback: 'draw' });
});

it('migra v4 durante un duelo libre sin tocar su estado', () => {
  const s = gameReducer(home(), free);
  const restored = reload({ ...s, save: { ...s.save!, schemaVersion: 4 } });
  expect(restored.save!.arena).toEqual(s.save!.arena);
  expect(restored.save!.league).toBeUndefined();
  expect(restored.save!.schemaVersion).toBe(7);
});

it('cada plano se acredita una sola vez incluso si omites las tres cartas',()=>{
  const skip = {type:'claim',model:'skip',now} as const;
  let current = home();
  for (const plan of ['torso-reactor','interceptor','lanzador-barrio']) {
    const pending = reload(win(gameReducer(current,enter),true));
    expect(prizes(pending.save!).plan).toBe(plan);
    current = reload(gameReducer(pending,skip));
    expect(current.save?.ownedModels?.filter(m=>m===plan)).toHaveLength(1);
    expect(current.save?.blueprint).toBe(plan);
    expect(gameReducer(current,skip)).toBe(current);
  }
  const next = gameReducer(current,enter);
  expect(next.save?.blueprint).toBeUndefined();
  expect(prizes(win(next).save!).plan).toBeUndefined();
});

it('Yunque mantiene su plano mientras conserve ambos martillos',()=>{
  const first = claim(win(gameReducer(home(),enter)));
  const second = gameReducer(first,enter);
  expect(prizes(win(second).save!).plan).toBeUndefined();
  expect(prizes(second.save!).plan).toBeUndefined();
});

it('el primer cambio cuenta los duelos anteriores y persiste',()=>{
  const first = claim(win(gameReducer(home(),enter)));
  const loadout = {...first.save!.loadout!,torso:'torso-reactor'};
  const changed = reload(gameReducer(first,{type:'setLoadout',loadout,now}));
  expect(changed.save?.firstChange).toBe(1);
  expect(gameReducer(changed,enter).save?.arena?.a.pieces.torso.modelId).toBe('torso-reactor');
});

it('equips a chosen reward explicitly and guarantees its next opening draw',()=>{
  const pending=win(gameReducer(home(),enter));
  const reward=prizes(pending.save!).cards[0].id;
  const paid=gameReducer(pending,{type:'claim',model:reward,now,equip:true});
  const second=gameReducer(paid,enter);
  expect(second.save?.arena?.a.hand.some(c=>c.cardId===reward)).toBe(true);
  expect(gameReducer(paid,{type:'claim',model:reward,now,equip:true})).toBe(paid);
});
