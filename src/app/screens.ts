export type ScreenId =
  | 'incubadora'
  | 'taller'
  | 'crianza'
  | 'arena';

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
];
