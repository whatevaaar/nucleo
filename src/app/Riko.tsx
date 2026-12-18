import type { Slot } from '../shared';

interface Props {
  parts: Record<Slot, string>;
  damage?: readonly Slot[];
  seed: number;
  enemy?: boolean;
  rivalId?: string;
  happy?: boolean;
  name: string;
}

import { chassis } from './chassis';
import * as art from './sprites';

const stamps = new Map<string, Record<string, string>>();
function stamp(template: string) {
  const cached = stamps.get(template);
  if (cached) return cached;
  const paths: Record<string, string> = {};
  template
    .trim()
    .split('\n')
    .forEach((row, y) => {
      for (const match of row.matchAll(/([^.])\1*/g)) {
        const color = match[1];
        const length = match[0].length;
        paths[color] = (paths[color] ?? '') + `M${match.index} ${y}h${length}v1h-${length}Z`;
      }
    });
  stamps.set(template, paths);
  return paths;
}

function rivalColors(id?: string) {
  if (id === 'liga-remache' || id === 'liga-final')
    return { y: '#ffdb78', o: '#ed7942', r: '#a63642', t: '#7cfff0' };
  if (id === 'liga-yunque')
    return { y: '#bbfff7', o: '#41aba9', r: '#305376', t: '#ffcc55' };
  return { y: '#9fbaff', o: '#6579d4', r: '#443885', t: '#ff643b' };
}

export function Riko({ parts, damage = [], seed, enemy, rivalId, happy, name }: Props) {
  const look = chassis(seed);
  const shoulder = enemy ? art.shoulder : look.shoulder;
  const boot = enemy ? art.boot : look.boot;
  const war = parts.head === 'visor-guerra';
  const helmet = war
    ? { sprite: art.visor, y: 5 }
    : enemy ? { sprite: art.scout, y: 5 } : look.helmet;
  const colors: Record<string, string> = {
    '#': '#16132c',
    b: '#282344',
    s: '#51537e',
    c: '#a1bdd4',
    w: '#fffbe4',
    ...(enemy ? rivalColors(rivalId) : look.colors),
  };
  function draw(template: string, x: number, y: number, flip = false) {
    return (
      <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
        {Object.entries(stamp(template)).map(([key, d]) => (
          <path key={key} fill={colors[key]} d={d} />
        ))}
      </g>
    );
  }
  function weapon(id: string) {
    if (id === 'interceptor') return draw(art.shield, 1, 25);
    if (id === 'lanzallamas') return draw(art.flame, -1, 28);
    if (id === 'blaster-mki') return draw(art.gun, 1, 27);
    return (
      <>
        {draw(art.grip, 1, 30)}
        {id === 'hoja'
          ? draw(art.blade, 7, 21)
          : id === 'lanzador'
            ? draw(art.launcher, 7, 21)
            : draw(art.hammer, 7, 19)}
      </>
    );
  }
  const eye = happy
    ? ' .tt..tt\nt..tt..t'.trim()
    : damage.length
      ? 'ttt..tt'
      : enemy
        ? 'tttttttt\n..tttt'
        : look.eye;
  return (
    <svg
      viewBox="0 0 64 60"
      className="riko"
      shapeRendering="crispEdges"
      role="img"
      aria-label={name}
    >
      <path opacity=".46" fill="#17142c" d="M15 54h35v1h6v2h-6v1H15v-1H9v-2h6z" />
      {!damage.includes('legs') && (
        <g data-slot="legs">
          {draw(
            '....###########\n..##csssssssscc##\n.#wcs#########ssc#\n#css#.........#ss#\n.###...........##',
            21,
            36,
          )}
          {parts.legs === 'piernas-orugas' ? (
            <>
              {draw(
                '..###########\n.#csccccscccs#\n#ssbbbbbbsssss#\n#ccssssssssscs#\n#sscccccscssbs#\n#ssbbssbbsss##\n#sscccs#####\n.######',
                22,
                39,
              )}
              {draw(art.track, 33, 40)}
              {draw(art.track, 17, 46)}
            </>
          ) : parts.legs === 'piernas-aracnidas' ? (
            <>
              {draw(art.claw, 28, 37)}
              {draw(art.claw, 49, 38, true)}
              {draw(art.claw, 14, 43)}
              {draw(art.claw, 42, 45, true)}
            </>
          ) : (
            <>
              {draw(boot, 46, 35, true)}
              {draw(boot, 17, 39)}
            </>
          )}
        </g>
      )}
      {!damage.includes('leftArm') && (
        <g data-slot="leftArm">
          {draw(shoulder, 49, 20, true)}
          <g transform="translate(41 0)">
            <g className="joint">{weapon(parts.leftArm)}</g>
          </g>
        </g>
      )}
      {draw(
        damage.includes('torso')
          ? '##ss##\n#sbbbs#\n#sbbbs#\n##ss##'
          : parts.torso === 'torso-reactor'
            ? art.reactor
            : enemy ? art.chest : look.chest,
        24,
        25,
      )}
      {draw(enemy ? art.scarf : look.scarf, 12, 20)}
      <g className="helmet">
        {draw(helmet.sprite, 23, helmet.y)}
        <g className="eyes">{draw(eye, 33, war ? 16 : 15)}</g>
      </g>
      {!damage.includes('rightArm') && (
        <g data-slot="rightArm">
          {draw('....###\n...#scs#\n..#scs#\n.#scs#\n#sss#\n.###', 11, 29)}
          {draw(shoulder, 14, 22)}
          <g transform="translate(23 0) scale(-1 1)">
            <g className="joint">{weapon(parts.rightArm)}</g>
          </g>
        </g>
      )}
    </svg>
  );
}
