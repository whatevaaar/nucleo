import { expect, it } from 'vitest';
import { STARTER_PLAYER, pieceModel } from '../../duelo';
import { change, profile, tradeoffs } from './kit';

const skill = {level: 2, focus: 'melee'} as const;
it('incluye copias y programas en la curva, pero solo admite piezas en la señal', () => {
  const base = profile(STARTER_PLAYER, [], skill);
  const programs = profile(STARTER_PLAYER, ['inyeccion', 'inyeccion'], skill);
  expect(programs.curve[1]).toBe(base.curve[1] + 2);
  expect(programs.heat).toBe(base.heat + 60);
  expect(programs.calls).toBe(base.calls);
  expect(programs.curve.reduce((a,b) => a+b)).toBe(17);
});

it('cambiar Hoja por Martillo elimina la cadena de esquiva y suma dos Aplastar', () => {
  const hammer = {...STARTER_PLAYER, rightArm:pieceModel('martillo-hidraulico')};
  const old = profile(STARTER_PLAYER, [], skill);
  const next = profile(hammer, [], skill);
  expect(old.combos.join()).toContain('Corte');
  expect(next.combos.join()).not.toContain('Corte');
  expect(next.heat).toBe(old.heat + 50);
  expect(tradeoffs(old,next)).toEqual(['Pierdes 1 reacción','+2 cartas de coste ≥2','Más calor al jugar (+50 en el mazo)']);
  expect(tradeoffs(old,old)).toEqual([]);
  expect(change(3, 4)).toBe('3→4');
  expect(change(3, 3)).toBe('3');
});

it('admite una curva sin costes altos al comparar',()=>{
  const base=profile(STARTER_PLAYER,[],skill);
  const light={...base,curve:[3,12]};
  expect(tradeoffs(light,light)).toEqual([]);
});

import { comboDelta } from './kit';
it('explains new and lost mounted synergies without promising absent ones',()=>{
  const old = profile(STARTER_PLAYER,[],skill);
  const next = profile({...STARTER_PLAYER,rightArm:pieceModel('martillo-hidraulico')},[],skill);
  expect(comboDelta(old,next).join()).toMatch(/Pierdes:.*Corte/);
  expect(comboDelta(old,old)).toEqual([]);
});
