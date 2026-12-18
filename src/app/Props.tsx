import { cells, palette } from './PixelArt';
import type { Ball } from './ball';
const shapes = {
  palm: `.....##.....
..##.ww.##..
.#wc#ww#wc#.
.#wc#ww#wc#.
.#wc#ww#wc##
.#wwwwwwwwsc
##wwwwwwwwsc
wcwwwttwwwsc
#cwwwttwwws#
.#cccccccs#.
..#sssss##..
...#####....`,
  music: `..############..
.#cccccccccccs#.
.#cbbbbbbbbbbs#.
.#btttttbyyyyb#.
.#btbtbtbybbyb#.
.#btttttbybbyb#.
.#bbbbbbyybyyb#.
.#cccccccccccs#.
..############..`,
  bolt: `..####..
.#wccc#.
#wcbbcs#
#ccbbcs#
.#cccs#.
..#cs#..
..#sc#..
..#cs#..
...##...`,
  steam: `..w...w.
.w...w..
..w...w.
...w...w
..c...c.
.c...c..`,
  note: `....####
..##yyw#
..#yyy##
..#y##y#
..#y##y#
.##y#yy#
#wy#yyy#
#yy####.
.##.....`,
  spark: `...w...
...y...
..ywy..
wywwwyw
..ywy..
...y...
...w...`,
  dot: `.rr.
rwwr
roor
.rr.`,
  tape: `##############
#cccccccccccs#
#b##########b#
#b#wwbbbbww#b#
#b#yybbbbyy#b#
#b##########b#
#sssyyyyyysss#
##############`,
};
const base = `.....######.....
...##wwwwyo##...
..#wwyooooooo#..
.#wyyoooooooor#.
.#wyoooooooorr#.
#wyoooooooooorr#
#yoooooooooorrr#
#ooooooooooorrr#
#oooooooooorrrb#
#roooooooorrrrb#
#rroooooorrrrbb#
.#rrroorrrrrbb#.
.#brrrrrrrrbb#..
..#bbrrrrbbb#...
...##bbbbb##....
.....######.....`.split('\n');
const badge = ['...y...', '..ywy..', 'yyyyyyy', '.ywwwy.', '..ywy..', '.yy.yy.', '.y...y.'];
export function sphere(frame: number, star: boolean, impact: boolean) {
  const grid = base.map((row) => row.split(''));
  for (const [a, b] of [
    [2, 7],
    [3, 7],
    [4, 6],
    [5, 5],
    [6, 4],
    [7, 3],
    [8, 2],
    [9, 2],
  ]) {
    let x = a,
      y = b;
    for (let j = 0; j < frame; j++) [x, y] = [15 - y, x];
    grid[y][x] = 'r';
  }
  if (star)
    badge.forEach((row, y) =>
      [...row].forEach((p, x) => {
        if (p !== '.') grid[y + 4][x + 4] = p;
      }),
    );
  if (impact)
    return grid.map((row) => [
      '.',
      '.',
      ...row.slice(0, 5),
      ...row.slice(7, 9),
      ...row.slice(11),
      '.',
      '.',
    ]);
  return grid;
}
export function Prop({
  id,
  ball,
  star = false,
}: {
  id: keyof typeof shapes | 'ball';
  ball?: Ball;
  star?: boolean;
}) {
  const grid =
    id === 'ball'
      ? sphere(Math.floor((ball?.travel ?? 0) / 10) % 4, star, (ball?.impact ?? 0) > 0)
      : shapes[id].split('\n').map((row) => row.split(''));
  return (
    <svg
      className={'object obj-' + id}
      aria-hidden="true"
      shapeRendering="crispEdges"
      viewBox={'0 0 ' + grid[0].length + ' ' + grid.length}
    >
      {Object.entries(cells(grid)).map(([key, d]) => (
        <path key={key} d={d} fill={palette[key]} />
      ))}
    </svg>
  );
}
