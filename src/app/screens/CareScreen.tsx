import { useState, useEffect } from 'react';
import { useGameActions, useGameStore } from '../GameStore';
import { DEFAULT_LOADOUT, ownedModels, primaryNucleo } from '../gameState';
import { Riko } from '../Riko';
import { PIECE_BY_ID, PIECE_MODELS, LEAGUE_RIVALS } from '../../duelo';

const notes = ['◆', '●', '▲'];
export function CareScreen() {
  const {
    state: { save },
  } = useGameStore();
  const a = useGameActions();
  const [panel, open] = useState<'play' | 'album' | 'league' | 'repair'>();
  const [progress, setProgress] = useState(0);
  const [message, say] = useState('');
  const [happy, smile] = useState(false);
  useEffect(() => {
    if (!happy) return;
    const timer = setTimeout(() => smile(false), 2600);
    return () => clearTimeout(timer);
  }, [happy]);
  const n = save && primaryNucleo(save);
  if (!save || !n) return null;
  const parts = save.loadout ?? DEFAULT_LOADOUT;
  const broken = save.damage ?? [];
  const level = Math.min(3, (save.rhythms?.length ?? 0) + 1);
  const pattern = Array.from(
    { length: level + 2 },
    (_, i) => ((n.seed % 3) + [0, 1, 2, 1, 0][i] + level) % 3,
  );
  const duel = save.arena;
  const prize =
    duel?.winner === 'a' && !save.reward && PIECE_MODELS.some((m) => !ownedModels(save).includes(m.id));
  function play(i: number) {
    if (i !== pattern[progress]) {
      say('Otra vez, desde el inicio.');
      setProgress(0);
      smile(false);
      return;
    }
    if (progress + 1 === pattern.length) {
      a.dispatch({ type: 'play', level, now: Date.now() });
      say('¡Al mismo ritmo!');
      setProgress(0);
      smile(true);
    } else {
      setProgress(progress + 1);
      say('');
      smile(false);
    }
  }
  return (
    <section className="home">
      <div className={'scene ' + n.temperament}>
        <div className="badge">
          <strong>{n.name}</strong> <span>♥ {n.bond}</span>
        </div>
        <button className="pet" aria-label={'Jugar con ' + n.name} onClick={() => open('play')}>
          <Riko name={n.name} parts={parts} seed={n.seed} damage={broken} happy={happy} />
        </button>
        <button
          className="hot arm"
          onClick={() => (broken.length ? open('repair') : a.navigate('taller'))}
        >
          {broken.length ? 'Reparar' : 'Armar'}
        </button>
        <button className="hot album" onClick={() => open('album')}>
          Recuerdos
        </button>
        <button className="hot terminal" onClick={() => open('league')}>
          Arena
        </button>
        <button className="hot meet" onClick={() => open('play')}>
          Jugar
        </button>
        {broken.length > 0 && (
          <button className="warning" onClick={() => open('repair')}>
            ⚠ {broken.map((s) => PIECE_BY_ID[parts[s]].name).join(' · ')} · Reparar gratis
          </button>
        )}
      </div>
      {panel && (
        <div className="tray">
          <button
            className="exit"
            aria-label="Volver al banco"
            onClick={() => {
              open(undefined);
              say('');
              setProgress(0);
            }}
          >
            ×
          </button>
          {panel === 'repair' && (
            <>
              <h2>Banco de reparación</h2>
              <p>{save.memories?.find((m) => m.includes(' ante '))}</p>
              <button
                onClick={() => {
                  a.dispatch({ type: 'mend', now: Date.now() });
                  smile(true);
                  open(undefined);
                }}
              >
                Reparar gratis
              </button>
            </>
          )}
          {panel === 'play' && (
            <>
              <h2>Imita a {n.name}</h2>
              <div className="notes">
                {pattern.map((v, i) => (
                  <span key={i} style={{ color: i < progress ? '#91ffad' : '#ffd576' }}>
                    {notes[v]}
                  </span>
                ))}
              </div>
              {notes.map((v, i) => (
                <button key={v} onClick={() => play(i)}>
                  {v}
                </button>
              ))}
              <p role="status">{message || 'Repite la secuencia de izquierda a derecha.'}</p>
              <details>
                <summary>Entrenar · 10 de energía</summary>
                {(['shoot', 'aim', 'melee'] as const).map((skill, i) => (
                  <button
                    key={skill}
                    disabled={n.energy < 10}
                    onClick={() => {
                      a.train(skill);
                      smile(true);
                    }}
                  >
                    {['Tiro', 'Puntería', 'Cuerpo a cuerpo'][i]} · {n.affinities[skill]}
                  </button>
                ))}
              </details>
              <button
                disabled={n.energy >= 100}
                onClick={() => {
                  a.feed();
                  smile(true);
                }}
              >
                Recargar · {n.energy}%
              </button>
            </>
          )}
          {panel === 'album' && (
            <>
              <h2>Recuerdos de {n.name}</h2>
              {duel && <button onClick={() => a.navigate('arena')}>Ver último duelo</button>}
              {save.memories?.map((m, i) => (
                <p key={i}>{m}</p>
              ))}
              <p>Primer encuentro · Elegiste el nombre {n.name}.</p>
            </>
          )}
          {panel === 'league' && (
            <>
              <h2>Liga de barrio</h2>
              {prize ? (
                <button onClick={() => a.navigate('arena')}>Elegir recompensa pendiente</button>
              ) : broken.length ? (
                <button onClick={() => open('repair')}>Reparar antes del duelo</button>
              ) : (
                LEAGUE_RIVALS.map((r) => (
                  <button
                    key={r.id}
                    className="rival"
                    onClick={() => a.dispatch({ type: 'start', rival: r.id, now: Date.now() })}
                  >
                    {r.name}
                    <small>{r.teaches}</small>
                  </button>
                ))
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
