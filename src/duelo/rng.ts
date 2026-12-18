// duelo/rng.ts — RNG mulberry32 PURO y RESUMIBLE.
//
// El estado del RNG es un único entero de 32 bits (el `a` de mulberry32). Al ser
// un valor, se guarda en el DuelState y se CLONA trivialmente para previsualizar
// sin consumir el RNG real (requisito del §4.2: "copias del estado y RNG sin
// consumo al consultar"). Compatible en secuencia con shared/createRng(seed).

/** Resultado de un paso: el float [0,1) y el nuevo estado. */
export interface RngStep {
  value: number;
  state: number;
}

/** Estado inicial del RNG para una seed (idéntico a shared/createRng(seed)). */
export function rngSeed(seed: number): number {
  return seed >>> 0;
}

/**
 * Un paso de mulberry32. Dado el estado actual devuelve el valor y el nuevo
 * estado. Secuencia byte-idéntica a `createRng(seed)()` llamado repetidamente.
 */
export function rngNext(state: number): RngStep {
  let a = state | 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: a >>> 0 };
}

/**
 * Baraja Fisher-Yates determinista. Devuelve el array barajado (copia) y el
 * nuevo estado del RNG. No muta la entrada.
 */
export function shuffle<T>(items: readonly T[], state: number): { items: T[]; state: number } {
  const out = items.slice();
  let s = state;
  for (let i = out.length - 1; i > 0; i--) {
    const step = rngNext(s);
    s = step.state;
    const j = Math.floor(step.value * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return { items: out, state: s };
}
