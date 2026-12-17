// taller/ — API pública del dominio TALLER.
// Inventario de piezas, fábrica determinista de piezas, skin procedural y build-a-bot.
// Sin UI, sin render: solo lógica/datos puros. Consumible por app/ y combate/.

// --- Catálogo de arquetipos de piezas (diseñado a mano) ---
export {
  ARCHETYPES_BY_SLOT,
  ALL_ARCHETYPES,
  ARCHETYPE_BY_ID,
  DEFAULT_TYPE_BY_SLOT,
  isLegsArchetype,
  isTorsoArchetype,
} from './catalog';
export type {
  Archetype,
  ActionArchetype,
  LegsArchetype,
  TorsoArchetype,
} from './catalog';

// --- Skin procedural determinista ---
export { generateSkin, PALETTES, SPRITE_VARIANTS_PER_PART } from './skin';

// --- Fábrica de piezas determinista ---
export { createPart, createPartFromArchetype } from './part';

// --- Inventario (helpers puros) ---
export {
  EMPTY_INVENTORY,
  addPart,
  removePart,
  partsForSlot,
  findPart,
  seedStarterInventory,
} from './inventory';
export type { Inventory } from './inventory';

// --- Build-a-bot (con validación) ---
export { buildBot, BuildBotError, REQUIRED_SLOTS, DEFAULT_TINPET } from './build';
export type { BuildBotOptions } from './build';
