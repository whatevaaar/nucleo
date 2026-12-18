import { useState, useRef } from 'react';
import {
  activeDeck,
  catalog,
  count,
  families,
  library,
  LIMIT,
  programs,
  validDeck,
} from '../duelo/programs';
import { useGameActions, useGameStore } from './GameStore';
import { PixelArt } from './PixelArt';
import './decks.css';
export function Decks() {
  const { state } = useGameStore();
  const actions = useGameActions();
  const l = library(state.save?.library);
  const active = activeDeck(l);
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, set] = useState(active);
  const [family, filter] = useState('');
  const existing = l.decks.some((d) => d.name === draft.name.trim());
  return (
    <>
      <button
        className="deck-open"
        onClick={() => {
          set(active);
          dialog.current?.showModal();
        }}
      >
        Mazos · {active.name} ▸
      </button>
      <dialog className="deck-book" ref={dialog}>
        <div className="deck-tools">
          <button onClick={() => dialog.current?.close()}>Cerrar ×</button>
          <strong>Mis mazos · {l.collection.length} cartas</strong>
          <select
            aria-label="Cargar mazo"
            value={l.decks.find((d) => d.name === draft.name)?.name ?? ''}
            onChange={(e) =>
              set(l.decks.find((d) => d.name === e.target.value) ?? { name: '', cards: [] })
            }
          >
            <option value="">Nuevo mazo</option>
            {l.decks.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name === active.name ? '★ ' : ''}
                {d.name}
              </option>
            ))}
          </select>
          <input
            aria-label="Nombre del mazo"
            maxLength={28}
            placeholder="Nombre del mazo"
            value={draft.name}
            onChange={(e) => set({ ...draft, name: e.target.value })}
          />
          <button
            disabled={!validDeck(l, draft)}
            onClick={() => {
              actions.dispatch({
                type: 'saveDeck',
                deck: { ...draft, name: draft.name.trim() },
                now: Date.now(),
              });
              dialog.current?.close();
            }}
          >
            {existing ? 'Actualizar y usar' : 'Guardar y usar'}
          </button>
        </div>
        <p>
          15 de equipo + {draft.cards.length}/{LIMIT} programas · Máximo 2 copias. Cambia el nombre
          para guardar una copia.
        </p>
        <div className="deck-tools">
          {draft.cards.map((id, i) => (
            <button
              key={i}
              onClick={() => set({ ...draft, cards: draft.cards.filter((_, j) => j !== i) })}
            >
              {catalog[id].name} ×
            </button>
          ))}
        </div>
        <hr />
        <div className="deck-tools">
          {['', ...families].map((f) => (
            <button key={f} aria-pressed={family === f} onClick={() => filter(f)}>
              {f || 'Todas'}
            </button>
          ))}
        </div>
        <div className="program-grid">
          {programs
            .filter((p) => (!family || p.family === family) && l.collection.includes(p.id))
            .map((p) => {
              const used = count(draft.cards, p.id),
                owned = count(l.collection, p.id);
              return (
                <button
                  key={p.id}
                  disabled={draft.cards.length >= LIMIT || used >= Math.min(2, owned)}
                  onClick={() => set({ ...draft, cards: [...draft.cards, p.id] })}
                >
                  <small>
                    {p.family} {p.rare ? '★' : ''} · {used}/{owned}
                  </small>
                  <PixelArt id={p.id} />
                  <strong>
                    {p.cost}⚡ {p.name}
                  </strong>
                  <span>{p.text}</span>
                </button>
              );
            })}
        </div>
      </dialog>
    </>
  );
}
