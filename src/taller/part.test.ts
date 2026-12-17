// Determinismo de la fábrica de piezas y coherencia con el modelo de combate.

import { describe, expect, it } from 'vitest';
import type { Slot } from '../shared';
import { createPart, createPartFromArchetype } from './part';
import { ARCHETYPES_BY_SLOT, ARCHETYPE_BY_ID, isLegsArchetype } from './catalog';

const ALL_SLOTS: Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

describe('createPart', () => {
  it('es determinista: misma seed/slot ⇒ Part equivalente', () => {
    for (const slot of ALL_SLOTS) {
      const a = createPart(777, slot);
      const b = createPart(777, slot);
      expect(a).toEqual(b);
    }
  });

  it('seeds distintas divergen (arquetipo o skin)', () => {
    // Barremos varias seeds para garantizar divergencia observable por slot.
    for (const slot of ALL_SLOTS) {
      const seen = new Set<string>();
      for (const seed of [1, 2, 3, 10, 50, 123, 9999]) {
        seen.add(JSON.stringify(createPart(seed, slot)));
      }
      expect(seen.size).toBeGreaterThan(1);
    }
  });

  it('respeta el contrato del slot: accionables con action y sin mobility', () => {
    for (const slot of ['head', 'leftArm', 'rightArm'] as const) {
      const part = createPart(42, slot);
      expect(part.slot).toBe(slot);
      expect(part.action).toBeDefined();
      expect(part.mobility).toBeUndefined();
    }
  });

  it('las piernas llevan mobility y no action', () => {
    const legs = createPart(42, 'legs');
    expect(legs.slot).toBe('legs');
    expect(legs.mobility).toBeDefined();
    expect(legs.action).toBeUndefined();
  });

  it('el torso lleva armor y no action ni mobility (núcleo defensivo, no accionable)', () => {
    const torso = createPart(42, 'torso');
    expect(torso.slot).toBe('torso');
    expect(torso.armor).toBeDefined();
    expect(torso.armor!.armor).toBeGreaterThan(0);
    expect(torso.action).toBeUndefined();
    expect(torso.mobility).toBeUndefined();
  });

  it('hp arranca en maxHp (pieza intacta)', () => {
    for (const slot of ALL_SLOTS) {
      const part = createPart(2024, slot);
      expect(part.hp).toBe(part.maxHp);
      expect(part.maxHp).toBeGreaterThan(0);
    }
  });

  it('el tipo de ataque corresponde al slot (head=aim, leftArm=shoot, rightArm=melee)', () => {
    expect(createPart(1, 'head').action?.type).toBe('aim');
    expect(createPart(1, 'leftArm').action?.type).toBe('shoot');
    expect(createPart(1, 'rightArm').action?.type).toBe('melee');
  });

  it('elige un arquetipo existente del catálogo para el slot', () => {
    for (const slot of ALL_SLOTS) {
      const part = createPart(555, slot);
      const ids = ARCHETYPES_BY_SLOT[slot].map((a) => a.id);
      // El id de la pieza empieza por el id del arquetipo.
      expect(ids.some((id) => part.id.startsWith(id))).toBe(true);
    }
  });
});

describe('createPartFromArchetype', () => {
  it('construye la pieza del arquetipo pedido y es determinista', () => {
    const a = createPartFromArchetype('head-sentinel', 99);
    const b = createPartFromArchetype('head-sentinel', 99);
    expect(a).toEqual(b);
    expect(a.slot).toBe('head');
    expect(a.maxHp).toBe(ARCHETYPE_BY_ID['head-sentinel'].maxHp);
  });

  it('respeta el discriminante legs del catálogo', () => {
    const legsArch = Object.values(ARCHETYPE_BY_ID).find(isLegsArchetype);
    expect(legsArch).toBeDefined();
    const part = createPartFromArchetype(legsArch!.id, 1);
    expect(part.slot).toBe('legs');
    expect(part.mobility).toBeDefined();
  });

  it('lanza ante un archetypeId desconocido', () => {
    expect(() => createPartFromArchetype('no-existe', 1)).toThrow();
  });
});
