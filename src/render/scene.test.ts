// Tests de los helpers PUROS de escena (V-3): mapeo stage→fase de eclosión,
// superposición de HP vivo, cálculo de cajas de combate y selección de atacantes.

import { describe, expect, it } from 'vitest';
import type { Slot } from '../shared';
import {
  attackingSlots,
  combatBotBounds,
  hatchVisual,
  withBattleHp,
  type FighterPieces,
} from './scene';
import { makeTestBot } from './testMocks';

const DUR = 60_000;

describe('hatchVisual (stage/tiempo → fase + progreso)', () => {
  it("stage 'egg' ⇒ phase egg, progress 0 (sea cual sea el remaining)", () => {
    expect(hatchVisual('egg', DUR * 2, DUR)).toEqual({ phase: 'egg', progress: 0 });
    expect(hatchVisual('egg', 0, DUR)).toEqual({ phase: 'egg', progress: 0 });
  });

  it("stage 'hatched' ⇒ phase hatched, progress 1", () => {
    expect(hatchVisual('hatched', 0, DUR)).toEqual({ phase: 'hatched', progress: 1 });
  });

  it("stage 'hatching': progress = 1 - remaining/duración", () => {
    expect(hatchVisual('hatching', DUR, DUR)).toEqual({ phase: 'hatching', progress: 0 });
    expect(hatchVisual('hatching', 0, DUR)).toEqual({ phase: 'hatching', progress: 1 });
    expect(hatchVisual('hatching', DUR / 2, DUR)).toEqual({
      phase: 'hatching',
      progress: 0.5,
    });
  });

  it('clampa remaining fuera de rango y es robusto a duración 0', () => {
    expect(hatchVisual('hatching', -100, DUR).progress).toBe(1); // rem<0 ⇒ full.
    expect(hatchVisual('hatching', DUR * 10, DUR).progress).toBe(0); // rem>dur ⇒ 0.
    expect(() => hatchVisual('hatching', 0, 0)).not.toThrow();
  });

  it('es determinista (misma entrada ⇒ misma salida)', () => {
    expect(hatchVisual('hatching', 12_345, DUR)).toEqual(
      hatchVisual('hatching', 12_345, DUR),
    );
  });
});

describe('withBattleHp (superpone HP vivo sobre el Bot)', () => {
  const pieces: FighterPieces = {
    head: { hp: 10, maxHp: 50 },
    torso: { hp: 0, maxHp: 50 },
    leftArm: { hp: 50, maxHp: 50 },
    rightArm: { hp: 25, maxHp: 50 },
    legs: { hp: 40, maxHp: 50 },
  };

  it('copia el hp vivo en cada pieza sin mutar el bot original', () => {
    const bot = makeTestBot();
    const originalHead = bot.parts.head.hp;
    const out = withBattleHp(bot, pieces);
    expect(out.parts.head.hp).toBe(10);
    expect(out.parts.torso.hp).toBe(0);
    expect(out.parts.rightArm.hp).toBe(25);
    // No muta el original.
    expect(bot.parts.head.hp).toBe(originalHead);
    expect(out).not.toBe(bot);
  });

  it('conserva identidad/variantes (skin, maxHp, action) de las piezas', () => {
    const bot = makeTestBot();
    const out = withBattleHp(bot, pieces);
    expect(out.parts.head.skin).toEqual(bot.parts.head.skin);
    expect(out.parts.head.maxHp).toBe(bot.parts.head.maxHp);
    expect(out.parts.leftArm.action).toEqual(bot.parts.leftArm.action);
    expect(out.tinpet).toBe(bot.tinpet);
  });

  it('bot malformado (le falta una pieza) ⇒ no lanza y NO fabrica un part sin skin', () => {
    // Regresión BUG-1: un save viejo tenía bots sin `torso`. withBattleHp hacía
    // `{ ...undefined, hp }` ⇒ part `{ hp }` SIN skin ⇒ crash en drawBot/variantFor.
    const bot = makeTestBot();
    // Simulamos la pieza ausente (como venía de un save v1 de 4 piezas).
    delete (bot.parts as Partial<typeof bot.parts>).torso;

    const out = withBattleHp(bot, pieces);
    // El slot ausente se OMITE: no existe un part malformado.
    expect(out.parts.torso).toBeUndefined();
    // Las piezas presentes sí llevan su HP vivo y conservan su skin.
    expect(out.parts.head.hp).toBe(10);
    expect(out.parts.head.skin).toBeDefined();
    // Y nunca lanza.
    expect(() => withBattleHp(bot, pieces)).not.toThrow();
  });
});

describe('combatBotBounds (cajas izquierda/derecha sobre el campo)', () => {
  it("'a' queda a la izquierda y 'b' a la derecha, sin solaparse", () => {
    const { a, b } = combatBotBounds(360, 480);
    expect(a.x).toBeLessThan(b.x);
    expect(a.x + a.width).toBeLessThanOrEqual(b.x); // sin solape.
  });

  it('reserva la banda superior para el HUD (hudFraction)', () => {
    const { a } = combatBotBounds(360, 480, 0.5);
    expect(a.y).toBeGreaterThanOrEqual(240); // mitad inferior.
  });

  it('es simétrico (ambos bots del mismo tamaño) y determinista', () => {
    const r1 = combatBotBounds(360, 480);
    const r2 = combatBotBounds(360, 480);
    expect(r1).toEqual(r2);
    expect(r1.a.width).toBeCloseTo(r1.b.width);
    expect(r1.a.height).toBeCloseTo(r1.b.height);
  });

  it('clampa hudFraction a un rango seguro', () => {
    expect(() => combatBotBounds(360, 480, -1)).not.toThrow();
    expect(() => combatBotBounds(360, 480, 5)).not.toThrow();
  });
});

describe('attackingSlots (del log → slots que accionan)', () => {
  type E = { type: string; side: string; part?: Slot };

  it("devuelve la pieza del último 'ability' del lado pedido", () => {
    const log: E[] = [
      { type: 'turn_start', side: 'a' },
      { type: 'ability', side: 'a', part: 'leftArm' },
    ];
    expect(attackingSlots(log, 'a')).toEqual<Slot[]>(['leftArm']);
  });

  it('ignora acciones del otro lado', () => {
    const log: E[] = [{ type: 'ability', side: 'b', part: 'head' }];
    expect(attackingSlots(log, 'a')).toEqual([]);
  });

  it('solo mira los últimos `lookback` eventos', () => {
    const log: E[] = [
      { type: 'ability', side: 'a', part: 'head' },
      { type: 'turn_end', side: 'a' },
    ];
    // lookback=1 ⇒ solo el turn_end (sin part) ⇒ nada.
    expect(attackingSlots(log, 'a', 1)).toEqual([]);
    // lookback=2 ⇒ alcanza el ability ⇒ head.
    expect(attackingSlots(log, 'a', 2)).toEqual<Slot[]>(['head']);
  });

  it('también considera eventos de hit y es determinista/orden estable', () => {
    const log: E[] = [
      { type: 'hit', side: 'a', part: 'rightArm' },
      { type: 'ability', side: 'a', part: 'head' },
    ];
    expect(attackingSlots(log, 'a', 2)).toEqual<Slot[]>(['head', 'rightArm']);
  });
});
