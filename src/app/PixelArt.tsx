import { catalog } from '../duelo/programs';
import { memo } from 'react';
import * as a from './sprites';

// Coordinates in the native 48x20 card illustration. Dots are transparent.
const shield = `
......ww
....wwttww
..wwttwwttww
wwttwwbbwwttww
wttwbbcccbwttw
wtwbbcwcccbwtw
wtwbccwwccbwtw
wtwbccwwccbwtw
.wtwbcwwcbwtw
.wtwbbccbbwtw
..wtwwbbwwtw
...wttwwttw
....wwttww
......ww`;
const fan = `
...ccccc
..cwwwc....cc
..cwwc....cwc
...cwctttcwwc
....ctwwwtwwc
.ccttwtttwttc
cwwwtwtttwt
cwwctwwwttcc
cwcc.tttcwwc
cc......cwwwc
.......ccwwwc
.......cccc`;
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
  'optica-scout': a.scout,
  'visor-guerra': a.visor,
  'torso-reactor': a.reactor,
  'torso-fortaleza': a.chest,
  hoja: a.blade,
  'martillo-hidraulico': a.hammer,
  'blaster-mki': a.gun,
  interceptor: a.shield,
  lanzador: a.launcher,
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
type Paint = (sprite: string, x: number, y: number, mono?: string) => void;
function illustration(
  id: string,
  put: Paint,
  line: (x: number, y: number, w: number, h: number, k: string) => void,
) {
  function spark(x: number, y: number) {
    put('..y\n..w\nywwwy\n..w\n..y', x - 2, y - 2);
  }
  function scope(x: number, y: number) {
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        line(x + i * 8, y + j * 5 - (j > 0 ? 2 : 0), 1, 3, 't');
        line(x + i * 8 - (i > 0 ? 3 : 0), y + j * 5, 4, 1, 't');
      }
  }
  function beam(y: number, end: number, col: string) {
    line(0, y - 1, end, 3, col);
    line(0, y, end + 2, 1, 'w');
    spark(end, y);
  }
  function echo(s: string) {
    put(s, 5, 1, 'd');
    put(s, 11, 1, 's');
    put(s, 17, 1);
  }
  if (id === 'inyeccion') {
    // Depósito al rojo, pistón y descarga del inyector.
    put(
      `....cccccccccccccc
...cwwwwwwwwwwwwwwc
..cbboooyyooooyyobbc
wwcbsrrryyrrrroorbscww
cccbsooyyyoooyyyobsccttttttt
..cbbrrooyrrrroyrbbc
...cssssssssssssssb
....bbbbbbbbbbbbbb`,
      10,
      6,
    );
    spark(38, 10);
    put(bolt, 15, 3);
    return;
  }
  if (id === 'frecuencia') {
    for (let i = 0; i < 32; i++) {
      const h = [1, 2, 5, 3, 7, 9, 4, 2][i % 8];
      line(8 + i, 10 - h, 1, h * 2, i % 2 ? 'o' : 'r');
      line(8 + i, 10 - h, 1, 1, 'y');
    }
    line(4, 10, 40, 1, 'w');
    put(bolt, 18, 2);
    spark(34, 10);
    return;
  }
  const p = catalog[id];
  if (p) {
    const art = [
      'inyeccion',
      'piston',
      'arco',
      'frecuencia',
      'liquida',
      'ignicion',
      'disipador',
      'fusible',
      'arranque',
      'latido',
    ];
    const motifs = [
      'rafaga',
      'perforante',
      'corte',
      'misil',
      'ventilar',
      'incinerar',
      'analizar',
      'guardia',
      'marcar',
      'aplastar',
    ];
    const i = p.family === 'Overclock' ? art.indexOf(id) : p.art;
    illustration(motifs[i], put, line);
    const color = p.family === 'Overclock' ? 'y' : p.family === 'Fortaleza' ? 't' : 'w';
    line(1, 1, 3, 17, 'd');
    for (let j = 0; j < 3; j++) line(1, 2 + j * 5, 3, 3, color);
    if (p.family === 'Fortaleza') put(shield, 32, 3);
    if (p.family === 'Chatarrero') put(fan, 31, 2);
    return;
  }
  switch (id) {
    case 'marcar':
      put(a.visor, 14, 1);
      scope(25, 10);
      line(24, 0, 1, 20, 'o');
      line(5, 10, 39, 1, 'o');
      spark(24, 10);
      break;
    case 'analizar':
      put(a.scout, 14, 1);
      scope(24, 10);
      line(9, 11, 30, 1, 't');
      for (let i = 0; i < 5; i++) line(37, 3 + i * 3, 3 + i, 1, 't');
      break;
    case 'perforante':
      put(shield, 12, 3, 's');
      put(shield, 18, 3, 'd');
      put(shield, 24, 3);
      beam(10, 43, 't');
      spark(28, 8);
      spark(34, 12);
      break;
    case 'rafaga':
      beam(4, 33, 'o');
      beam(10, 43, 'o');
      beam(16, 28, 'o');
      put(a.gun, -1, 5);
      break;
    case 'corte':
      for (let i = 0; i < 19; i++) line(9 + i, Math.round(17 - (i * i) / 22), 4, 1, 't');
      put(a.grip, 9, 10);
      put(a.blade, 15, 1);
      spark(31, 2);
      spark(24, 10);
      break;
    case 'aplastar':
      put(a.hammer, 19, 1);
      line(22, 12, 3, 7, 'c');
      line(6, 15, 36, 1, 'o');
      spark(16, 14);
      spark(30, 14);
      put('y...y.....y...y\n.yy..y...y..yy\n...yyyyyyyyy', 16, 11);
      break;
    case 'sujetar':
      put(a.claw, 10, 5);
      put(a.claw, 23, 5);
      line(15, 9, 16, 2, 'y');
      spark(23, 9);
      break;
    case 'incinerar':
      put(a.flame, 1, 7);
      put(fire, 23, 3);
      spark(39, 7);
      break;
    case 'combustion':
      put(fire, 9, 6);
      put(fire, 26, 7);
      put(fire, 17, 0);
      spark(23, 11);
      break;
    case 'emboscar':
      put(a.visor, 6, 2, 's');
      put(a.blade, 20, 3);
      spark(34, 5);
      break;
    case 'embestir':
      echo(a.boot);
      put('y..y\n.y..y\n..y..y\n...y..y\n..y..y\n.y..y\ny..y', 34, 7);
      break;
    case 'guardia':
      put(shield, 17, 3);
      for (let i = 0; i < 6; i++) line(31 + i, 9 - i, 3, 1, 'y');
      spark(31, 9);
      break;
    case 'blindaje-reactivo':
      beam(9, 14, 'o');
      put(shield, 17, 3);
      put(bolt, 27, 3);
      break;
    case 'desviar':
      beam(10, 20, 'o');
      put(a.blade, 15, 4);
      spark(22, 10);
      for (let i = 0; i < 9; i++) line(19 - i, 9 - i, 3, 1, 'y');
      break;
    case 'interferencia':
      for (const x of [7, 14, 21, 28, 35]) put('..t\n.t\nt\nt\nt\n.t\n..t', x, 6);
      put(bolt, 16, 4);
      break;
    case 'pulso-em':
      put(a.shield, 17, 3);
      for (const x of [4, 37]) put('..c\n.t\nt\nt\nt\n.t\n..c', x, 7);
      break;
    case 'sobrecarga':
      put(a.reactor, 14, 2);
      put(bolt, 23, 3);
      spark(11, 10);
      spark(36, 7);
      break;
    case 'ventilar':
      put(fan, 17, 4);
      for (const y of [5, 9, 13]) line(32, y, 9 - (y % 3), 1, 't');
      break;
    case 'esquivar':
      echo(a.scout);
      beam(16, 14, 'y');
      break;
    case 'replegarse':
      put(a.boot, 22, 1);
      put('..t..t\n.t..t\nt..t\n.t..t\n..t..t', 11, 7);
      break;
    case 'misil':
      beam(10, 24, 'o');
      put('rr\nrorcccccccc\nroowwwwwwwwo\nrooccccccccoo\nrorbbbbbbbb\nrr', 20, 7);
      break;
    case 'pulso-basico':
      put(a.reactor, 7, 3);
      beam(9, 40, 't');
      put(a.reactor, 7, 3);
      break;
    case 'enfriar':
      put(
        '...t..t..t\n....t.t.t\n.t...ttt...t\n..t...t...t\n...t..t..t\n....t.t.t\nttttttwtttttt\n....t.t.t\n...t..t..t\n..t...t...t\n.t...ttt...t\n....t.t.t\n...t..t..t',
        18,
        4,
      );
      spark(12, 6);
      spark(35, 12);
      break;
    case 'senuelo':
      put(a.scout, 7, 1, 'd');
      put(a.scout, 23, 1, 'c');
      scope(16, 10);
      break;
    default:
      throw new Error('Sin ilustración para ' + id);
  }
}
export function pixelPaths(id: string, kind: 'card' | 'part' | 'icon') {
  const grid = Array.from({ length: 24 }, () => Array<string>(48).fill('.'));
  function line(x: number, y: number, w: number, h: number, key: string) {
    for (let j = y; j < y + h; j++)
      if (grid[j]) grid[j].fill(key, Math.max(0, x), Math.max(0, x + w));
  }
  function put(template: string, x: number, y: number, mono?: string) {
    template
      .trim()
      .split('\n')
      .forEach((row, j) => {
        for (const m of row.matchAll(/([^.])\1*/g))
          line(x + m.index, y + j, m[0].length, 1, mono ?? m[1]);
      });
  }
  if (kind === 'card') illustration(id, put, line);
  else {
    const tile = (kind === 'part' ? parts : symbols)[id].trim();
    const rows = tile.split('\n'),
      size = kind === 'part' ? 24 : 14;
    put(
      tile,
      Math.floor((size - Math.max(...rows.map((r) => r.length))) / 2),
      Math.floor((size - rows.length) / 2),
    );
  }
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
  kind = 'card',
}: {
  id: string;
  kind?: 'card' | 'part' | 'icon';
}) {
  const size = kind === 'part' ? '24 24' : kind === 'icon' ? '14 14' : '48 20';
  return (
    <svg
      aria-hidden="true"
      className={'px-' + kind}
      viewBox={'0 0 ' + size}
      shapeRendering="crispEdges"
    >
      {kind === 'card' && (
        <>
          <path fill="var(--field,#30305e)" d="M0 0h48v20H0z" />
          <path
            fill="var(--streak,#514c86)"
            d="M0 2h21v1H0zM5 5h12v1H5zM30 3h18v1H30zM0 8h10v1H0zM0 13h16v1H0zM8 17h12v1H8zM31 16h17v1H31zM37 12h11v1H37z"
          />
        </>
      )}
      {Object.entries(pixelPaths(id, kind)).map(([k, d]) => (
        <path key={k} d={d} fill={palette[k]} />
      ))}
    </svg>
  );
});
