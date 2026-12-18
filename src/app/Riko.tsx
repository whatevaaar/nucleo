import type { Slot } from '../shared';

interface Props {
  parts: Record<Slot, string>;
  damage?: readonly Slot[];
  seed: number;
  enemy?: boolean;
  happy?: boolean;
  name: string;
}

function Tool({ id }: { id: string }) {
  switch (id) {
    case 'lanzador':
      return (
        <g transform="rotate(-12 20 90)">
          <path d="M16 93V44H27V93" fill="#624765" />
          <rect x="0" y="43" width="43" height="31" fill="#ffe7be" rx="4" />
          <path d="M11 45L20 72M24 45L33 72" stroke="#db5c32" strokeWidth="6" />
          <ellipse cx="41" cy="58" rx="8" ry="16" fill="#503344" />
          <ellipse cx="42" cy="58" rx="5" ry="10" fill="#ff4c4c" />
        </g>
      );
    case 'martillo-hidraulico':
      return (
        <g transform="rotate(-7 19 91)">
          <path strokeWidth="6" d="M19 100V54" />
          <path fill="#eda331" d="M2 44H39V68H2Z" />
          <path fill="#30203e" d="M4 45h7l10 22h-7zM21 45h7l10 22h-7z" />
          <path stroke="#ffe7a4" d="M5 47h31" />
          <path fill="#9581a6" d="M0 42h6v28H0zM36 42h6v28h-6z" />
        </g>
      );
    case 'hoja':
      return <path fill="#bffff7" d="M20 96L4 33l14 10 9 43 6-2 1 6z" />;
    case 'interceptor':
      return (
        <g fill="#58dfd7">
          <path d="M19 92L5 65h28z" />
          <circle cx="19" cy="68" r="10" />
          <path d="M19 68V52M10 56l-6-6M28 56l6-6" />
        </g>
      );
    default:
      return (
        <g transform="rotate(35 20 91)">
          <rect
            x="4"
            y="77"
            width="34"
            height="30"
            rx="8"
            fill={id === 'lanzallamas' ? '#f65a27' : '#8344bb'}
          />
          <path fill="#ffd59a" d="M16 78h6v28h-6z" />
          <ellipse cx="6" cy="92" rx="9" ry="15" fill="#755483" />
          <ellipse cx="6" cy="92" rx="5" ry="9" fill={id === 'lanzallamas' ? '#ffcc4e' : '#241630'} />
        </g>
      );
  }
}

export function Riko({ parts, damage = [], seed, enemy, happy, name }: Props) {
  const paint = enemy ? (parts.head === 'visor-guerra' ? '#899cce' : '#ffa329') : '#a652da';
  const light = enemy ? '#ff6148' : ['#cdff31', '#79ffbb', '#faff56'][seed % 3];
  const cream = '#ffe4b1';
  const tired = damage.length > 0;
  return (
    <svg
      viewBox="-12 0 174 151"
      role="img"
      aria-label={name}
      className="riko"
      stroke="#20132d"
      strokeWidth="3"
      fill={paint}
      strokeLinejoin="round"
    >
      <ellipse cx="75" cy="140" rx="61" ry="7" stroke="none" fill="#240e36" opacity=".44" />
      {(['rightArm', 'leftArm'] as const).map((slot, i) => (
        <g key={slot} transform={i ? 'translate(150 0) scale(-1 1)' : ''}>
          {!damage.includes('legs') && (
            <g>
              <path strokeWidth="13" d="M66 101L54 121" />
              {parts.legs === 'piernas-orugas' ? (
                <rect x="25" y="116" width="50" height="24" rx="11" fill="#594663" />
              ) : parts.legs === 'piernas-aracnidas' ? (
                <path d="M70 110L32 109L12 140L34 119L48 120L38 140L65 119Z" />
              ) : (
                <path d="M44 112Q55 106 64 116L67 134H29Q28 117 44 112Z" />
              )}
              <path fill={cream} d="M35 125l8-9 16-1 2 8-17 1-6 6z" />
              <path fill="#463153" d="M29 133h39v7H29z" />
            </g>
          )}
          <circle cx="50" cy="85" r="10" fill="#45335b" />
          {!damage.includes(slot) && (
            <g className="joint">
              <path d="M48 83L24 94" strokeWidth="13" />
              <circle cx="37" cy="86" r="10" fill={cream} />
              <circle cx="21" cy="94" r="9" fill="#49365b" />
              <Tool id={parts[slot]} />
            </g>
          )}
        </g>
      ))}
      <path d="M49 77H101L94 110H56Z" fill={damage.includes('torso') ? '#52455e' : paint} />
      <path d="M57 100L94 98L92 108H57Z" fill="#50316a" />
      <path fill={parts.torso === 'torso-reactor' ? '#ff835e' : light} d="M75 81L85 91 75 101 65 91Z" />
      <path
        fill={enemy ? '#653f51' : cream}
        d="M62 75L26 79L38 75L24 69L61 68Q92 64 107 73L98 84L72 82L52 89L45 79Z"
      />
      <g className="helmet">
        <path d="M87 28q-13-3 1-5t1-5 1-5l10-4" fill="none" />
        <circle cx="102" cy="10" r="7" fill={light} />
        <circle cx="100" cy="8" r="2" fill="white" stroke="none" />
        <circle cx="43" cy="51" r="14" fill={cream} />
        <circle cx="110" cy="51" r="14" fill={cream} />
        <rect x="36" y="24" width="80" height="51" rx={enemy ? 5 : 21} />
        <path d="M42 44Q44 28 70 28H91" stroke="#ffc7ef" strokeWidth="4" fill="none" />
        <rect x="44" y="36" width="66" height="34" rx={enemy ? 3 : 14} fill="#170e25" />
        <path d="M50 48Q52 40 61 41H87" fill="none" stroke="#493751" />
        {parts.head === 'visor-guerra' && (
          <path d="M35 30L74 36 115 27 103 41 73 45 42 39Z" fill={cream} />
        )}
        <g className="eyes" fill={light} stroke="none">
          {(enemy ? [76] : [64, 91]).map((x) =>
            happy ? (
              <path
                key={x}
                d={'M' + (x - 6) + ' 56q6-14 12 0'}
                stroke={light}
                strokeWidth="4"
                fill="none"
              />
            ) : (
              <ellipse key={x} cx={x + (enemy ? 6 : 0)} cy="54" rx={enemy ? 13 : 5} ry={tired ? 3 : 9} />
            ),
          )}
        </g>
        {enemy && <path fill="#fbd998" d="M35 32L56 21H98L116 31V40H35Z" />}
        <path stroke="#ffda67" d="M39 54l-5 4m7 1-5 4" />
      </g>
    </svg>
  );
}
