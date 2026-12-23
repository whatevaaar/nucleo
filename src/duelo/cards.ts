// duelo/cards.ts — Diccionario de cartas (NUCLEO_PLAN §4.5). DATOS inmutables.
// Coste entre paréntesis en el plan. Las reacciones se pagan al usarlas. Los
// efectos «siguiente» se consumen una vez; los de ronda expiran al cierre. El
// resolutor (resolve.ts) interpreta `effect`/`reaction` sin conocer ids concretos.
//
// Etiquetas iniciales (§4.5):
//   guided:    Perforante, Misil
//   dodgeable: Ráfaga, Aplastar, Embestir
//   melee:     Corte, Aplastar, Emboscar, Embestir, Sujetar
//   mobility:  Esquivar, Replegarse, Embestir

import { medalCards } from './medalCards';
import { catalog } from './programs';
import type { CardDef } from './types';

/** Diccionario completo, indexado por id. */
export const CARDS: Readonly<Record<string, CardDef>> = {
  ...catalog,
  ...Object.fromEntries(medalCards.map(c=>[c.id,c])),
  // --- Cabeza: marca y precisión ---
  marcar: {
    id: 'marcar',
    name: 'Marcar',
    cost: 1,
    tags: [],
    needsTarget: true,
    text: 'Marca una pieza enemiga hasta el fin de la ronda siguiente. El próximo impacto directo reduce la cobertura del torso a 25%. Óptica Scout añade 4 de daño.',
    effect: { mark: true },
  },
  analizar: {
    id: 'analizar',
    name: 'Analizar',
    cost: 1,
    tags: [],
    text: 'Roba 2 cartas y descarta 1 de la mano.',
    effect: { draw: 2, discard: 1 },
  },
  perforante: {
    id: 'perforante',
    name: 'Perforante',
    cost: 2,
    tags: ['guided'],
    needsTarget: true,
    text: 'Inflige 20 e ignora armadura. Genera 18 de calor.',
    effect: { damage: 20, selfHeat: 18, ignoreArmor: true },
  },

  // --- Brazos ofensivos ---
  rafaga: {
    id: 'rafaga',
    name: 'Ráfaga',
    cost: 1,
    tags: ['dodgeable'],
    needsTarget: true,
    text: 'Inflige 10 a distancia. Calor +8. Esquivable.',
    effect: { damage: 10, selfHeat: 8 },
  },
  corte: {
    id: 'corte',
    name: 'Corte',
    cost: 1,
    tags: ['melee'],
    needsTarget: true,
    text: 'Inflige 12 cuerpo a cuerpo.',
    effect: { damage: 12 },
  },
  aplastar: {
    id: 'aplastar',
    name: 'Aplastar',
    cost: 2,
    tags: ['melee', 'dodgeable'],
    needsTarget: true,
    text: 'Inflige 24 y genera 25 de calor propio.',
    effect: { damage: 24, selfHeat: 25 },
  },
  sujetar: {
    id: 'sujetar',
    name: 'Sujetar',
    cost: 1,
    tags: ['melee'],
    text: 'Inmoviliza al rival esta ronda: bloquea evasión y movilidad.',
    effect: { immobilize: true },
  },
  incinerar: {
    id: 'incinerar',
    name: 'Incinerar',
    cost: 1,
    tags: [],
    needsTarget: true,
    text: 'Causa 8 y añade 15 de calor al rival.',
    effect: { damage: 8, rivalHeat: 15 },
  },
  combustion: {
    id: 'combustion',
    name: 'Combustión',
    cost: 2,
    tags: [],
    needsTarget: true,
    text: 'Causa 16 (28 si el rival tiene ≥50 de calor) y luego lo enfría 20.',
    effect: {
      damage: 16,
      rivalCool: 20,
      conditional: {
        when: 'rivalHeatAtLeast',
        threshold: 50,
        bonus: { damage: 28 },
      },
    },
  },
  emboscar: {
    id: 'emboscar',
    name: 'Emboscar',
    cost: 1,
    tags: ['melee'],
    needsTarget: true,
    text: 'Causa 9 (16 tras una acción de movilidad esta ronda).',
    effect: {
      damage: 9,
      conditional: { when: 'selfMobilityUsed', bonus: { damage: 16 } },
    },
  },
  embestir: {
    id: 'embestir',
    name: 'Embestir',
    cost: 2,
    tags: ['melee', 'dodgeable', 'mobility'],
    needsTarget: true,
    mobility: true,
    text: 'Causa 22 y genera 10 de calor propio. Acción de movilidad.',
    effect: { damage: 22, selfHeat: 10 },
  },

  // --- Defensa y control ---
  guardia: {
    id: 'guardia',
    name: 'Guardia',
    cost: 1,
    tags: [],
    needsTarget: true,
    selfTarget: true,
    text: 'Otorga 16 de escudo a una pieza propia durante esta ronda.',
    effect: { shield: { amount: 16, target: 'chosen' } },
  },
  'blindaje-reactivo': {
    id: 'blindaje-reactivo',
    name: 'Blindaje reactivo',
    cost: 1,
    tags: ['reaction'],
    text: 'Preparación: absorbe hasta 20 del próximo impacto y devuelve 8 a la fuente si absorbió daño.',
    reaction: { absorb: 20, reflect: 8 },
  },
  desviar: {
    id: 'desviar',
    name: 'Desviar',
    cost: 1,
    tags: ['reaction'],
    text: 'Preparación: reduce en 15 el próximo golpe cuerpo a cuerpo y causa 5 a la fuente.',
    reaction: { reduce: 15, damageToSource: 5, meleeOnly: true },
  },
  interferencia: {
    id: 'interferencia',
    name: 'Interferencia',
    cost: 1,
    tags: ['reaction'],
    text: 'Preparación: cancela el próximo ataque guiado.',
    reaction: { cancels: 'guided' },
  },
  'pulso-em': {
    id: 'pulso-em',
    name: 'Pulso EM',
    cost: 3,
    tags: [],
    needsTarget: true,
    text: 'Desactiva un componente rival esta ronda y la próxima (cartas, pasiva y amenazas pendientes de esa fuente).',
    effect: { disableComponent: true },
  },

  // --- Reactor / calor ---
  sobrecarga: {
    id: 'sobrecarga',
    name: 'Sobrecarga',
    cost: 0,
    tags: [],
    text: 'Gana 2 de energía y 35 de calor (una vez por ronda).',
    effect: { energyGain: 2, selfHeat: 35 },
  },
  ventilar: {
    id: 'ventilar',
    name: 'Ventilar',
    cost: 1,
    tags: [],
    text: 'Reduce 35 de calor y roba una carta.',
    effect: { selfCool: 35, draw: 1 },
  },

  // --- Piernas: movilidad y evasión ---
  esquivar: {
    id: 'esquivar',
    name: 'Esquivar',
    cost: 1,
    tags: ['reaction', 'mobility'],
    mobility: true,
    text: 'Preparación: cancela el próximo ataque esquivable.',
    reaction: { cancels: 'dodgeable' },
  },
  replegarse: {
    id: 'replegarse',
    name: 'Replegarse',
    cost: 1,
    tags: ['mobility'],
    mobility: true,
    selfTarget: true,
    text: 'Da 10 de escudo a la cabeza esta ronda y enfría 10. Acción de movilidad.',
    effect: { shield: { amount: 10, target: 'head' }, selfCool: 10 },
  },

  // --- Carta del rival: lanzador ---
  misil: {
    id: 'misil',
    name: 'Misil',
    cost: 2,
    tags: ['guided'],
    needsTarget: true,
    text: 'Inflige 32, guiado. Calor +30. El lanzador anuncia su trayectoria al prepararlo.',
    effect: { damage: 32, selfHeat: 30 },
  },

  // --- Respaldo del núcleo (fuera del mazo, siempre disponible) ---
  'pulso-basico': {
    id: 'pulso-basico',
    name: 'Pulso básico',
    cost: 1,
    tags: [],
    needsTarget: true,
    text: 'Respaldo del núcleo: 5 de daño. Siempre disponible.',
    effect: { damage: 5 },
  },
  enfriar: {
    id: 'enfriar',
    name: 'Enfriar',
    cost: 1,
    tags: [],
    text: 'Respaldo del núcleo: −15 de calor. Siempre disponible.',
    effect: { selfCool: 15 },
  },

  // --- Técnica de vínculo (F3; no en mazos iniciales) ---
  senuelo: {
    id: 'senuelo',
    name: 'Señuelo',
    cost: 1,
    tags: ['reaction'],
    text: 'Preparación: cancela el próximo ataque guiado.',
    reaction: { cancels: 'guided' }, // señuelo hace fallar el ataque guiado
  },
};

/** Ids de las cartas de respaldo del núcleo (siempre disponibles). */
export const CORE_CARDS = ['pulso-basico', 'enfriar'] as const;

/** Obtiene una definición de carta por id (lanza si no existe: error de datos). */
export function cardDef(id: string): CardDef {
  const def = CARDS[id];
  if (!def) throw new Error(`cardDef: carta desconocida "${id}"`);
  return def;
}

/** ¿La carta es una reacción? (lleva la etiqueta 'reaction'.) */
export function isReaction(id: string): boolean {
  return cardDef(id).tags.includes('reaction');
}
