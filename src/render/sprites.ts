// render/sprites.ts — GENERADOR de sprites placeholder ORIGINALES (pixel-art).
// CERO assets externos: cada pieza se dibuja por código como una grilla de tonos
// a ~32–48px, con SILUETAS claramente distintas por variante/arquetipo y una
// diferencia visual por pose. Función PURA y DETERMINISTA: misma entrada ⇒ misma
// grilla (sin RNG), requisito del contrato visual.
//
// IMPORTANTE (desacople V-4): el "sprite" es un dato (SpriteProgram = grilla de
// tonos + tamaño). El atlas lo rasteriza y el compositor lo apila. En V-4, la
// generación por código se reemplaza por sprites cargados SIN tocar el compositor
// ni el atlas: basta con que la fuente entregue un SpriteProgram equivalente.

import type { Slot } from '../shared';
import type { Layer, Pose } from './pose';

/**
 * Tono de una celda del sprite. Indexa un color de la paleta del bot:
 *   0 = transparente (silueta), 1 = dark, 2 = base, 3 = light, 4 = accent.
 * Un 5º tono `5` = tono "neutro/metal" para detalles fríos (ej. articulaciones),
 * mapeado por el compositor a un gris derivado (no de la paleta temática).
 */
export type Tone = 0 | 1 | 2 | 3 | 4 | 5;

/**
 * Programa de sprite: la grilla `rows×cols` de tonos de UNA pieza en UNA pose.
 * Es el formato intermedio común (código hoy; imágenes en V-4).
 */
export interface SpriteProgram {
  rows: number;
  cols: number;
  /** Grilla de tonos [row][col]. 0 = transparente. */
  cells: Tone[][];
}

/**
 * Dimensiones de grilla por capa (~32–48px al rasterizar con cell≈6px).
 * Siluetas con proporciones distintas por slot: cabeza ancha, brazos altos,
 * piernas anchas, torso voluminoso, tinpet como base/sombra.
 */
export function gridSizeFor(layer: Layer): { rows: number; cols: number } {
  switch (layer) {
    case 'head':
      return { rows: 7, cols: 8 };
    case 'torso':
      return { rows: 8, cols: 8 };
    case 'leftArm':
    case 'rightArm':
      return { rows: 8, cols: 4 };
    case 'legs':
      return { rows: 6, cols: 8 };
    case 'tinpet':
      return { rows: 4, cols: 8 };
    default:
      return { rows: 6, cols: 6 };
  }
}

/** Crea una grilla vacía (todo transparente) del tamaño dado. */
function emptyGrid(rows: number, cols: number): Tone[][] {
  const g: Tone[][] = [];
  for (let r = 0; r < rows; r++) {
    g.push(new Array<Tone>(cols).fill(0));
  }
  return g;
}

/** Pinta un rectángulo macizo de un tono (recortado a la grilla). */
function fillBox(
  g: Tone[][],
  r0: number,
  c0: number,
  r1: number,
  c1: number,
  tone: Tone,
): void {
  const rows = g.length;
  const cols = rows > 0 ? g[0].length : 0;
  for (let r = Math.max(0, r0); r < Math.min(rows, r1); r++) {
    for (let c = Math.max(0, c0); c < Math.min(cols, c1); c++) {
      g[r][c] = tone;
    }
  }
}

/** Pone un píxel si cae dentro de la grilla. */
function px(g: Tone[][], r: number, c: number, tone: Tone): void {
  if (r < 0 || c < 0 || r >= g.length || c >= (g[0]?.length ?? 0)) return;
  g[r][c] = tone;
}

/**
 * Familia de silueta de cabeza derivada de la variante (3 formas distintas):
 *   0 = redonda (casco), 1 = angular (visor estrecho), 2 = con antena/cresta.
 */
function headFamily(variant: number): 0 | 1 | 2 {
  return (variant % 3) as 0 | 1 | 2;
}

/** Dibuja la silueta base de una cabeza según su familia + detalle de visor. */
function drawHead(variant: number): Tone[][] {
  const { rows, cols } = gridSizeFor('head');
  const g = emptyGrid(rows, cols);
  const fam = headFamily(variant);

  if (fam === 0) {
    // Casco redondeado: esquinas recortadas.
    fillBox(g, 1, 1, rows, cols - 1, 2);
    fillBox(g, 0, 2, 1, cols - 2, 2);
    px(g, 1, 1, 0);
    px(g, 1, cols - 2, 0);
  } else if (fam === 1) {
    // Angular: bloque recto con "mandíbula" estrecha abajo.
    fillBox(g, 0, 1, rows - 1, cols - 1, 2);
    fillBox(g, rows - 1, 2, rows, cols - 2, 2);
  } else {
    // Con cresta/antena central + cabeza compacta.
    fillBox(g, 2, 1, rows, cols - 1, 2);
    fillBox(g, 0, Math.floor(cols / 2) - 1, 2, Math.floor(cols / 2) + 1, 1);
    px(g, 0, Math.floor(cols / 2), 4); // punta de antena = acento.
  }

  // Contorno superior oscuro para dar volumen (fila de "casco").
  for (let c = 0; c < cols; c++) {
    const topRow = fam === 2 ? 2 : fam === 0 ? 0 : 0;
    if (g[topRow]?.[c] === 2) g[topRow][c] = 3; // highlight superior.
  }

  // Visor/ojo: banda de acento, posición según familia (identidad clara).
  const eyeRow = fam === 1 ? Math.floor(rows / 2) : Math.floor(rows / 2) + 1;
  const eyeC0 = 2 + (variant % 2);
  fillBox(g, eyeRow, eyeC0, eyeRow + 1, cols - 2, 4);

  return g;
}

