export type ScreenId =
  | 'incubadora'
  | 'taller'
  | 'crianza'
  | 'liga'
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
  { id: 'liga', label: 'Liga del Barrio' },
  { id: 'arena', label: 'Arena' },
];
