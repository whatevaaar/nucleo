// nucleo/names.ts — Nombres sugeridos deterministas para el primer contacto.
// El plan (§3.2) pide "un nombre sugerido editable". La sugerencia se deriva de la
// seed (misma seed ⇒ mismo nombre sugerido), con calidez de juguete japonés de fin
// de los noventa. El jugador puede editarlo; esto solo propone un punto de partida.

/**
 * Repertorio ESTABLE de nombres cálidos y cortos. El orden es parte del contrato
 * determinista (la seed indexa aquí). Añadir al final es seguro; no reordenar.
 */
export const SUGGESTED_NAMES: readonly string[] = [
  'Momo', 'Pixel', 'Tuerca', 'Chip', 'Nimbo', 'Kibo', 'Bruma', 'Remo',
  'Tilo', 'Fento', 'Orbe', 'Mika', 'Nocte', 'Peri', 'Suki', 'Tobo',
  'Luma', 'Gato', 'Rodi', 'Bit', 'Cobre', 'Vela', 'Ñeco', 'Quito',
  'Pulso', 'Tacho', 'Melo', 'Riko', 'Oni', 'Mango', 'Fuso', 'Dado',
];

/** Prefijo que usan los ids internos de núcleo (para detectar "sin nombrar"). */
const ID_PREFIX = 'nucleo-';

/** Nombre sugerido determinista a partir de la seed. */
export function suggestName(seed: number): string {
  return SUGGESTED_NAMES[(seed >>> 0) % SUGGESTED_NAMES.length];
}

/**
 * ¿El núcleo todavía no tiene nombre elegido? (su `name` sigue siendo el id por
 * defecto). Sirve para decidir si mostrar el primer contacto de nombrado.
 */
export function needsNaming(name: string, id: string): boolean {
  return name === id || name.startsWith(ID_PREFIX);
}

/** Normaliza un nombre introducido por el jugador (recorta, limita longitud). */
export function sanitizeName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 16);
}
