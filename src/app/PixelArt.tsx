import { plates } from './frameArt';
import { memo } from 'react';
import * as a from './sprites';

const bolt = `
........yyw
.......yww
......yww
.....yww
....yww
...ywwwwwww
..yyyyywww
......yww
.....yww
....yw
...yw
..y`;
const fire = `
.......o
......oyo
.....oyyo
...o.oyyoo.o
...ooyywyo.oo
..oyoyywwyooy
.oyyyywwwyyoyo
.oyyywwwwwyyyo
.oyywwwwwwwyyo
..oywwwwwwyyo
...ooyyyyooo
.....oooo`;
const wrench = `
........cc..c
.......cwc..c
.......cwwccc
.......cwwwc
......cwwcc
.....cwwc
....cwwc
...cwwc
..cwwc
.cwwc
.csc`;
const symbols: Record<string, string> = {
  arm: wrench,
  album:
    'wwwwwwwwwwww\nwbssssssssbw\nwbswwssossbw\nwbssssssssbw\nwbsssttsssbw\nwbsswttwssbw\nwbwwwwttwwbw\nwwwwwwwwwwww\nwwwwwwwwwwww',
  meet: '..wwwwwwww..\n.wccccccccw\nwcctcccccccw\nwctttccycorw\nwcctccccrccw\nwccwwwwwwccw\nwcw......wcw\nww........ww',
  terminal:
    'yy........yy\nywy......ywy\n.ywy....ywy\n..ywy..ywy\n...ywy ywy\n....ywywy\n..c..ywy..c\n...ccwywcc\n....c...c\n...c.c.c.c\n..w.......w'.replace(
      ' ',
      '.',
    ),
  heat: fire,
  energy: bolt,
  heart:
    '.ooo...ooo\noyooo.ooooo\noyooooooooo\nooooooooooo\n.ooooooooo\n..ooooooo\n...ooooo\n....ooo\n.....o',
};
const parts: Record<string, string> = {
  ...plates,
  'optica-scout': a.scout,
  'visor-guerra': a.visor,
  'torso-reactor': a.reactor,
  'torso-fortaleza': a.chest,
  hoja: a.blade,
  'martillo-hidraulico': a.hammer,
  'blaster-mki': a.gun,
  interceptor: a.shield,
  lanzador: a.launcher,
  'lanzador-barrio': a.launcher,
  lanzallamas: a.flame,
  'piernas-zancudas': a.boot,
  'piernas-aracnidas': a.claw,
  'piernas-orugas': a.track,
};
export const palette: Record<string, string> = {
  '#': '#100f25',
  b: '#292542',
  s: '#585680',
  c: '#a3c3e9',
  w: '#fffbe6',
  y: '#ffdc54',
  o: '#ff723b',
  r: '#bf3453',
  t: '#5af8ed',
  d: '#3356a7',
};
export function pixelPaths(id: string, kind: 'part' | 'icon') {
  const grid = Array.from({ length: 24 }, () => Array<string>(48).fill('.'));
  function line(x: number, y: number, w: number, h: number, key: string) {
    for (let j = y; j < y + h; j++)
      if (grid[j]) grid[j].fill(key, Math.max(0, x), Math.max(0, x + w));
  }
  function put(template: string, x: number, y: number) {
    template
      .trim()
      .split('\n')
      .forEach((row, j) => {
        for (const m of row.matchAll(/([^.])\1*/g))
          line(x + m.index, y + j, m[0].length, 1, m[1]);
      });
  }
  const tile = (kind === 'part' ? parts : symbols)[id].trim();
  const rows = tile.split('\n'),
    size = kind === 'part' ? 24 : 14;
  put(
    tile,
    Math.floor((size - Math.max(...rows.map((r) => r.length))) / 2),
    Math.floor((size - rows.length) / 2),
  );
  return cells(grid);
}
export function cells(grid: string[][]) {
  const paths: Record<string, string> = {};
  grid.forEach((row, y) => {
    for (const m of row.join('').matchAll(/([^.])\1*/g)) {
      const key = m[1],
        w = m[0].length;
      paths[key] = (paths[key] ?? '') + `M${m.index} ${y}h${w}v1h-${w}Z`;
    }
  });
  return paths;
}
export const PixelArt = memo(function PixelArt({
  id,
  kind,
}: {
  id: string;
  kind: 'part' | 'icon';
}) {
  const size = kind === 'part' ? '24 24' : '14 14';
  return (
    <svg
      aria-hidden="true"
      className={'px-' + kind}
      viewBox={'0 0 ' + size}
      shapeRendering="crispEdges"
    >
      {Object.entries(pixelPaths(id, kind)).map(([k, d]) => (
        <path key={k} d={d} fill={palette[k]} />
      ))}
    </svg>
  );
});
