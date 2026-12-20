import { expect, it } from 'vitest';
import { applyInput, createDuel, fighterSetup, pieceModel, STARTER_PLAYER } from './index';
import { assemble, frames } from './frames';
import type { Slot } from '../shared';
import type { DuelState } from './types';
import type { Loadout } from './rivals';

function arena(parts: Partial<Record<Slot, string>>, ...cards: string[]) {
  const kit: Loadout = { ...STARTER_PLAYER };
  for (const [slot, id] of Object.entries(parts)) kit[slot as Slot] = pieceModel(id);
  const s = createDuel({
    seed: 46,
    sideA: fighterSetup('p','n','Luz',kit),
    sideB: fighterSetup('b','m','Sol',STARTER_PLAYER),
  });
  if (cards.length) s.a.hand = cards.map(cardId => ({
    cardId, uid: cardId, source: 'core', sourceModelId: 'program',
  }));
  return s;
}
function play(s: DuelState, uid: string, target: Slot = 'rightArm') {
  return applyInput(s, {kind:'play',side:'a',uid,target});
}

it.each(frames)('%s puede abrir un combate con sus quince cartas', frame => {
  const {a} = arena(assemble(frame));
  expect(a.hand.length + a.deck.length).toBe(15);
  expect(new Set([...a.hand,...a.deck].map(c=>c.uid)).size).toBe(15);
});

it('Radar potencia el ataque tras moverse y respeta la interferencia', () => {
  const s = arena({head:'Felino-head'}, 'replegarse', 'rafaga');
  const ready = play(s, 'replegarse');
  expect(play(ready,'rafaga').b.pieces.rightArm.hp).toBe(16);
  ready.a.pieces.head.disabledTtl = 1;
  expect(play(ready,'rafaga').b.pieces.rightArm.hp).toBe(20);
});

it('el escudo potencia solo el disparo del Obús', () => {
  const s = arena({leftArm:'Tanque-arm'}, 'bunker', 'rafaga');
  const ready = play(s,'bunker');
  const shot = ready.a.hand[0];
  expect(play(ready,shot.uid).b.pieces.rightArm.hp).toBe(20);
  shot.source = 'leftArm';
  shot.sourceModelId = 'Tanque-arm';
  expect(play(ready,shot.uid).b.pieces.rightArm.hp).toBe(15);
});

it('Ojos compuestos roba al consumir la marca una sola vez', () => {
  const s = arena({head:'Mantis-head'},'marcar','rafaga','corte');
  const hit = play(play(s,'marcar'),'rafaga');
  expect(hit.a.hand).toHaveLength(2);
  expect(play(hit,'corte').a.hand).toHaveLength(1);
  expect(s.a.hand).toHaveLength(3);
});

it('Caparazón convierte Despiece en escudo salvo si se rompió el torso', () => {
  const s = arena({torso:'Escarabajo-torso'},'despiece');
  expect(play(s,'despiece').a.pieces.head.shield).toBe(12);
  s.a.pieces.torso.broken = true;
  expect(play(s,'despiece').a.pieces.head.shield).toBe(0);
});

it('Reactor devuelve energía al cruzar 70 una vez por ronda y nunca en fusión', () => {
  const s = arena({torso:'torso-reactor'},'inyeccion','ventilar','arranque');
  s.a.heat = 41;
  const hot = play(s,'inyeccion');
  expect(hot.a.energy).toBe(3);
  const cooled = play(hot,'ventilar');
  expect(play(cooled,'arranque').a.energy).toBe(cooled.a.energy);
  s.a.heat = 69;
  expect(play(s,'arranque').a.energy).toBe(3);
});

import { signatureStatus } from './signatures';
it('previews an honest chassis signature and emits an event only when the passive triggers',()=>{
  const s=arena({head:'Felino-head'},'replegarse','rafaga');
  expect(signatureStatus(s.a,s.b)[0].status).toBe('prepare');
  const ready=play(s,'replegarse');
  expect(signatureStatus(ready.a,ready.b)[0].status).toBe('ready');
  const attack=play(ready,'rafaga');
  expect(attack.log.filter(e=>e.type==='passive').map(e=>e.text)).toContain('Acecho felino · +4 daño');
  ready.a.pieces.head.disabledTtl=1;
  expect(signatureStatus(ready.a,ready.b)[0].status).toBe('offline');
  expect(play(ready,'rafaga').log.filter(e=>e.type==='passive')).toHaveLength(0);
});
it('mantis and beetle make their existing resource bonuses observable',()=>{
  const s=arena({head:'Mantis-head'},'marcar','rafaga');
  expect(play(play(s,'marcar'),'rafaga').log.some(e=>e.type==='passive' && e.text?.includes('Roba 1'))).toBe(true);
  const b=arena({torso:'Escarabajo-torso'},'despiece');
  expect(play(b,'despiece').log.some(e=>e.type==='passive' && e.text?.includes('+12 escudo'))).toBe(true);
});
