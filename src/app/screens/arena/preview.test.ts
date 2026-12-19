import { it, expect } from 'vitest';
import { applyInput, createDuel, fighterSetup, STARTER_PLAYER, DUEL_SLOTS } from '../../../duelo';
import { incomingDamage, previewTurn, defensiveOption } from './preview';

it('muestra la pérdida real al pasar, respeta defensas y no consume el turno', () => {
  const side = fighterSetup('p', 'n', 'Riel', STARTER_PLAYER);
  const duel = createDuel({seed:45, sideA:side, sideB:side});
  const snapshot = structuredClone(duel);
  const loss = incomingDamage(duel);
  expect(duel).toEqual(snapshot);
  expect(Object.keys(loss).length).toBeGreaterThan(0);
  const pass = {kind:'pass', side:'a'} as const;
  let next = applyInput(duel,pass);
  while (next.phase === 'reactionWindow') next = applyInput(next,pass);
  for (const k of DUEL_SLOTS) {
    expect(loss[k] ?? 0).toBe(duel.a.pieces[k].hp - next.a.pieces[k].hp);
    duel.a.pieces[k].shield = 200;
  }
  expect(incomingDamage(duel)).toEqual({});
});

it('avisa de fusión solo si el motor apaga al robot', () => {
  const side = fighterSetup('p', 'n', 'Riel', STARTER_PLAYER);
  const duel = createDuel({seed:45, sideA:side, sideB:side});
  duel.a.heat = 80;
  const card = duel.a.hand[0];
  card.cardId = 'inyeccion';
  const input = {kind:'play', side:'a', uid:card.uid, target:'head'} as const;
  expect(previewTurn(duel,input).fusion).toBe(true);
  duel.a.fuse = true;
  expect(previewTurn(duel,input).fusion).toBe(false);
  expect(duel.a.heat).toBe(80);
});

it('sugiere una defensa solo si realmente evita la rotura',()=>{
  const side = fighterSetup('p','n','Riel',STARTER_PLAYER);
  const duel = createDuel({seed:45,sideA:side,sideB:side});
  duel.a.hand = [{...duel.a.hand[0],cardId:'guardia'}];
  duel.a.pieces.rightArm.hp = 5;
  duel.intention = {side:'b',steps:[{source:'rightArm',cardId:'rafaga',target:'rightArm',resolved:false}]};
  expect(defensiveOption(duel,incomingDamage(duel))).toContain('Guardia');
  duel.intention.steps[0].cardId='misil';
  expect(defensiveOption(duel,incomingDamage(duel))).toBeUndefined();
});
