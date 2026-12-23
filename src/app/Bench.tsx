import { energyPercent } from './energyPercent';
import { historyOf } from './battleMemory';
import { Volume } from './Volume';
import { useState } from 'react';
import type { Nucleo, Slot } from '../shared';
import { chirp } from './medals';
import { useGameStore } from './GameStore';
import { Riko } from './Riko';
import { cardDef, PIECE_BY_ID } from '../duelo';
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
        Recargar · {energyPercent(n.energy)}%
      </button>
    </>
  );
}

export function repairGesture(n: Nucleo) {
  const gestures = { Oso: "Te ofrece la mano y espera a que termines.", Abeja: "Te pasa el tornillo y prueba el ritmo de sus motores.", Gato: "Se aparta un poco. Luego acerca la pieza para que la mires." };
  return gestures[n.medal ?? "Oso"];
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
      <p className="repair-gesture">{n.name}: {repairGesture(n)}</p>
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
  const history = historyOf(n);
  const favorite = history?.favorite;
  const close = history?.closest;
  const arm = history?.sacrifice;
  return (
    <>
      {!!n.life?.agency?.timeline?.length && <div className="agency-memories"><h3>Conversaciones</h3>
        {n.life.agency.timeline.slice(0, 4).map(d => <p key={d.id}>{n.name}: «{d.line}»</p>)}
      </div>}
      {n.medal && k?.tune && <blockquote>{echo[n.medal]}</blockquote>}
      {favorite && history && <p>★ {PIECE_BY_ID[favorite]?.name} · Su favorita en el taller. La usó en {history.uses[favorite]} duelos.</p>}
      {history?.favoriteCard && <p>★ {cardDef(history.favoriteCard).name} · Su técnica favorita, practicada en {history.cardUses?.[history.favoriteCard]} duelos.</p>}
      {close && <p>{close.hp === 1 ? 'Quedaba un punto' : 'Quedaban ' + close.hp + ' puntos'} de cabeza cuando vencimos a {close.rival}. {n.name} todavía guarda el tornillo que se soltó aquella tarde.</p>}
      {arm && <p>Despiece voluntario × {arm.count} · Contra {arm.rival}, {n.name} te entregó {arm.name} antes de soltar el brazo.</p>}
      {history?.comeback && <p>La revancha contra {history.comeback} · Esta vez ganamos. {n.name} pidió repetir el saludo del final.</p>}
      {history && Object.entries(history.rivals).map(([rival,r]) =>
        <small key={rival}>{rival} · {r.wins} {r.wins === 1 ? 'victoria' : 'victorias'} · {r.losses} {r.losses === 1 ? 'derrota' : 'derrotas'}<br/></small>)}
      {k?.repair && <p>Banco de reparación{ k.repair.rival ? " · después de " + k.repair.rival : ""}: ajustaron {k.repair.pieces.join(" y ")} juntos.</p>}
      {k?.battle && (
        <p>
          Contra {k.battle.rival} · {k.battle.assist ?? k.battle.card ?? 'Último duelo'}{' '}
          {k.battle.piece && ' / ' + k.battle.piece}
        </p>
      )}
    </>
  );
}
