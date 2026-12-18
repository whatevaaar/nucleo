import { useEffect, useRef, useState } from 'react';
import type { Nucleo } from '../shared';
import { chirp } from './medals';
import { habit, initialLife, type Side } from './companion';
import { Prop } from './Props';
import { useGameStore } from './GameStore';
import './invitation.css';

const prompt = { Gato: 'Devolver pelota', Abeja: 'Completar compás', Oso: 'Tomar su mano' };
const finish = { Gato: '¡La atrapó!', Abeja: '♪  ♪  ♪', Oso: '(^.^)' };
const alone = { Gato: '¬.¬', Abeja: '♪', Oso: '(-.-)' };
export function Invitation({ n }: { n: Nucleo }) {
  const animal = n.medal ?? 'Oso';
  const [stage, change] = useState<'look' | 'offer' | 'alone' | 'shared'>('look');
  const { dispatch } = useGameStore();
  const locked = useRef(false);
  const x = useRef<number | undefined>(undefined);
  const side = habit(n.life ?? initialLife);
  const familiar = n.life?.memories.some((m) => m.kind === 'comfort' || m.kind === 'palm');
  useEffect(() => {
    const after = (ms: number, fn: () => void) =>
      setTimeout(() => {
        if (!document.hidden && !locked.current) fn();
      }, ms);
    const timers = [
      after(animal === 'Oso' && familiar ? 500 : 1500, () => change('offer')),
      after(6800, () => {
        change('alone');
        if (animal === 'Abeja') chirp(animal, 1);
      }),
    ];
    if (animal === 'Abeja')
      for (const note of [0, 1]) timers.push(after(260 + note * 510, () => chirp(animal, note)));
    return () => timers.forEach(clearTimeout);
  }, [animal, familiar]);
  function answer(direction: Side) {
    if (stage !== 'offer' || locked.current) return;
    locked.current = true;
    change('shared');
    const note = direction === 'left' ? 0 : direction === 'right' ? 1 : 2;
    dispatch({ type: 'experience', event: { kind: 'reply', direction, note }, now: Date.now() });
    chirp(animal, note);
  }
  const waiting = stage === 'offer';
  return (
    <div
      className={
        'invitation ' + animal + ' ' + stage + (side < 0 ? ' west' : side > 0 ? ' east' : '')
      }
    >
      <button
        className="respond"
        disabled={!waiting}
        aria-label={prompt[animal]}
        onPointerDown={(e) => {
          x.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerCancel={() => (x.current = undefined)}
        onPointerUp={(e) => {
          if (x.current === undefined) return;
          const dx = e.clientX - x.current;
          x.current = undefined;
          answer(Math.abs(dx) < 12 ? 'center' : dx < 0 ? 'left' : 'right');
        }}
        onClick={() => answer('center')}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            answer(e.key === 'ArrowLeft' ? 'left' : 'right');
          }
        }}
      >
        {animal === 'Gato' ? (
          <Prop id="ball" star={(n.life?.catches ?? 0) >= 5} />
        ) : animal === 'Abeja' ? (
          <Prop id="music" />
        ) : (
          <Prop id="palm" />
        )}
      </button>
      <span className="requestText" role="status">
        {waiting
          ? prompt[animal]
          : stage === 'shared'
            ? finish[animal]
            : stage === 'alone'
              ? alone[animal]
              : '…'}
      </span>
    </div>
  );
}
