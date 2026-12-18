import { supportName } from '../../duelo/guard';
import { signalFor, styles, disciplines, lessons, matchesSignal } from '../../duelo/signal';
import { cardDef } from '../../duelo';
import { PixelArt } from '../PixelArt';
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
  const skill = signalFor(n);
  const trainedCards = [
    ...new Set(Object.values(parts).flatMap((id) => PIECE_BY_ID[id]?.cards ?? [])),
  ].filter((id) => matchesSignal(id, skill.focus, skill.level));
  const level = Math.min(3, (save.rhythms?.length ?? 0) + 1);
  const pattern = Array.from(
    { length: level + 2 },
    (_, i) => ((n.seed % 3) + [0, 1, 2, 1, 0][i] + level) % 3,
  );
  const duel = save.arena;
  const prize =
    duel?.winner === 'a' &&
    !save.reward &&
    PIECE_MODELS.some((m) => !ownedModels(save).includes(m.id));
  function play(i: number) {
    if (i !== pattern[progress]) {
      say('Otra vez, desde el inicio.');
      setProgress(0);
      smile(false);
      return;
    }
    if (progress + 1 === pattern.length) {
      a.dispatch({ type: 'play', level, now: Date.now() });
      say(
        skill.level === 3
          ? 'Ya dominan los tres ritmos.'
          : '¡Al mismo ritmo! ' + lessons[skill.level],
      );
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
          <strong>{n.name}</strong>{' '}
          <span>
            <PixelArt kind="icon" id="heart" /> {n.bond}
          </span>
        </div>
        <button className="pet" aria-label={'Jugar con ' + n.name} onClick={() => open('play')}>
          <Riko name={n.name} parts={parts} seed={n.seed} damage={broken} happy={happy} />
        </button>
        <button
          className="hot arm"
          onClick={() => (broken.length ? open('repair') : a.navigate('taller'))}
        >
          <PixelArt kind="icon" id="arm" />
          {broken.length ? 'Reparar' : 'Armar'}
        </button>
        <button className="hot album" onClick={() => open('album')}>
          <PixelArt kind="icon" id="album" />
          Recuerdos
        </button>
        <button className="hot terminal" onClick={() => open('league')}>
          <PixelArt kind="icon" id="terminal" />
          Arena
        </button>
        <button className="hot meet" onClick={() => open('play')}>
          <PixelArt kind="icon" id="meet" />
          Jugar
          {!skill.level && (
            <span className="learn-dot" aria-hidden="true">
              !
            </span>
          )}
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
              <div className="lesson">
                <strong>
                  Vínculo {n.bond} ·{' '}
                  {skill.level === 3 ? 'Ritmos dominados' : 'Ritmo ' + level + ' de 3'}
                </strong>
                <p>
                  {skill.level === 0
                    ? 'Aprendan esta señal para pedir una carta en combate.'
                    : skill.level < 3
                      ? 'Siguiente ritmo · ' + lessons[skill.level]
                      : 'Puedes pedir una carta del mazo o del descarte, incluidas reacciones.'}
                </p>
              </div>
              <div className="notes">
                {pattern.map((v, i) => (
                  <span key={i} style={{ color: i < progress ? '#91ffad' : '#ffd576' }}>
                    {progress === 0 || i < progress ? notes[v] : '·'}
                  </span>
                ))}
              </div>
              {notes.map((v, i) => (
                <button key={v} onClick={() => play(i)}>
                  {v}
                </button>
              ))}
              <p role="status">{message || 'Memoriza la secuencia. Se oculta al primer toque.'}</p>
              <div className="practice">
                <strong>Señal · {styles[skill.focus]}</strong>
                <p>
                  {trainedCards.length
                    ? trainedCards.map((id) => cardDef(id).name).join(' · ')
                    : 'Sin cartas compatibles. Cambia de entrenamiento o de piezas.'}
                </p>
                <details>
                  <summary>Entrenar · 10 de energía</summary>
                  <p>
                    El último entrenamiento elige la especialidad. Tiro busca ataques a distancia,
                    Puntería busca cartas de precisión y Cuerpo a cuerpo busca golpes cercanos.
                  </p>
                  {disciplines.map((skill) => (
                    <button
                      key={skill}
                      disabled={n.energy < 10}
                      onClick={() => {
                        a.train(skill);
                        say(
                          'Practicaron ' +
                            styles[skill] +
                            '. La señal cambia para el próximo duelo.',
                        );
                        smile(true);
                      }}
                    >
                      {styles[skill]} · {n.affinities[skill]}
                    </button>
                  ))}
                </details>
              </div>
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
              <p>
                {skill.level && !trainedCards.length
                  ? 'Señal sin cartas compatibles. Cambia el armado o el entrenamiento.'
                  : skill.level
                    ? 'Señal preparada · ' + styles[skill.focus]
                    : 'En Jugar puedes aprender una señal para pedir una carta por duelo.'}
              </p>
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
                    <Riko
                      parts={{
                        head: r.models.head.id,
                        torso: r.models.torso.id,
                        leftArm: r.models.leftArm.id,
                        rightArm: r.models.rightArm.id,
                        legs: r.models.legs.id,
                      }}
                      name=""
                      seed={0}
                      enemy
                    />
                    {r.name}
                    <small>{r.teaches}</small>
                    <small className="rival-guard">
                      Cobertura en rondas pares · {supportName(r.pattern.id)}
                    </small>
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
