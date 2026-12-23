import { firstDuel } from '../firstSession';
import { MemoryButton } from '../Memory';
import { CupRitual, rituals } from '../CupRitual';
import { energyPercent } from '../energyPercent';
import { Cup } from './Cup';
import './care.css';
import { Goal } from '../Plans';
import { Prop } from '../Props';
import { Radio, Repair, Scrapbook } from '../Bench';
import { Riko } from '../Riko';
import { medals, chirp } from '../medals';
import { sanitizeName } from '../../nucleo';
import { Decks } from '../Decks';
import { supportName } from '../../duelo/guard';
import { signalFor, styles, disciplines, lessons, matchesSignal } from '../../duelo/signal';
import { cardDef } from '../../duelo';
import { PixelArt } from '../PixelArt';
import { useState, useEffect } from 'react';
import { useGameActions, useGameStore } from '../GameStore';
import { DEFAULT_LOADOUT, primaryNucleo } from '../gameState';
import { Companion, Court } from '../Companion';
import { decide, proposal, type Answer, type Activity } from '../agency';
import { captions } from '../companion';
import { PIECE_BY_ID, LEAGUE_RIVALS } from '../../duelo';

const notes = ['◆', '●', '▲'];
export function CareScreen() {
  const {
    state: { save },
  } = useGameStore();
  const a = useGameActions();
  const [panel, open] = useState<'radio' | 'ball' | 'play' | 'album' | 'league' | 'repair' | 'agency' | 'cup'>();
  const [alias, setAlias] = useState('');
  const [progress, setProgress] = useState(0);
  const [message, say] = useState('');
  const [happy, smile] = useState(false);
  const [nextActivity, setNextActivity] = useState<Activity>();
  useEffect(() => {
    if (!happy) return;
    const timer = setTimeout(() => smile(false), 2600);
    return () => clearTimeout(timer);
  }, [happy]);
  const n = save && primaryNucleo(save);
  if (!save || !n) return null;
  const friend = n.medal && medals[n.medal];
  const asking = friend && save.rhythms?.includes(1) && !n.playerName;
  const parts = save.loadout ?? DEFAULT_LOADOUT;
  const broken = save.damage ?? [];
  const sprite = { name: n.name, parts, seed: n.seed, damage: broken, happy };
  const ball = () => {
    if ((n.life?.spaceUntil ?? 0) > Date.now()) {
      open(undefined);
      return;
    }
    open('ball');
  };
  const run = save.league;
  const celebrate = !!run?.titles && run.ritual?.title !== run.titles;
  const request = proposal(n);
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
  const prize = duel?.winner === 'a' && !save.reward;
  const startPlaying = () => {
    if (n.medal) chirp(n.medal);
    open('play');
  };
  function play(i: number) {
    if (n?.medal) chirp(n.medal, i);
    if (i !== pattern[progress]) {
      say(friend ? friend.miss : 'Otra vez, desde el inicio.');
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
  const priority = broken.length ? 'repair' : prize || (duel && duel.phase !== 'finished') ? 'arena'
    : !skill.level || asking ? 'bond' : 'ready';
  const invitation = friend && (n.playerName
    ? n.playerName+'… '+friend.smile+' '+friend.hello
    : friend.face+' '+friend.invite);
  function answer(choice: Answer) {
    if (!n || !request) return;
    const now = Date.now();
    const outcome = decide(n, request.id, choice, now);
    if (!outcome) return;
    a.dispatch({ type: 'experience', event: { kind: 'agency', id: request.id, answer: choice }, now });
    if (n.medal) chirp(n.medal);
    say(outcome.line);
    setNextActivity(outcome.activity === 'rest' ? undefined : outcome.activity);
    if (outcome.activity === 'rest' && choice === 'accept') open(undefined);
  }
  return (
    <section className="home" data-activity={panel} data-priority={priority}>
      <div className={'scene ' + n.temperament} inert={!!panel}>
        {!!save.league?.titles && !panel && <div className="cup-shelf"><Cup /></div>}
        {!panel && <MemoryButton />}
        <div className="badge">
          <strong>{n.name}</strong>{' '}
          <span>
            <PixelArt kind="icon" id="heart" /> {n.bond}
          </span>
        </div>
        {panel==='play' && <div className="talk" aria-live="polite">
          {asking ? friend.call : message || invitation || n.name}
        </div>}
        {!panel && celebrate && <button className="agency-invite" onClick={() => open('cup')}>
          <span>★ {n.name} te espera</span><small>{run.ritual ? '¿Como la última vez?' : 'Te acerca la copa.'}</small>
        </button>}
        {!panel && !celebrate && request && <button className="agency-invite" onClick={() => { say(''); setNextActivity(undefined); open('agency'); }}>
          <span>{n.name} · quiere hablar</span><small>{request.line}</small>
        </button>}
        <Companion n={n} sprite={sprite} paused={!!panel} play={ball} />
        <button
          className="musicBox"
          aria-label="Cajita de música y cuidados"
          onClick={() => open('radio')}
        >
          <Prop id="music" />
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
        <button className="hot terminal" aria-label={priority==='arena' ? (prize ? 'Arena · Premio' : 'Arena · Continuar') : undefined} onClick={() => open('league')}>
          <PixelArt kind="icon" id="terminal" />
          {priority==='arena' ? (prize ? 'Premio' : 'Continuar') : 'Arena'}
        </button>
        <button className="hot meet" onClick={startPlaying}>
          <PixelArt kind="icon" id="meet" />
          Jugar

        </button>
        {broken.length > 0 && (
          <button className="warning" onClick={() => open('repair')}>
            ⚠ {broken.map((s) => PIECE_BY_ID[parts[s]].name).join(' · ')} · Reparar gratis
          </button>
        )}
      </div>
      {panel === 'ball' && <Court n={n} sprite={sprite} close={() => open(undefined)} />}
      {panel && panel !== 'ball' && (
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
          {panel === 'cup' && run && <CupRitual n={n} run={run} choose={kind=>{
            a.dispatch({type:'celebrate',title:run.titles,kind,now:Date.now()});
            chirp(n.medal ?? 'Oso',kind==='echo'?2:0);
          }} close={()=>{ open(undefined); smile(true); }}/>}
          {panel === 'agency' && <div className="agency-dialogue">
            <h2>{n.name}</h2>
            <blockquote>{request?.line ?? (message || n.life?.agency?.last?.line)}</blockquote>
            {request ? <>
              <button onClick={() => answer('accept')}>{request.accept}</button>
              <button onClick={() => answer('suggest')}>{request.suggest}</button>
              <button onClick={() => answer('later')}>Ahora no</button>
            </> : <button onClick={() => { if (nextActivity === 'play' || nextActivity === 'radio') open(nextActivity); else open(undefined); }}>
              {nextActivity ? 'Vamos' : 'Volver al taller'}
            </button>}
          </div>}
          {panel === 'radio' && <Radio n={n} close={() => open(undefined)} />}
          {panel === 'repair' && (
            <>
              <h2>Banco de reparación</h2>
              <Repair
                n={n}
                parts={parts}
                broken={broken}
                finish={() => {
                  a.dispatch({ type: 'mend', now: Date.now() });
                  smile(true);
                  say(n.name + ' prueba las piezas. ' + (friend?.smile ?? '(^.^)'));
                  open(undefined);
                }}
              />
              <p>{save.memories?.find((m) => m.includes(' ante '))}</p>
              <button
                onClick={() => {
                  a.dispatch({ type: 'mend', now: Date.now() });
                  smile(true);
                  say(n.name + ' prueba las piezas. ' + (friend?.smile ?? '(^.^)'));
                  open(undefined);
                }}
              >
                Reparar gratis
              </button>
            </>
          )}
          {panel === 'play' && asking && (
            <form
              className="first-words"
              onSubmit={(e) => {
                e.preventDefault();
                if (!sanitizeName(alias)) return;
                a.dispatch({ type: 'introduce', name: alias, now: Date.now() });
                if (n.medal) chirp(n.medal);
                say('');
              }}
            >
              <h2>{friend.smile}</h2>

              <label>
                «Tú… ¿cómo quieres que te llame?»
                <input
                  className="name-input"
                  value={alias}
                  maxLength={16}
                  aria-label="Cómo quieres que te llame"
                  onChange={(e) => setAlias(e.target.value)}
                />
              </label>
              <button type="submit" disabled={!sanitizeName(alias)}>Díselo a {n.name}</button>
            </form>
          )}
          {panel === 'play' && !asking && (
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
              <p className="rhythm-guide">{progress ? 'Repite el resto de memoria.' : 'Memoriza los símbolos antes de tocar.'}</p>
              <button className="ball-link" onClick={ball}>Jugar a la pelota</button>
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
                Recargar · {energyPercent(n.energy)}%
              </button>
            </>
          )}
          {panel === 'album' && (
            <>
              <h2>Recuerdos de {n.name}</h2>
              {!!save.league?.titles && (
                <p className="league-honours">
                  Liga del Barrio · Copas {save.league.titles}
                  {save.league.unbeaten > 0 && <b>★ Invicto × {save.league.unbeaten}</b>}
                </p>
              )}
              {run?.ritual && <p>★ Copa {run.ritual.title} · {rituals[run.ritual.kind]}</p>}
              <Scrapbook n={n} />
              {n.life?.memories.map((m) => (
                <p key={m.kind}>
                  <small>{new Date(m.at).toLocaleDateString('es-MX')}</small> · {captions[m.kind]}
                </p>
              ))}
              {duel && <button onClick={() => a.navigate('arena')}>Ver último duelo</button>}
              {save.memories?.map((m, i) => (
                <p key={i}>{m}</p>
              ))}
              {friend && (
                <>
                  {n.playerName && (
                    <p>
                      Tras su primer ritmo, {n.name} aprendió a llamarte {n.playerName}.
                    </p>
                  )}
                  <p>
                    Medalla {n.medal} · {friend.wake}
                  </p>
                  <button onClick={() => n.medal && chirp(n.medal)}>Escuchar su recuerdo</button>
                  <p>{friend.past}</p>
                </>
              )}
              <p>Primer encuentro · Elegiste el nombre {n.name}.</p>
            </>
          )}
          {panel === 'league' && (
            <>
              <h2>Arena</h2>
              {firstDuel(save) && <p className="first-duel">Tu primera meta: ganar un duelo junto a {n.name}. La liga tiene tres rivales; también puedes practicar aquí sin perder tu lugar.</p>}
              <button className="league-ticket" onClick={() => a.navigate('liga')}>
                Liga del Barrio
                <small>{save.league?.wins === 3 ? 'Ver copa' : (save.league?.wins ?? 0) + '/3 victorias'} ▸</small>
              </button>
              {n.life?.keepsakes?.battle && (
                <p>
                  {n.name}{' '}
                  {n.life.keepsakes.battle.won
                    ? 'recuerda su victoria ante'
                    : 'quiere otra ronda con'}{' '}
                  {n.life.keepsakes.battle.rival}.{' '}
                  {n.life.keepsakes.battle.assist &&
                    'Te señala ' + n.life.keepsakes.battle.assist + '.'}
                </p>
              )}
              <button className="practice-ticket" onClick={() => a.dispatch({type:'practice'})}>Tutorial de combate <small>Práctica sin riesgo ni recompensas</small></button>
              <Decks />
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
                <><h3>Duelo libre</h3>{LEAGUE_RIVALS.map((r) => (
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
                    <Goal save={save} rival={r.id}/>
                    <small className="rival-guard">
                      Cobertura en rondas pares · {supportName(r.pattern.id)}
                    </small>
                  </button>
                ))}</>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
