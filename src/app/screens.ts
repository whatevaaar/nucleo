// Definición de las 5 pantallas del slice (routing simple en memoria, sin librería).

export type ScreenId =
  | 'incubadora'
  | 'taller'
  | 'crianza'
  | 'arena'
  | 'combate'
  | 'resultado';

export interface ScreenMeta {
  id: ScreenId;
  label: string;
}

/** Orden del flujo del slice (ver BUILD_SPEC §Flujo del slice). */
export const SCREENS: ScreenMeta[] = [
  { id: 'incubadora', label: 'Incubadora' },
  { id: 'taller', label: 'Taller' },
  { id: 'crianza', label: 'Crianza' },
  { id: 'arena', label: 'Arena' },
  { id: 'resultado', label: 'Resultado' },
];
