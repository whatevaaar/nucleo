import { plates, tail, wing } from './frameArt';
import type { Slot } from '../shared';

interface Props {
  parts: Record<Slot, string>;
  damage?: readonly Slot[];
  detach?: readonly (Slot | undefined)[];
  risk?: readonly Slot[];
  targets?: readonly Slot[];
  focusSlot?: Slot | null;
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

export function Riko({ parts, damage = [], risk = [], detach = [], targets, focusSlot, seed, enemy, rivalId, happy, name }: Props) {
  const accent = (slot: Slot) => focusSlot === slot ? 'focus' : targets?.includes(slot) ? 'legal' : risk.includes(slot) && 'risk';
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
    if (plates[id]) return draw(plates[id], 0, id === 'Mantis-arm' ? 13 : 27);
    if (id === 'lanzador-barrio') return <>
      {draw(art.grip,1,30)}{draw(art.launcher,7,21)}
      {draw('..#..\n.#w#.\n#tyt#\n.#o#.\n..#..',9,25)}
    </>;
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
  const mask = plates[parts.head];
  const hull = plates[parts.torso];
  const feet = plates[parts.legs];
  const tracks = feet && parts.legs === 'Tanque-legs';
  const low = !damage.includes('legs') && tracks;
  function legs() {
    if (tracks) return <>
      {draw(feet,29,36)}
      {draw('..##############################\n.#wwyyyyyyooooorrrrrrrrsssssssss#\n#ooooooooooooooorrrrrrrrssssssss#\n#ssccssccssccssccssccssccssccsss#\n.###############################',14,36)}
      {draw(feet,10,41)}{draw(feet,47,41,true)}
    </>;
    const y = parts.legs === 'Mantis-legs' ? 36 : 41;
    return <>
      {draw('..#########\n.#csccsscs#\n#ssbbbbb##\n.#######',18,38)}
      {draw(feet,16,y)}{draw(feet,48,y-2,true)}
    </>;
  }
  const optics: Record<string,string> = {
    'Felino-head': 'tw....wt\n.tt..tt',
    'Tanque-head': 'ttttwwtt\n..tttt',
    'Mantis-head': 'wt.t.t.wt\ntt.....tt',
    'Escarabajo-head': 'twtt.ttw\n.tt..tt',
  };
  const eye = damage.includes('head')
    ? 'ss..ss'
    : happy
    ? ' .tt..tt\nt..tt..t'.trim()
    : damage.length
      ? 'ttt..tt'
      : enemy
        ? 'tttttttt\n..tttt'
        : optics[parts.head] ?? look.eye;
  return (
    <svg
      viewBox="0 0 64 60"
      className="riko"
      shapeRendering="crispEdges"
      role="img"
      aria-label={name}
    >
      <path opacity=".46" fill="#17142c" d="M15 54h35v1h6v2h-6v1H15v-1H9v-2h6z" />
      <g transform={low ? 'translate(0 6)' : undefined}>
      {!damage.includes('torso') && parts.torso === 'Mantis-torso' &&
        <>{draw(wing,3,9)}{draw(wing,60,9,true)}</>}
      {(!damage.includes('legs') || detach.includes('legs')) && (
        <g data-detach={detach.includes('legs')} data-slot="legs" data-accent={accent('legs')}>
          {draw(
            '....###########\n..##csssssssscc##\n.#wcs#########ssc#\n#css#.........#ss#\n.###...........##',
            21,
            36,
          )}
          {parts.legs === 'Felino-legs' && draw(tail,1,25)}
          {feet ? legs() : parts.legs === 'piernas-orugas' ? (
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
      {(!damage.includes('leftArm') || detach.includes('leftArm')) && (
        <g data-detach={detach.includes('leftArm')} data-slot="leftArm" data-accent={accent('leftArm')}>
          {draw(shoulder, 49, 20, true)}
          <g transform="translate(41 0)">
            <g className="joint">{weapon(parts.leftArm)}</g>
          </g>
        </g>
      )}
      <g data-slot="torso" data-accent={accent('torso')} data-damaged={damage.includes('torso')}>
        {damage.includes('torso') ? (
          <g data-exposed-frame="true">
            {draw('..##################\n.#sscscccccsscsssss#\n.#ss#......#ss#...#\n..##........##...##',22,20)}
            {draw('...######\n..#scsbb#\n..#cscbs#\n...#sbs#\n...#sbs#\n..#csbs#\n..#ssbs#\n...#sbs#\n...#sbs#\n..#csbs#\n..#ssbs#\n...#sbs#\n..#csbs#\n.#########\n#sscssscs#\n.#########',27,24)}
          </g>
        ) : <>
          {draw(
            hull ?? (parts.torso === 'torso-reactor' ? art.reactor : enemy ? art.chest : look.chest),
            hull ? 33 - Math.floor(hull.trim().split('\n')[0].length / 2) - 1 : 24,
            25,
          )}
          {hull ? draw('..##########\n.#cscccssssc#\n.#sbbbbbbbbc#\n.#cscscscs#\n..##########',26,21) : draw(enemy ? art.scarf : look.scarf, 12, 20)}
        </>}
      </g>
      <g className="helmet" data-slot="head" data-accent={accent('head')} data-damaged={damage.includes('head')}>
        {mask ? draw(mask,23,22-mask.trim().split('\n').length) : draw(helmet.sprite, 23, helmet.y)}
        <g className="eyes">{draw(eye, mask ? 31 : 33, war ? 16 : 15)}</g>
        {damage.includes('head') && draw('cc...\n.c#..\n..c#.\n...c#',35,11)}
      </g>
      {(!damage.includes('rightArm') || detach.includes('rightArm')) && (
        <g data-detach={detach.includes('rightArm')} data-slot="rightArm" data-accent={accent('rightArm')}>
          {draw('....###\n...#scs#\n..#scs#\n.#scs#\n#sss#\n.###', 11, 29)}
          {draw(shoulder, 14, 22)}
          <g transform="translate(23 0) scale(-1 1)">
            <g className="joint">{weapon(parts.rightArm)}</g>
          </g>
        </g>
      )}
      </g>
    </svg>
  );
}
