// crianza/ — API pública del dominio CRIANZA (acople suave con penalización).
// Dueño de: las 4 acciones de cuidado (alimentar/entrenar/jugar/reparar) y el
// decaimiento de energía por tiempo. Lógica pura e inmutable; el tiempo entra
// como parámetro. Reutiliza los mutadores de nucleo/ (withEnergy/withAffinity/
// withBond) para las invariantes [0, 100].
//
// IMPORTANTE (acople suave): crianza NO reimplementa la penalización
// energy→stats de combate. Esa fórmula vive en combate/stats.ts. Crianza solo
// gestiona el VALOR de energy/affinities/bond y su decaimiento; combate los lee.

// --- Decaimiento de energía por tiempo (al cargar, no en background) ---
export { applyEnergyDecay, hoursElapsed } from './decay';

// --- Acciones de cuidado sobre el núcleo ---
export { feed, train, play } from './actions';

// --- Reparación / mantenimiento de piezas ---
export { repairPart, repairBot } from './repair';

// --- Constantes de balance (tunables, reutilizables por tests/UI) ---
export {
  MS_PER_HOUR,
  ENERGY_DECAY_PER_HOUR,
  FEED_AMOUNT,
  TRAIN_AFFINITY_GAIN,
  TRAIN_ENERGY_COST,
  PLAY_BOND_GAIN,
  REPAIR_AMOUNT,
} from './constants';
