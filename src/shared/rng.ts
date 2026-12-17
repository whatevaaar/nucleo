// RNG determinista seedeado (mulberry32).
// Mismo seed ⇒ misma secuencia. Base innegociable para peleas fantasma y replays.

/** Una función que devuelve floats en [0, 1). Determinista para un seed dado. */
export type Rng = () => number;

/**
 * Crea un RNG mulberry32 a partir de un seed entero de 32 bits.
 * mulberry32: rápido, sin estado externo, estadísticamente suficiente para gameplay.
 */
export function createRng(seed: number): Rng {
  // `>>> 0` fuerza un entero sin signo de 32 bits para un estado estable.
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Entero en [min, max] inclusivo, uniforme.
 * Consume exactamente un valor del RNG.
 */
export function intRange(rng: Rng, min: number, max: number): number {
  if (max < min) {
    throw new Error(`intRange: max (${max}) < min (${min})`);
  }
  const span = max - min + 1;
  return min + Math.floor(rng() * span);
}

/**
 * Prueba de probabilidad: true con probabilidad `p` (0–1).
 * Consume exactamente un valor del RNG.
 */
export function chance(rng: Rng, p: number): boolean {
  return rng() < p;
}
