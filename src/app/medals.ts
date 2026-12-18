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

let audio: AudioContext | undefined;

// Sólo se llama desde gestos. La escena sigue funcionando sin audio.
export function chirp(animal: Medal, note?: number) {
  if (!window.AudioContext) return;
  try {
    const ctx = (audio ??= new AudioContext());
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    const melody = medals[animal].notes;
    const tones = note === undefined ? melody : [melody[note]];
    tones.forEach((hz, i) => {
      const t = ctx.currentTime + i * (animal === 'Abeja' ? 0.085 : 0.16);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.035, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  } catch {
    /* Audio deshabilitado por el navegador. */
  }
}
