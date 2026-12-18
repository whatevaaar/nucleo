import { createRng } from '../shared/rng';
import { boot, chest, scarf, scout, shoulder } from './sprites';

// La última fila de cada corona encaja con la frente Scout en y=9.
// El visor de guerra sustituye la cabeza completa al equiparlo.
const face = scout.trim().split('\n').slice(5).join('\n');
const crowns = [
  scout.trim().split('\n').slice(0, 5).join('\n'),
  // Liebre
  `
.###........###
.#wc#.......#wy#
.#wy#.......#yo#
..#yo#......#yo#
..#yo#......#or#
..#yo#.....#yo#
...#or#####yor#
...#wywwwwyyo##
`,
  // Rinoceronte
  `
.................##
................#w#
...............#wc#
......#########wc#
....##wwyyyyy#wc#
...#wyyooorr#wc#
..#wooorrrr#cs##
`,
  // Buzo
  `
.....###
....#wtw#
....#ctc#
.....#s#
....##s########
...#wwwwwwyyyyy#
..#wyyoooorrrroo#
..#cs##########s#
`,
  // Halcón
  `
##
#w####.......#####
.#wyyy#######wcy#
..#yoowwwwwyyyo#
##.#rrorryyyoo#
#w#####rrrooor###
.#wyyoo######wwyy##
..#oorrrwwwwyyyyooo#
`,
  // Escarabajo
  `
........#...#
.......#w#.#w#
.......#wy#yo#
........#yyo#
........#yo#
.....####yo####
....#wwyyoooyyo#
...#wyorr##rroor#
`,
  // Oso
  `
..####.......####
.#wyyc#.....#wyyo#
.#y##o#######o##r#
.#o##rwwwwwyyo##r#
..#rrcyyyyyyoorr#
...#csoooooorrs#
`,
  // Ronin
  `
#..................#
#w#..............#w#
.#wy#..........#wy#
..#wyy#..##..#wyo#
...#wyyo#wt#wyoo#
....#ryoo#t#yor#
...##rrro##orr##
..#wwwwyyyyyyyyy##
`,
];

const helmets = crowns.map((crown) => {
  const rows = crown.trim().split('\n');
  return { sprite: [...rows, face].join('\n'), y: 10 - rows.length };
});

const pauldrons = [
  shoulder,
  `
..##########
.#wcyyyyyyyo#
#wcyooorrroo#
#cyr######or#
#so#cwttcs#r#
#rr#ssssss#r#
#ss########s#
#cyyooooooro#
#oorrrr#####
.######ss#
.....#sb#
.....###
`,
  `
##
#w###
#wyyo#####
.#wyoyyyyo#
..#yoorrroo#
##.#rr###ro#
#w###cscc##
.#wyoo##s#
..#yorrs#
...#rrs#
....###
`,
  `
....#####
..##wcyyy##
.#wcyooorro#
.#cyo####ro#
#cyo#cwcs#ro#
#so#c#tt#s#r#
#so#s#tt#s#r#
.#or#scss#r#
.#rrr####ss#
..##rrrss##
....#####
`,
];

const greaves = [
  boot,
  `
.....#####
....#wccss#
....#csss#
..#########
.#wwcyyyyyy#
#wyooooooor#
#co#######r#
#so#cssss#r#
.#r#bbbb#r#
.#o######r#
.#yyyyyyoo#
.#oooooorr#
.#rr###rrr##
.#scwwwcyyyy#
#scyyoooooor#
#ssoorrrrrrs#
#bbbbbbbbbbb#
.###########
`,
  `
.....#####
....#wccss#
...#csssb#
...#ssbb#
....#cs#
##..#ss##
#w###bb#y#
.#wyy##yo#
..#yoooor#
..#orr##s#
..#rr#sb#
..#o#cs#
.#yo#ss###
.#or#ccwyy###
#cscwyyoooooo#
#sssooorrrr##
.##sssss###
...#####
`,
];

const plates = [
  chest,
  `
..###############
.#wwwcyyyyyyyyyyo#
#cyyyooorrrroyyyo#
#yooor##ssss##oro#
#oor##cwttttwc##r#
.#r#sc#tttttt#cs#
..##sb########bs#
...#rb#ssccss#br#
....#ro#ssss#or#
.....#ro####or#
.....#sroooors#
....#cs######sc#
....#sooyyyyorr#
.....#rs####sr#
......##....##
`,
  `
...############
..#wccyyyyyywwc#
.#coyyyooooyyyoc#
#coorr######orro#
#sr###c##c##c###r#
#ro#b#s#bs#bs#bor#
.#ro#s#bs#bs#bro#
..#ro########ro#
...#rr#ctttc#r#
....#s######ss#
.....#cccwccs#
....#yooorrroo#
....#rr######r#
.....#s#....#s#
......#......#
`,
];

const collars = [
  scarf,
  `
.........###........###
........#wy#########cy#
........#yoowwwwwwwyyo#
.........#rooyyyyyyoo#
..........#rroooooor#
...........#########
`,
  `
....###....###
..##wcc####wwc##..#####
##wccscwwwcwwwcc##wwwwc#
#####sscccsssccwwwcccs#
....#cw####sscccssss##
..##wcs#...#########
.#wccs#
#ccss#
#####
`,
];

// Luz, pintura, sombra y luz del núcleo. El acero conserva su rampa común.
const paints = [
  ['#ffce46', '#f46227', '#af2843', '#63ffbc'],
  ['#86fadb', '#1ab5ac', '#176188', '#ffe762'],
  ['#ffc1b1', '#f44860', '#99265b', '#68faff'],
  ['#e4bcff', '#a074f9', '#5e399b', '#baff51'],
  ['#e1ff72', '#86c33c', '#36685a', '#ffab59'],
  ['#94ecff', '#3788ef', '#35439c', '#ffef65'],
  ['#fffde4', '#c4d6e8', '#6573aa', '#ff6372'],
  ['#ffb5eb', '#ed62ae', '#96387f', '#58fff2'],
];

export function chassis(seed: number) {
  const rng = createRng(seed);
  function pick<T>(choices: T[]) {
    return choices[Math.floor(rng() * choices.length)];
  }
  const [y, o, r, t] = pick(paints);
  return {
    colors: { y, o, r, t },
    helmet: pick(helmets),
    shoulder: pick(pauldrons),
    boot: pick(greaves),
    eye: pick([
      'wttt..wt\n.ttt..tt\n..tt..t',
      '.wttttt\nwtwwwttt\n.tttttt',
      'wt....wt\ntt....tt\ntt....tt',
      'wwtttttt\n..tttt',
    ]),
    chest: pick(plates),
    scarf: pick(collars),
  };
}
