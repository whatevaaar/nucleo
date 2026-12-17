// Reparación: sube hp sin pasar maxHp, full por defecto, inmutable.

import { describe, expect, it } from 'vitest';
import { repairBot, repairPart } from './repair';
import { makeBot, makePart } from './fixtures';

describe('repairPart', () => {
  it('repara full hasta maxHp por defecto', () => {
    const part = makePart('head', 50, 10);
    expect(repairPart(part).hp).toBe(50);
  });

  it('repara una cantidad explícita sin pasar maxHp', () => {
    const part = makePart('head', 50, 10);
    expect(repairPart(part, 20).hp).toBe(30);
    expect(repairPart(part, 999).hp).toBe(50);
  });

  it('no baja el hp con amount negativo (no daña)', () => {
    const part = makePart('head', 50, 30);
    expect(repairPart(part, -20).hp).toBe(30);
  });

  it('devuelve la misma referencia si ya está a tope (sin trabajo)', () => {
    const part = makePart('head', 50, 50);
    expect(repairPart(part)).toBe(part);
  });

  it('no muta el input', () => {
    const part = makePart('head', 50, 10);
    const fixed = repairPart(part);
    expect(fixed).not.toBe(part);
    expect(part.hp).toBe(10);
  });
});

describe('repairBot', () => {
  it('repara todas las piezas hasta su maxHp', () => {
    const bot = makeBot(0.25);
    const fixed = repairBot(bot);
    for (const slot of ['head', 'torso', 'leftArm', 'rightArm', 'legs'] as const) {
      expect(fixed.parts[slot].hp).toBe(fixed.parts[slot].maxHp);
    }
  });

  it('respeta un amount parcial sin exceder maxHp', () => {
    const bot = makeBot(0.5); // head: 25/50
    const fixed = repairBot(bot, 10);
    expect(fixed.parts.head.hp).toBe(35);
  });

  it('no muta el input ni su mapa de piezas', () => {
    const bot = makeBot(0.5);
    const headBefore = bot.parts.head.hp;
    const fixed = repairBot(bot);
    expect(fixed).not.toBe(bot);
    expect(fixed.parts).not.toBe(bot.parts);
    expect(bot.parts.head.hp).toBe(headBefore);
  });
});