/**
 * Familia de torso derivada de la variante (3 volúmenes distintos):
 *   0 = compacto, 1 = ancho con hombreras, 2 = alto con quilla central.
 */
function torsoFamily(variant: number): 0 | 1 | 2 {
  return (variant % 3) as 0 | 1 | 2;
}

/** Dibuja la silueta de un torso con su "core" (hogar visual del núcleo). */
function drawTorso(variant: number): Tone[][] {
  const { rows, cols } = gridSizeFor('torso');
  const g = emptyGrid(rows, cols);
  const fam = torsoFamily(variant);
  const mid = Math.floor(cols / 2);

  if (fam === 0) {
    fillBox(g, 1, 1, rows - 1, cols - 1, 2); // bloque compacto.
  } else if (fam === 1) {
    fillBox(g, 0, 0, 2, cols, 2); // hombreras anchas arriba.
    fillBox(g, 2, 1, rows - 1, cols - 1, 2);
  } else {
    fillBox(g, 0, 1, rows, cols - 1, 2); // alto.
    fillBox(g, 0, mid - 1, rows, mid + 1, 3); // quilla central clara.
  }

  // Placas laterales (dark) para dar costuras.
  for (let r = 2; r < rows - 1; r++) {
    px(g, r, 1, 1);
    px(g, r, cols - 2, 1);
  }

  // Core del núcleo: cuadro de acento en el centro (SIEMPRE visible, identidad).
  fillBox(g, mid - 1, mid - 1, mid + 1, mid + 1, 4);
  px(g, mid, mid, 3); // brillo del core.

  return g;
}

/**
 * Familia de brazo derivada de variante + tipo de ataque:
 *   kind 'shoot' = cañón (boca ancha al final),
 *   kind 'melee' = garra/hoja (punta afilada),
 *   kind 'aim'   = emisor fino (otro perfil).
 * La variante modula el grosor/relleno dentro de cada kind.
 */
export type ArmKind = 'shoot' | 'melee' | 'aim';

/** Dibuja un brazo. `side` -1 = izquierdo, +1 = derecho (para orientar detalles). */
function drawArm(variant: number, kind: ArmKind, side: -1 | 1): Tone[][] {
  const { rows, cols } = gridSizeFor('leftArm');
  const g = emptyGrid(rows, cols);

  // Hombro/articulación arriba (tono metal neutro = 5).
  fillBox(g, 0, 0, 2, cols, 5);
  // Antebrazo (base) en casi toda la altura.
  fillBox(g, 2, 1, rows, cols - 1, 2);

  if (kind === 'shoot') {
    // Cañón: boca ancha de acento al final (abajo), cuerpo recto.
    fillBox(g, 2, 0, rows - 1, cols, 2);
    fillBox(g, rows - 2, 0, rows, cols, 4); // boca del cañón.
    px(g, rows - 1, Math.floor(cols / 2), 3);
  } else if (kind === 'melee') {
    // Garra/hoja: punta afilada (acento) que sobresale al lado exterior.
    fillBox(g, 2, 1, rows - 2, cols - 1, 2);
    const tipC = side < 0 ? 0 : cols - 1; // exterior según lado.
    px(g, rows - 2, tipC, 4);
    px(g, rows - 1, tipC, 4);
    px(g, rows - 3, tipC, 3);
  } else {
    // Emisor 'aim': fino, con lente de acento en la punta.
    fillBox(g, 2, 1, rows, cols - 1, 2);
    fillBox(g, rows - 2, 1, rows - 1, cols - 1, 4); // banda emisora.
  }

  // Remache/variante: un píxel claro a distinta altura por variante.
  px(g, 3 + (variant % 3), Math.floor(cols / 2), 3);

  return g;
}

/**
 * Familia de piernas derivada de la variante (3 tipos de locomoción):
 *   0 = rueda, 1 = pata (bípeda), 2 = oruga.
 */
function legsFamily(variant: number): 0 | 1 | 2 {
  return (variant % 3) as 0 | 1 | 2;
}

