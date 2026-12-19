import { Volume } from './Volume';
import { useState } from 'react';
import type { Nucleo, Slot } from '../shared';
import { chirp } from './medals';
import { useGameStore } from './GameStore';
import { Riko } from './Riko';
import { PIECE_BY_ID } from '../duelo';
import { echo } from './ritual';

export function Radio({ n, close }: { n: Nucleo; close: () => void }) {
  const [notes, write] = useState<number[]>([]);
  const { dispatch } = useGameStore();
  const animal = n.medal ?? 'Oso';
  function teach() {
    dispatch({ type: 'experience', event: { kind: 'tune', notes }, now: Date.now() });
    close();
  }
  return (
    <>
      <h2>Cajita de música</h2>
      <Volume />
      <p>Toca cuatro notas. {n.name} las guardará para tararearlas en el taller.</p>
      <div className="phrase" role="status">
        {Array.from({ length: 4 }, (_, i) => ['▂', '▄', '▇'][notes[i]] ?? '·').join(' ')}
      </div>
      <div className="keys">
        {['Grave', 'Media', 'Aguda'].map((label, i) => (
          <button
            key={label}
            disabled={notes.length === 4}
            onClick={() => {
              chirp(animal, i);
              write([...notes, i]);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <button onClick={() => write([])}>Borrar</button>
      <button disabled={notes.length !== 4} onClick={teach}>
        Enseñar
      </button>
      <hr />
      <button
        onClick={() => {
          dispatch({ type: 'experience', event: { kind: 'nap' }, now: Date.now() });
          close();
        }}
      >
        Descansar juntos
      </button>
      <button
        disabled={n.energy >= 100}
        onClick={() => {
          dispatch({ type: 'feed', now: Date.now() });
          close();
        }}
      >
        Recargar · {n.energy}%
      </button>
    </>
  );
}

export function Repair({
  n,
  parts,
  broken,
  finish,
}: {
  n: Nucleo;
  parts: Record<Slot, string>;
  broken: readonly Slot[];
  finish: () => void;
}) {
  const [index, set] = useState(0);
  const slot = broken[index];
  if (!slot) return null;
  return (
    <div className="bench">
      <Riko name={n.name} parts={parts} damage={broken.slice(index)} seed={n.seed} />
      <button
        onClick={() => {
          if (n.medal) chirp(n.medal, index % 3);
          if (index + 1 === broken.length) finish();
          else set(index + 1);
        }}
      >
        Ajustar {PIECE_BY_ID[parts[slot]].name} · {index + 1}/{broken.length}
      </button>
    </div>
  );
}
export function Scrapbook({ n }: { n: Nucleo }) {
  const k = n.life?.keepsakes;
  return (
    <>
      {n.medal && k?.tune && <blockquote>{echo[n.medal]}</blockquote>}
      {k?.battle && (
        <p>
          Contra {k.battle.rival} · {k.battle.assist ?? k.battle.card ?? 'Último duelo'}{' '}
          {k.battle.piece && ' / ' + k.battle.piece}
        </p>
      )}
    </>
  );
}
