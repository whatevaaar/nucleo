import { medalKits } from '../../duelo/medalCards';
import { MemoryButton } from '../Memory';
import { useState } from 'react';
import { needsNaming, sanitizeName, suggestName } from '../../nucleo';
import { useGameActions, useGameStore } from '../GameStore';
import { Riko } from '../Riko';
import { DEFAULT_LOADOUT, primaryNucleo } from '../gameState';
import { animals, chirp, medals, type Medal } from '../medals';
import '../encounter.css';

function Coin({ animal }: { animal: Medal }) {
  const { color, icon } = medals[animal];
  return (
    <svg viewBox="0 0 32 34" aria-hidden="true" shapeRendering="crispEdges">
      <defs>
        <path
          id={animal}
          d="M10 1h12v2h4v3h3v4h2v12h-2v4h-3v3h-4v2H10v-2H6v-3H3v-4H1V10h2V6h3V3h4Z"
        />
      </defs>
      <use href={'#' + animal} y="2" fill="#703e58" />
      <use href={'#' + animal} fill={color} />
      <use href={'#' + animal} transform="translate(3 3) scale(.8125)" fill="#543754" />
      <use href={'#' + animal} transform="translate(5 5) scale(.6875)" fill="#221c39" />
      <path fill="#fff6d7" d="M10 1h10v1H10zM6 3h4v2H6zM3 6h2v4H3zM24 24h2v2h-2z" />
      <path
        className="pulse"
        fill={color}
        d={icon
          .flatMap((row, y) =>
            [...row].map((v, x) =>
              v === '#' ? 'M' + (8 + x * 1.5) + ' ' + (9 + y * 1.5) + 'h1.5v1.5h-1.5Z' : '',
            ),
          )
          .join('')}
      />
    </svg>
  );
}

export function IncubatorScreen() {
  const {
    state: { save },
  } = useGameStore();
  const a = useGameActions();
  const [picked, pick] = useState<Medal>();
  const [memory, reveal] = useState(false);
  const [draft, edit] = useState<string>();
  const n = save && primaryNucleo(save);
  if (!save || !n) return null;
  const animal = n.medal ?? picked;
  const info = animal && medals[animal];
  const name = sanitizeName(draft ?? suggestName(n.seed));
  return (
    <section className="encounter">
      <header>
        <MemoryButton />
        <h1>{n.medal ? 'Te está mirando' : 'Tres medallas'}</h1>
        {n.medal ? 'Medalla ' + n.medal : 'Elige un compañero, combate con cartas y gana juntos la Liga del Barrio.'}
      </header>
      {n.medal ? (
        <div className={'awakening ' + n.medal}>
          <Riko name="Tu compañero" parts={save.loadout ?? DEFAULT_LOADOUT} seed={n.seed} happy />
        </div>
      ) : (
        <div className="coins">
          {animals.map((m) => (
            <button
              key={m}
              aria-label={m} aria-pressed={picked === m}
              onClick={() => {
                pick(m);
                reveal(false);
                chirp(m);
              }}
            >
              <Coin animal={m} />
              {m}
              <small>{medalKits[m].style}</small>
            </button>
          ))}
        </div>
      )}
      <div className={animal ? 'receiver' : 'receiver waiting'}>
        <div aria-live="polite" key={String(memory) + animal}>
          {info ? (
            <>
              <strong>{n.medal ? info.smile : memory ? '· · ·' : info.face}</strong>
              <p>{n.medal ? info.wake : memory ? info.past : info.touch}</p>
            </>
          ) : (
            <>
              <strong>·　·　·</strong>
              <p>
                Algo parpadea bajo el polvo.
                <br />
                Toca una medalla para saludar.
              </p>
            </>
          )}
        </div>
        {!n.medal && picked && <div className="medal-kit"><strong>Cartas de {picked}</strong>
          {medalKits[picked].cards.map(c=><p key={c.id}><b>{c.cost}ϟ · {c.name}</b> — {c.text}</p>)}
          <small>Siempre en tu mazo, con cualquier equipo.</small>
        </div>}
        {n.medal ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!name || needsNaming(name, n.id)) return;
              chirp(n.medal!);
              a.rename(name);
            }}
          >
            <label>
              ¿Cómo lo llamarás?
              <input
                className="name-input"
                aria-label="Nombre del núcleo"
                maxLength={16}
                onFocus={(e) => e.target.select()}
                value={draft ?? suggestName(n.seed)}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <button type="submit" disabled={!name || needsNaming(name, n.id)}>Es {name}</button>
          </form>
        ) : (
          picked &&
          (memory ? (
            <>
              <small>Su cuerpo podrá cambiar. Su medalla se queda contigo.</small>
              <button
                onClick={() => {
                  chirp(picked);
                  a.dispatch({ type: 'insertMedal', medal: picked, now: Date.now() });
                }}
              >
                Elegir a {picked} y encender
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                chirp(picked);
                reveal(true);
              }}
            >
              Escuchar su recuerdo
            </button>
          ))
        )}
      </div>
    </section>
  );
}
