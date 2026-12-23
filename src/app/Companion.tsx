import { Invitation } from './Invitation';
import { Prop } from './Props';
import { useEffect, useRef, useState, type ComponentProps, type PointerEvent } from 'react';
import type { Nucleo } from '../shared';
import { choose, immediate, voice, type Act } from './ritual';
import './motions.css';
import { habit, initialLife, type Experience } from './companion';
import { launch, ready, step } from './ball';
import { useGameStore } from './GameStore';
import { chirp, medals } from './medals';
import { Riko } from './Riko';
import './companion.css';

type Props = { n: Nucleo; sprite: ComponentProps<typeof Riko> };
function useExperience() {
  const { dispatch } = useGameStore();
  return (event: Experience) => dispatch({ type: 'experience', event, now: Date.now() });
}
export function Companion({
  n,
  sprite,
  paused,
  play,
}: Props & { paused: boolean; play: () => void }) {
  const record = useExperience();
  const { dispatch } = useGameStore();
  const [hidden, hide] = useState(() => document.hidden);
  useEffect(() => {
    function visibility() {
      hide(document.hidden);
      time(Date.now());
    }
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, []);
  const suspended = paused || hidden;
  const [now, time] = useState(Date.now);
  const [look, turn] = useState(0);
  const l = n.life ?? initialLife;
  useEffect(() => {
    if (suspended) return;
    time(Date.now());
    const clock = setInterval(() => time(Date.now()), 500);
    function follow(e: globalThis.PointerEvent) {
      const ratio = e.clientX / window.innerWidth;
      turn(ratio < 0.4 ? -1 : ratio > 0.6 ? 1 : 0);
    }
    window.addEventListener('pointermove', follow);
    return () => {
      clearInterval(clock);

      window.removeEventListener('pointermove', follow);
    };
  }, [suspended]);
  const broken = sprite.damage ?? [];
  const picked = choose(n, broken);
  const [held, hold] = useState<number>();

  const count = l.history?.count ?? 0;
  const decision =
    held === count && !suspended ? { ...picked, pose: 'invite' as const, duration: 9200 } : picked;
  const cue = immediate(n, now, broken);
  const mood = cue ?? decision.pose;
  useEffect(() => {
    if (suspended && held === count) {
      dispatch({ type: 'observed', pose: 'invite', count, now: Date.now() });
      hold(undefined);
    }
  }, [suspended, held, count, dispatch]);

  useEffect(() => {
    if (suspended || cue) return;
    const timer = setTimeout(() => {
      if (!document.hidden)
        dispatch({ type: 'observed', pose: decision.pose, count, now: Date.now() });
    }, decision.duration);
    return () => clearTimeout(timer);
  }, [dispatch, suspended, cue, count, decision.duration, decision.pose]);
  useEffect(() => {
    if (mood === 'invite' && !cue) hold(count);
  }, [mood, cue, count]);
  const tune = l.keepsakes?.tune;
  const medal = n.medal;
  useEffect(() => {
    if (suspended || mood !== 'hum' || !tune || !medal || document.hidden) return;
    const timers = tune.map((note, i) =>
      setTimeout(
        () => {
          if (!document.hidden) chirp(medal, note);
        },
        240 + i * 320,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [suspended, mood, tune, medal]);
  const stroked = l.touched !== undefined && now - l.touched < 1900 && mood !== 'space';
  const friend = medals[n.medal ?? 'Oso'];
  const faces: Partial<Record<Act, string>> = {
    hand: n.playerName ? n.playerName + '…?' : '(っ·ᴗ·)っ',
    sad: ':(',
    ball: '● ?',
    space: '>_<',
    watch: friend.face,
    rest: 'z Z',
    inspect: 'o.o',
    retry: '!!',
  };
  const move: Partial<Record<Act, number>> = {
    hand: 0,
    sad: -1,
    ball: habit(l),
    space: 1,
    watch: look,
    rest: -1,
    inspect: 1,
    retry: 0,
    stalk: 1,
    practice: -1,
  };
  return (
    <>
      {!suspended && mood === 'invite' && <Invitation key={count} n={n} />}
      <button
        className={
          'pet living ' +
          mood +
          (broken.includes('legs') ? ' stationary' : '') +
          (stroked ? ' pleased' : '') +
          (suspended ? ' frozen' : '')
        }
        style={{ left: 50 + (broken.includes('legs') ? 0 : (move[mood] ?? 0)) * 9 + '%' }}
        data-choices={decision.trace?.map((c) => c.pose + '=' + c.weight.toFixed(1)).join(' ')}
        aria-label={'Acariciar a ' + n.name}
        onClick={() => {
          const at = Date.now();
          if (l.spaceUntil > at) return;
          time(at);
          const offered =
            ['test', 'warm', 'juggle', 'stalk', 'salute'].includes(mood) ||
            (mood === 'hand' && !!l.touched);
          record({ kind: 'touch' });
          if (offered && !stroked && l.sadUntil <= at) record({ kind: 'greeting' });
          if (n.medal) chirp(n.medal, 1);
        }}
      >
        <span className="thought" role="status">
          {stroked ? friend.smile : (voice(n, mood) ?? faces[mood])}
        </span>
        <span className="ground" aria-hidden="true" />
        <span className="bodybot" style={{ scale: mood === 'space' ? '-1 1' : '1 1' }}>
          <Riko {...sprite} happy={sprite.happy || stroked || mood === 'victory'} />
          {mood === 'juggle' && (
            <span className="bolt" aria-hidden>
              <Prop id="bolt" />
            </span>
          )}
          {mood === 'warm' && (
            <span className="steam" aria-hidden>
              <Prop id="steam" />
            </span>
          )}
          {mood === 'hum' && (
            <span className="song" aria-hidden>
              <Prop id="note" />
            </span>
          )}
          {mood === 'stalk' && (
            <span className="dot" aria-hidden>
              <Prop id="dot" />
            </span>
          )}
          {mood === 'victory' && (
            <span className="sparkle" aria-hidden>
              <Prop id="spark" />
            </span>
          )}
        </span>
      </button>
      <button
        className={
          'toy ' +
          (mood === 'ball' || mood === 'retry' ? 'invite' : mood === 'inspect' ? 'examine' : '')
        }
        onClick={play}
        aria-label="Jugar a la pelota"
      >
        <span className="orb">
          <Prop id="ball" star={l.catches >= 5} />
        </span>
      </button>
      {tune && (
        <span className="tape" aria-hidden>
          <Prop id="tape" />
        </span>
      )}
      {mood === 'space' && <span className="boundary">Un ratito a solas…</span>}
    </>
  );
}
export function Court({ n, sprite, close }: Props & { close: () => void }) {
  const record = useExperience();
  const model = useRef(ready(50 + habit(n.life ?? initialLife) * 21));
  const [b, render] = useState({ ...model.current });
  const [tricks, complete] = useState(0);
  const [score, count] = useState(0);
  const [hint, say] = useState('Desliza la pelota hacia arriba o toca para pasar.');
  const [returns, receiveCount] = useState(0);
  const received=useRef(false);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const l = n.life ?? initialLife;
  const target = (n.seed + tricks) % 2 ? 'left' : 'right';
  const challenge = l.catches >= 2;
  useEffect(() => {
    let frame: number;
    let last = performance.now();
    const loop = (t: number) => {
      let dt = Math.min(0.06, (t - last) / 1000);
      last = t;
      const ball = model.current;
      const before = ball.robot;
      const active = ball.phase !== 'ready';
      while (dt > 0) {
        const d = Math.min(dt, 1 / 120);
        dt -= d;
        const event = step(ball, n, d);
        if (event === 'catch') {
          received.current=false;
          const match = challenge && ball.side === target;
          const total = tricks + Number(match);
          complete(total);
          count(score + 1);
          record({ kind: event, side: ball.side, streak: score + 1, tricks: total });
          if (n.medal) chirp(n.medal, 2);
          say(
            match && total === 3
              ? '¡Lo hicieron! Tres rebotes a pedido.'
              : match
                ? '¡Ese era! Ahora al otro lado.'
                : l.catches === 4
                  ? '¡Le pintó una estrella a su pelota!'
                  : ball.side !== 'center'
                    ? '¡De pared!'
                    : score === 2
                      ? '¡Tres seguidas!'
                      : '¡Te la devuelve! Prueba un rebote.',
          );
        } else if (event === 'miss') {
          count(0);
          record({ kind: event });
          say(n.medal === 'Gato' ? '¬.¬   ¿Otra?' : '¡Casi! Prueba un pase más suave.');
        }
      }
      if (active || before !== ball.robot) render({ ...ball });
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [n, score, tricks]);
  function point(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (100 * (e.clientX - rect.left)) / rect.width,
      y: (100 * (e.clientY - rect.top)) / rect.height,
      id: e.pointerId,
    };
  }
  function fire(dx: number, dy: number) {
    if (model.current.phase !== 'ready') return;
    model.current = launch(model.current.robot, dx, dy);
  }
  return (
    <div
      className="court"
      role="dialog"
      aria-label="Pelota"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <div className="courtbar">
        <strong>Pases · {score} <small>Recepciones · {returns}</small></strong>
        <button autoFocus onClick={close}>
          Volver
        </button>
      </div>
      <div
        className="field"
        onPointerDown={(e) => {
          if (model.current.phase !== 'ready' || drag.current) return;
          drag.current = point(e);
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerCancel={() => (drag.current = null)}
        onPointerUp={(e) => {
          const a = drag.current;
          if (!a || a.id !== e.pointerId) return;
          drag.current = null;
          const p = point(e);
          fire(p.x - a.x, p.y - a.y);
        }}
      >
        {challenge && (
          <span className={'request ' + target}>
            {target === 'left' ? '◀ ' : ' '}Rebota aquí · {tricks}
            {target === 'right' ? ' ▶' : ''}
          </span>
        )}
        <div className="court-mark" aria-hidden="true"/>
        <div
          className="catcher"
          style={{ left: b.robot + '%', translate: b.phase === 'return' ? '0 -8%' : '0 0' }}
        >
          <Riko {...sprite} happy={b.phase === 'return'} />
        </div>
        {b.phase==='return' && !received.current && <button className="receive-ball" data-ready={b.elapsed>=.35} onPointerDown={e=>e.stopPropagation()} onClick={()=>{
          if(model.current.phase!=='return'||received.current) return;
          received.current=true;
          if(model.current.elapsed>=.35){
            receiveCount(c=>c+1);say(n.name+' celebra tu recepción. ¡Otra!');
            if(n.medal)chirp(n.medal,1);
          }else say('¡Casi! Espera a que baje.');
        }}> {b.elapsed>=.35?'¡Recibe!':'Espera…'}</button>}
        <button
          aria-label="Pasar pelota" 
          className="orb"
          style={{ left: b.x + '%', top: b.y + '%' }}
          onClick={(e) => {
            if (!e.detail) fire(0, -50);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
              e.preventDefault();
              fire(e.key === 'ArrowLeft' ? -42 : 42, -52);
            }
          }}
        >
          <Prop id="ball" ball={b} star={l.catches >= 5} />
        </button>
      </div>
      <div className="tip" role="status">
        {score>=5 && b.phase==='ready' ? n.name+' te devuelve la pelota. ¿Una más o volvemos?' : hint}
      </div>
    </div>
  );
}
