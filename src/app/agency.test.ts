import { describe, it, expect } from 'vitest';
import { bootstrapNewGame, loadWithDecayAndHatching } from './gameState';
import { decide, proposal } from './agency';
import { experience } from './companion';
import type { Nucleo } from '../shared';

const save = bootstrapNewGame(22, 1000);
const bear: Nucleo = { ...save.nucleos[0], stage: 'hatched', medal: 'Oso', playerName: 'Emi' };
const loss = { kind: 'battle' as const, battle: { rival:'Muelle', won:false, draw:false } };
describe('voluntad del compañero', () => {
  it('espera conocer al jugador y distingue sus preferencias', () => {
    expect(proposal({ ...bear, playerName: undefined })).toBeUndefined();
    expect(proposal(bear)?.activity).toBe('rest');
    expect(proposal({ ...bear, medal:'Abeja' })?.activity).toBe('radio');
    expect(proposal({ ...bear, medal:'Gato' })?.activity).toBe('play');
  });
  it('recuerda la decisión tras recargar, sin cobrar vínculo ni energía ni permitir repetirla', () => {
    const answered = experience(bear, {kind:'agency',id:'first',answer:'later'}, 1001);
    expect(answered.bond).toBe(bear.bond);
    expect(answered.energy).toBe(bear.energy);
    const restored = loadWithDecayAndHatching(structuredClone({...save,nucleos:[answered]}),1001).nucleos[0];
    expect(proposal(restored)).toBeUndefined();
    expect(restored.life?.agency?.last?.answer).toBe('later');
    expect(experience(restored, {kind:'agency',id:'first',answer:'accept'},1002)).toBe(restored);
  });
  it('tras perder Oso puede rechazar entrenar y Abeja negociar', () => {
    const tired = experience(bear, loss,1002);
    const id = proposal(tired)!.id;
    expect(decide(tired,id,'suggest',1003)).toMatchObject({refused:true,activity:'rest'});
    expect(decide({...tired,medal:'Abeja'},id,'suggest',1003)).toMatchObject({refused:false,activity:'play'});
    const settled = experience(tired,{kind:'agency',id,answer:'accept'},1003);
    expect(settled.life?.keepsakes?.recent?.kind).toBe('nap');
    expect(settled.energy).toBe(tired.energy);
    expect(proposal(settled)).toBeUndefined();
    const again = experience(settled,loss,1004);
    expect(proposal(again)?.id).not.toBe(id);
    expect(again.life?.agency?.timeline).toHaveLength(1);
  });
});

describe('regreso de un combate vivido', () => {
  const win = { rival: 'Yunque', won: true, draw: false, damage: ['Casamata'], headHp: 12 };
  it('un compañero sin lenguaje pide reparar mediante gestos, incluso antes de conocer el nombre', () => {
    const pet = experience({...bear,playerName:undefined},{kind:'battle',battle:win},100);
    const request = proposal(pet)!;
    expect(request.line).toContain('Casamata');
    expect(request.activity).toBe('repair');
    expect(decide(pet,request.id,'accept',101)).toMatchObject({activity:'repair',line:'(^.^)/'});
    expect(decide(pet,request.id,'later',101)?.line).toBe('(·.·)');
  });
  it('reparar primero no deja una solicitud obsoleta y no borra el recuerdo de la rotura', () => {
    const pet = experience(bear,{kind:'battle',battle:win},100);
    const repaired = experience(pet,{kind:'mended'},101);
    expect(repaired.life?.keepsakes?.battle).toMatchObject({damage:['Casamata'],repaired:true});
    expect(proposal(repaired)?.activity).not.toBe('repair');
  });
  it('si el jugador propone acompañarle, queda un recuerdo sin coste, ni recompensa artificial', () => {
    const pet = experience(bear,{kind:'battle',battle:win},100);
    const request = proposal(pet)!;
    const result = experience(pet,{kind:'agency',id:request.id,answer:'suggest'},101);
    expect(result.life?.keepsakes?.recent?.kind).toBe('nap');
    expect(result.bond).toBe(pet.bond);
    expect(result.energy).toBe(pet.energy);
    expect(proposal(result)).toBeUndefined();
  });
  it('elige una conversación específica para fusión, señal, victoria ajustada o rendición', () => {
    const after = (extra: object) => proposal(experience(bear,{kind:'battle',battle:{rival:'Yunque',won:true,draw:false,...extra}},100));
    expect(after({fused:true})?.line).toContain('calor');
    expect(after({assist:'Ariete'})?.line).toContain('Ariete');
    expect(after({headHp:12})?.line).toContain('Yunque');
    expect(after({surrendered:true})?.line).toContain('parar');
  });
});
