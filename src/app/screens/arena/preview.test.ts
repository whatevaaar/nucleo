import { it, expect } from 'vitest';
import { applyInput, createDuel, fighterSetup, STARTER_PLAYER, CHATARRA_NOVATA, DUEL_SLOTS } from '../../../duelo';
import { damageSummary, projectDamage, incomingDamage, previewTurn, defensiveOption } from './preview';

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
  expect(defensiveOption(duel,incomingDamage(duel))).toMatchObject({name:'Guardia'});
  duel.intention.steps[0].cardId='misil';
  expect(defensiveOption(duel,incomingDamage(duel))).toBeUndefined();
});

it('explica cuánto daño recibe el torso por cobertura',()=>{
  const side=fighterSetup('p','n','Riel',STARTER_PLAYER);
  const duel=createDuel({seed:45,sideA:side,sideB:fighterSetup('r','b','Chatarra',CHATARRA_NOVATA.models)});
  const card={uid:'core-pulso-basico',source:'core' as const,sourceModelId:'core',cardId:'pulso-basico'};
  expect(damageSummary(duel,card,false)).toContain('Cabeza 2 + Torso 3 = 5');
  expect(projectDamage(duel,card,false).head).toMatchObject({coverage:50,torsoLoss:3});
  duel.b.pieces.head.marked=true;
  expect(projectDamage(duel,card,false).head?.coverage).toBe(25);
});

import { directPlay } from './preview';
it('skips a safe confirmation but never fusion, self destruction, or reactions', () => {
  const side = fighterSetup('p','n','Riel',STARTER_PLAYER);
  const duel = createDuel({seed:45,sideA:side,sideB:side});
  duel.intention = null;
  expect(directPlay(duel,'core-enfriar')).toMatchObject({kind:'play',uid:'core-enfriar'});
  expect(directPlay(duel,'core-pulso-basico')).toBeUndefined();
  expect(directPlay(duel,'core-pulso-basico','head')).toMatchObject({target:'head'});
  const card = duel.a.hand[0];
  card.cardId = 'inyeccion';
  duel.a.heat = 70;
  expect(directPlay(duel,card.uid,'head')).toBeUndefined();
  card.cardId = 'despiece';
  expect(directPlay(duel,card.uid,'leftArm')).toBeUndefined();
  card.cardId = 'esquivar';
  expect(directPlay(duel,card.uid)).toBeUndefined();
});

import { canceledByTarget } from './preview';
it('marks tactical targets only when an actual enemy step is canceled', () => {
  const side = fighterSetup('p','n','Riel',STARTER_PLAYER);
  const duel = createDuel({seed:45,sideA:side,sideB:side});
  duel.b.pieces.rightArm.hp = 1;
  duel.intention = {side:'b',steps:[{source:'rightArm',cardId:'rafaga',target:'head',resolved:false}]};
  const card = {uid:'core-pulso-basico',source:'core' as const,sourceModelId:'core',cardId:'pulso-basico'};
  const before = structuredClone(duel);
  expect(canceledByTarget(duel,card,false)).toMatchObject({rightArm:1});
  expect(duel).toEqual(before);
  duel.intention.steps[0].resolved = true;
  expect(canceledByTarget(duel,card,false)).toEqual({});
});
