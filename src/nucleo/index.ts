// nucleo/ — API pública del dominio del NÚCLEO (el "medal").
// Dueño de: nacimiento determinista, máquina de hatching y mutadores puros con
// invariantes. Sin UI, sin scheduling de acciones por tiempo (eso es crianza/, S2-3).

// --- Nacimiento determinista ---
export { createNucleo } from './birth';

// --- Máquina de hatching (pura, basada en tiempo) ---
export { getStage, advanceHatching, skipHatch } from './hatching';

// --- Mutadores puros con invariantes (0–100) ---
export { withEnergy, withBond, withAffinity, withStage, withName } from './mutators';
export type { AffinityKey } from './mutators';

// --- Nombres sugeridos para el primer contacto (§3.2) ---
export { suggestName, needsNaming, sanitizeName, SUGGESTED_NAMES } from './names';

// --- Constantes de diseño (tunables, reutilizables por crianza/tests) ---
export {
  STAT_MIN,
  STAT_MAX,
  AFFINITY_MIN,
  AFFINITY_MAX,
  INITIAL_ENERGY,
  INITIAL_BOND,
  HATCH_DURATION_MS,
} from './constants';
