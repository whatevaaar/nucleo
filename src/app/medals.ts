import { playTones } from './synth';
import type { Nucleo } from '../shared';

export type Medal = NonNullable<Nucleo['medal']>;
export const animals: Medal[] = ['Oso', 'Abeja', 'Gato'];

export const medals = {
  Oso: {
    color: '#ffac66',
    face: '(-.-)',
    smile: '(^.^)',
    notes: [196, 262, 196],
    touch: 'La medalla está tibia. Al acercar la mano, sube un poquito la temperatura.',
    past: 'En la nieve, dos manoplas diminutas se calientan contra su pecho.',
    wake: 'Se tambalea. Antes de recuperar el equilibrio, te ofrece la mano a ti.',
    invite: 'Te acerca la palma para que marques el ritmo.',
    call: 'Te envuelve los dedos con las dos manos.',
    hello: '¿Tienes frío?',
    miss: 'Te espera con la mano extendida.',
    icon: [
      '.##.....##.',
      '####...####',
      '#.#######.#',
      '.#########.',
      '###.###.###',
      '####...####',
      '###..#..###',
      '.###...###.',
      '..#######..',
    ],
  },
  Abeja: {
    color: '#ffe063',
    face: 'o.o!',
    smile: '\\o/',
    notes: [659, 784, 988, 784],
    touch: 'Le das un toque. Te devuelve dos y deja un silencio justo para que entres tú.',
    past: 'Seis robots pasan tornillos de mano en mano. Cada uno canta una nota distinta.',
    wake: 'Recoge un tornillo suelto. Lo pone en tu palma y sale a buscar el siguiente.',
    invite: 'Ya lleva dos compases esperándote.',
    call: 'Marca el ritmo con el pie. Esta vez deja un espacio para tu nombre.',
    hello: '¿Otra vez juntos?',
    miss: 'Vuelve a marcar el compás con el pie.',
    icon: [
      '..#.....#..',
      '...#...#...',
      '.##.###.##.',
      '###.###.###',
      '##.......##',
      '..#######..',
      '..#.....#..',
      '...#####...',
      '.....#.....',
    ],
  },
  Gato: {
    color: '#af9cff',
    face: '¬.¬',
    smile: '=^.^=',
    notes: [523, 392, 587],
    touch: 'Nada. Retiras el dedo y una lucecita lo sigue hasta el borde de la medalla.',
    past: 'Un tejado de lámina. Alguien abre una ventana y silba las mismas tres notas.',
    wake: 'Te da la espalda. En el reflejo del vidrio ves que te está mirando.',
    invite: 'Te toca la muñeca tres veces con un dedo.',
    call: 'Se acerca a tu oído como si fuera a contarte un secreto.',
    hello: 'Te guardé un lugar.',
    miss: 'Finge distraerse para darte otro intento.',
    icon: [
      '#.........#',
      '##.......##',
      '####...####',
      '###########',
      '##..###..##',
      '###.###.###',
      '.####.####.',
      '..##...##..',
      '...#####...',
    ],
  },
};

export function chirp(animal: Medal, note?: number) {
  const melody = medals[animal].notes;
  const tones = note === undefined ? melody : [melody[note]];
  playTones(tones.map((hz,i) => [i * (animal === 'Abeja' ? .085 : .16), hz,hz,.17,'square',.05]));
}
