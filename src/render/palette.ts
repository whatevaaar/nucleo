// render/palette.ts — resolución de NOMBRE de paleta → set concreto de colores.
// El COLOR es una preocupación de render: el dominio (taller) solo guarda el
// NOMBRE de la paleta en la skin; aquí lo mapeamos a hexadecimales concretos.
//
// Los nombres de paleta son la fuente de verdad en `taller` (constante PALETTES).
// Este mapa debe cubrirlos todos; si faltara alguno (o llega un nombre
// desconocido), `resolvePalette` devuelve un FALLBACK seguro en vez de romper.
//
// Función PURA: no toca el canvas, es trivialmente testeable.

/**
 * Colores concretos de una paleta temática, usados por el compositor pixel.
 * Cuatro tonos + un acento cubren las 4 piezas y los detalles.
 */
export interface PaletteColors {
  /** Tono oscuro (sombras, contornos pixelados). */
  dark: string;
  /** Tono base (relleno principal del cuerpo/piezas). */
  base: string;
  /** Tono claro (luces, highlights). */
  light: string;
  /** Acento (detalles, "ojo"/visor, remates). */
  accent: string;
}

/**
 * Mapa NOMBRE→colores. Las claves replican EXACTAMENTE los nombres de
 * `taller` PALETTES. Añadir una paleta nueva en taller ⇒ añadir su entrada aquí
 * (si no, cae al fallback, que es seguro pero visualmente genérico).
 */
export const PALETTE_COLORS: Readonly<Record<string, PaletteColors>> = {
  'Deep Sea': { dark: '#0b2545', base: '#13547a', light: '#2e8bc0', accent: '#80ffdb' },
  'Rust Bucket': { dark: '#3b1f0e', base: '#8a4b23', light: '#c87f41', accent: '#ffd166' },
  'Neon Circuit': { dark: '#1a0b2e', base: '#5a189a', light: '#9d4edd', accent: '#39ff14' },
  'Forest Camo': { dark: '#1b2e1b', base: '#3f5e3a', light: '#6b8f5a', accent: '#d4e157' },
  'Magma Core': { dark: '#2b0a0a', base: '#8f1d1d', light: '#e63946', accent: '#ffb703' },
  'Arctic Frost': { dark: '#1d2e3a', base: '#3f6f8f', light: '#9ad1e6', accent: '#e8f7ff' },
  'Royal Violet': { dark: '#241046', base: '#4b2585', light: '#7b4fc0', accent: '#ffd6ff' },
  'Gold Rush': { dark: '#3a2c05', base: '#8a6d0f', light: '#d4af37', accent: '#fff3b0' },
};

/**
 * Paleta de respaldo: gris neutro legible. Se usa cuando el nombre no existe
 * en el mapa (paleta nueva sin color, dato corrupto, etc.). Nunca lanza.
 */
export const FALLBACK_PALETTE: PaletteColors = {
  dark: '#2b2b2b',
  base: '#5c5c5c',
  light: '#9a9a9a',
  accent: '#cfcfcf',
};

/**
 * Resuelve un NOMBRE de paleta a sus colores concretos.
 * - Nombre conocido ⇒ sus colores.
 * - Nombre desconocido / vacío / undefined ⇒ FALLBACK_PALETTE (seguro, nunca lanza).
 *
 * Acepta `undefined` para tolerar bots malformados (p.ej. sin cabeza/skin) sin
 * romper la escena: en ese caso cae al fallback. Defensa en profundidad.
 *
 * @param name Nombre de paleta tal cual lo guarda `skin.palette`.
 */
export function resolvePalette(name: string | undefined): PaletteColors {
  return (name !== undefined ? PALETTE_COLORS[name] : undefined) ?? FALLBACK_PALETTE;
}
