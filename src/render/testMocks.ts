// Mocks y fixtures SOLO para tests de render. No es API pública (no va al barrel).

import type { Bot, Nucleo, Part, PartAction, PartMobility, Slot } from '../shared';

/** Una llamada a fillRect capturada (para asserts de determinismo estructural). */
export interface FillRectCall {
  x: number;
  y: number;
  w: number;
  h: number;
  fillStyle: string;
}

/** CanvasRenderingContext2D mínimo mockeado: cuenta llamadas sin pintar nada. */
export interface MockCtx {
  ctx: CanvasRenderingContext2D;
  calls: {
    fillRect: number;
    strokeRect: number;
    drawImage: number;
    fillText: number;
    strokeText: number;
  };
  /** Historial de fillRect (coords + estilo) para comparar determinismo. */
  fillRects: FillRectCall[];
  /** Textos pintados con fillText (para asserts del HUD diegético). */
  texts: string[];
}

/**
 * Crea un ctx mock que registra llamadas a fillRect/strokeRect/drawImage +
 * fillText/strokeText (HUD diegético del Layout A) y soporta save/restore/
 * translate/scale/clearRect/setLineDash + el acceso a `canvas.width/height`.
 * Captura cada fillRect (coords + estilo) para comprobar el DETERMINISMO
 * estructural y cada texto de fillText para asertar el contenido diegético.
 */
export function makeMockCtx(width = 400, height = 300): MockCtx {
  const calls = { fillRect: 0, strokeRect: 0, drawImage: 0, fillText: 0, strokeText: 0 };
  const fillRects: FillRectCall[] = [];
  const texts: string[] = [];
  const ctx = {
    canvas: { width, height },
    fillStyle: '',
    strokeStyle: '',
    globalAlpha: 1,
    lineWidth: 1,
    lineJoin: 'miter',
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    imageSmoothingEnabled: true,
    save() {},
    restore() {},
    translate() {},
    scale() {},
    clearRect() {},
    setLineDash() {},
    drawImage() {
      calls.drawImage += 1;
    },
    fillRect(x: number, y: number, w: number, h: number) {
      calls.fillRect += 1;
      fillRects.push({ x, y, w, h, fillStyle: (this as { fillStyle: string }).fillStyle });
    },
    strokeRect() {
      calls.strokeRect += 1;
    },
    fillText(text: string) {
      calls.fillText += 1;
      texts.push(text);
    },
    strokeText() {
      calls.strokeText += 1;
    },
  } as unknown as CanvasRenderingContext2D;
  return { ctx, calls, fillRects, texts };
}

const SKIN = {
  headIdx: 2,
  bodyIdx: 5,
  torsoIdx: 4,
  armsIdx: 3,
  legsIdx: 7,
  palette: 'Deep Sea',
};

const ACTION: Record<'head' | 'leftArm' | 'rightArm', PartAction> = {
  head: { type: 'aim', power: 18, success: 85, charge: 2200, cooldown: 1800 },
  leftArm: { type: 'shoot', power: 14, success: 70, charge: 1400, cooldown: 1200 },
  rightArm: { type: 'melee', power: 26, success: 55, charge: 1800, cooldown: 2000 },
};
const MOBILITY: PartMobility = { evasion: 20, chargeMod: 0, cooldownMod: 0 };

function part(id: string, slot: Slot, hp: number): Part {
  const base: Part = { id, slot, name: id, skin: { ...SKIN }, maxHp: 50, hp };
  if (slot === 'legs') return { ...base, mobility: MOBILITY };
  if (slot === 'torso') return { ...base, armor: { armor: 10 } };
  return { ...base, action: ACTION[slot] };
}

/** Bot de prueba; `brokenSlots` fuerza hp=0 para probar el dibujo atenuado. */
export function makeTestBot(brokenSlots: Slot[] = []): Bot {
  const hp = (s: Slot) => (brokenSlots.includes(s) ? 0 : 50);
  return {
    id: 'bot-test',
    nucleoId: 'nuc-test',
    name: 'Tester',
    tinpet: 'male',
    parts: {
      head: part('h', 'head', hp('head')),
      torso: part('to', 'torso', hp('torso')),
      leftArm: part('la', 'leftArm', hp('leftArm')),
      rightArm: part('ra', 'rightArm', hp('rightArm')),
      legs: part('lg', 'legs', hp('legs')),
    },
  };
}

/** Núcleo de prueba con los campos que la sim lee. */
export function makeTestNucleo(): Nucleo {
  return {
    id: 'nuc-test',
    name: 'Core',
    seed: 1,
    temperament: 'balanced',
    affinities: { shoot: 40, aim: 40, melee: 40, defense: 40 },
    bond: 50,
    energy: 100,
    stage: 'hatched',
    hatchAt: 0,
  };
}
