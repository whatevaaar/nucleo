// Loop de timestep fijo (60 ticks/s) determinista.
// Acumula tiempo real y lo consume en pasos fijos, drenando una cola de inputs.
// Desacoplado del render: la sim NO sabe nada de requestAnimationFrame ni del DOM.

/** Pasos por segundo de la simulación. Fijo e innegociable para el determinismo. */
export const TICKS_PER_SECOND = 60;
/** Duración de un tick en milisegundos. */
export const FIXED_DELTA_MS = 1000 / TICKS_PER_SECOND;

/**
 * Un paso de la simulación: recibe los inputs encolados para este tick
 * y el delta fijo. Debe ser puro respecto a I/O (sin DOM, sin Date.now()).
 */
export type StepFn<TInput> = (inputs: TInput[], deltaMs: number) => void;

/** Cola FIFO de inputs que el loop drena en cada tick. */
export interface InputQueue<TInput> {
  push(input: TInput): void;
  /** Extrae y devuelve todos los inputs pendientes, vaciando la cola. */
  drain(): TInput[];
  size(): number;
}

export function createInputQueue<TInput>(): InputQueue<TInput> {
  let buffer: TInput[] = [];
  return {
    push(input) {
      buffer.push(input);
    },
    drain() {
      const out = buffer;
      buffer = [];
      return out;
    },
    size() {
      return buffer.length;
    },
  };
}

/** Un loop de timestep fijo listo para ser alimentado con tiempo real. */
export interface FixedLoop<TInput> {
  /**
   * Avanza el loop por `elapsedMs` de tiempo real. Ejecuta tantos pasos
   * fijos como quepan en el acumulador; el resto queda para el próximo frame.
   * Devuelve cuántos ticks se ejecutaron.
   */
  advance(elapsedMs: number): number;
  /** Fuerza exactamente `n` ticks, ignorando el reloj. Útil para tests/replays. */
  runTicks(n: number): void;
  /** Ticks totales simulados desde el inicio. */
  tickCount(): number;
}

export interface FixedLoopOptions<TInput> {
  step: StepFn<TInput>;
  queue: InputQueue<TInput>;
  /** Tope de ticks por `advance` para evitar la espiral de la muerte. */
  maxTicksPerAdvance?: number;
}

/**
 * Crea un loop determinista. Todo input encolado antes de `advance`/`runTicks`
 * se consume en el primer tick de esa llamada; esto mantiene el orden estable.
 */
export function createFixedLoop<TInput>(
  opts: FixedLoopOptions<TInput>,
): FixedLoop<TInput> {
  const { step, queue } = opts;
  const maxTicks = opts.maxTicksPerAdvance ?? 300;

  let accumulatorMs = 0;
  let ticks = 0;

  function tick(): void {
    const inputs = queue.drain();
    step(inputs, FIXED_DELTA_MS);
    ticks += 1;
  }

  return {
    advance(elapsedMs) {
      accumulatorMs += elapsedMs;
      let executed = 0;
      while (accumulatorMs >= FIXED_DELTA_MS && executed < maxTicks) {
        tick();
        accumulatorMs -= FIXED_DELTA_MS;
        executed += 1;
      }
      // Si golpeamos el tope, descartamos el excedente acumulado (clamp).
      if (executed >= maxTicks) {
        accumulatorMs = 0;
      }
      return executed;
    },
    runTicks(n) {
      for (let i = 0; i < n; i += 1) {
        tick();
      }
    },
    tickCount() {
      return ticks;
    },
  };
}