/** Dibuja piernas con silueta muy distinta por tipo de locomoción. */
function drawLegs(variant: number): Tone[][] {
  const { rows, cols } = gridSizeFor('legs');
  const g = emptyGrid(rows, cols);
  const fam = legsFamily(variant);
  const mid = Math.floor(cols / 2);

  // Cadera/placa superior común.
  fillBox(g, 0, 1, 2, cols - 1, 2);

  if (fam === 0) {
    // Rueda: gran círculo aproximado con eje de acento.
    fillBox(g, 2, 0, rows, cols, 1); // neumático oscuro.
    fillBox(g, 3, 1, rows - 1, cols - 1, 2); // cuerpo.
    fillBox(g, mid, mid - 1, mid + 2, mid + 1, 4); // eje/acento central.
    px(g, 2, 0, 0);
    px(g, 2, cols - 1, 0);
    px(g, rows - 1, 0, 0);
    px(g, rows - 1, cols - 1, 0);
  } else if (fam === 1) {
    // Patas bípedas: dos columnas con hueco en medio.
    fillBox(g, 2, 1, rows, 3, 2);
    fillBox(g, 2, cols - 3, rows, cols - 1, 2);
    fillBox(g, rows - 1, 0, rows, 3, 1); // pies.
    fillBox(g, rows - 1, cols - 3, rows, cols, 1);
  } else {
    // Oruga: base ancha y baja con "eslabones" de acento.
    fillBox(g, 2, 0, rows, cols, 2);
    fillBox(g, rows - 1, 0, rows, cols, 1); // banda de rodaje.
    for (let c = 0; c < cols; c += 2) px(g, rows - 1, c, 4); // eslabones.
  }

  return g;
}

/** Dibuja el tinpet (chasis base): sombra/plataforma bajo el bot, por variante. */
function drawTinpet(variant: number): Tone[][] {
  const { rows, cols } = gridSizeFor('tinpet');
  const g = emptyGrid(rows, cols);
  // Plataforma elíptica aproximada (sombra del chasis).
  fillBox(g, rows - 2, 1, rows, cols - 1, 1);
  fillBox(g, rows - 1, 0, rows, cols, 1);
  // male = plataforma más ancha/angular; female = más estrecha/curva.
  if (variant % 2 === 0) {
    fillBox(g, rows - 3, 2, rows - 2, cols - 2, 2);
  } else {
    fillBox(g, rows - 3, 3, rows - 2, cols - 3, 2);
  }
  // Luz indicadora de acento al centro.
  px(g, rows - 2, Math.floor(cols / 2), 4);
  return g;
}

/**
 * Aplica la POSE a un sprite ya dibujado, de forma determinista:
 *   - idle:    sin cambios.
 *   - attack:  flash — algunos tonos base suben a claro (destello).
 *   - damaged: grietas — se vacían celdas en un patrón fijo (muescas).
 *   - broken:  fragmentado — se vacía ~1/3 del cuerpo en patrón fijo.
 * El tinte de color (gris de broken, flash de attack) lo resuelve el compositor
 * vía el mapeo de tonos y el alpha; aquí solo se altera la GEOMETRÍA de forma
 * reproducible, para que el atlas tenga una entrada por pose.
 */
function applyPose(g: Tone[][], pose: Pose): Tone[][] {
  if (pose === 'idle' || pose === 'attack') return g;
  const rows = g.length;
  const cols = rows > 0 ? g[0].length : 0;
  const out = g.map((row) => row.slice());
  if (pose === 'damaged') {
    // Grietas: vacía celdas en diagonal fija (determinista, legible).
    for (let r = 1; r < rows - 1; r++) {
      const c = (r * 3) % cols;
      if (out[r][c] !== 0) out[r][c] = 0;
    }
  } else if (pose === 'broken') {
    // Fragmentado: vacía ~1/3 en patrón de tablero disperso.
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if ((r * 5 + c * 3) % 3 === 0) out[r][c] = 0;
      }
    }
  }
  return out;
}

/** Deriva el ArmKind canónico de un slot de brazo (shoot izq / melee der). */
export function defaultArmKind(slot: Extract<Slot, 'leftArm' | 'rightArm'>): ArmKind {
  return slot === 'leftArm' ? 'shoot' : 'melee';
}

/**
 * Genera el SpriteProgram ORIGINAL de una capa, variante y pose.
 * Pura y determinista: es la única función que el atlas necesita de este módulo.
 *
 * @param layer   Capa (tinpet/legs/torso/leftArm/rightArm/head).
 * @param variant Índice de variante visual (skinIdx de la pieza / chasis).
 * @param pose    Pose a generar.
 * @param armKind Perfil del brazo (solo relevante para leftArm/rightArm).
 */
export function generateSprite(
  layer: Layer,
  variant: number,
  pose: Pose,
  armKind?: ArmKind,
): SpriteProgram {
  const v = Math.abs(Math.trunc(variant));
  let cells: Tone[][];
  switch (layer) {
    case 'head':
      cells = drawHead(v);
      break;
    case 'torso':
      cells = drawTorso(v);
      break;
    case 'leftArm':
      cells = drawArm(v, armKind ?? 'shoot', -1);
      break;
    case 'rightArm':
      cells = drawArm(v, armKind ?? 'melee', 1);
      break;
    case 'legs':
      cells = drawLegs(v);
      break;
    case 'tinpet':
      cells = drawTinpet(v);
      break;
    default:
      cells = emptyGrid(4, 4);
  }
  cells = applyPose(cells, pose);
  return { rows: cells.length, cols: cells[0]?.length ?? 0, cells };
}
