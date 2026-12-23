import { calibrationLabel } from '../calibration';
import { Habitat } from '../Habitat';
import { phrase } from '../rhythm';
import { Album } from '../Album';
import { firstDuel, workshopLocked } from '../firstSession';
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
import { decide, proposal, type Answer } from '../agency';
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
  const [jam,setJam]=useState(0);
  const [demo,setDemo]=useState(-1);
  const [hiddenNotes,hideNotes]=useState(false);
  const [demoVersion, replay]=useState(0);
  const [message, say] = useState('');
  const [happy, smile] = useState(false);
  useEffect(() => {
    if (!happy) return;
    const timer = setTimeout(() => smile(false), 2600);
    return () => clearTimeout(timer);
  }, [happy]);
  const n = save && primaryNucleo(save);
  const learned = save?.rhythms?.length ?? 0;
  const level = Math.min(3, learned + 1);
  const pattern = phrase(n?.seed??0,level,jam);
  const demoActive=demo>=0;
  useEffect(()=>{
    if(panel!=='play'||!n?.medal||demoVersion===0) return;
    const melody=phrase(n.seed,level,jam);
    const timers=melody.map((note,i)=>setTimeout(()=>{
      setDemo(i);chirp(n.medal!,note);
    },i*420));
    timers.push(setTimeout(()=>{setDemo(-1);hideNotes(true);},melody.length*420));
    return ()=>timers.forEach(clearTimeout);
  },[demoVersion,panel,n?.medal,n?.seed,level,jam]);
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
  const duel = save.arena;
  const prize = duel?.winner === 'a' && !save.reward;
  const startPlaying = () => {
    if (n.medal) chirp(n.medal);
    open('play');
  };
  function play(i: number) {
    if (demoActive) return;
    if (n?.medal) chirp(n.medal, i);
    if (i !== pattern[progress]) {
      say(friend ? friend.miss : 'Otra vez, desde el inicio.');
      setProgress(0);
      hideNotes(false);
      smile(false);
      return;
    }
    if (progress + 1 === pattern.length) {
      replay(0);
      if(learned<3) a.dispatch({ type: 'play', level, now: Date.now() });
      else { setJam(j=>j+1); replay(0); } 
      setDemo(-1);hideNotes(false);
      say(
        learned === 3
          ? n!.name+' inventó otra frase. ¿Se la devuelves?'
          : '¡Al mismo ritmo! ' + lessons[learned],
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
  }
  return (
    <section className="home" data-activity={panel} data-priority={priority}>
      <div className={'scene habitat ' + n.temperament} inert={!!panel}>
        <Habitat />
        {!!save.league?.titles && !panel && <div className="cup-shelf"><Cup /></div>}
        {!panel && <MemoryButton />}
        <div className="badge">
          <strong>{n.name}</strong>{' '}
          <span>
            <PixelArt kind="icon" id="heart" /> {n.bond}{skill.level>0 && <small title="Una carta de medalla o especialidad por duelo"> · Señal lista</small>}
          </span>
        </div>
        {panel==='play' && <div className="talk" aria-live="polite">
          {asking ? friend.call : message || invitation || n.name}
        </div>}
        {!panel && celebrate && <button className="agency-invite" onClick={() => open('cup')}>
          <span>★ {n.name} te espera</span><small>{run.ritual ? '¿Como la última vez?' : 'Te acerca la copa.'}</small>
        </button>}
        {!panel && !celebrate && request && <button className="agency-invite" onClick={() => { say(''); open('agency'); }}>
          <span>{n.name} · quiere hablar</span><small>{request.line}</small>
        </button>}
        <Companion n={n} sprite={sprite} paused={!!panel} play={ball} />
        <button className="rest-place" aria-label="Descansar juntos" onClick={()=>{
          if((n.life?.spaceUntil??0)>Date.now())return;
          a.dispatch({type:'experience',event:{kind:'nap'},now:Date.now()});
          if(n.medal)chirp(n.medal,0);
        }}><span>Descansar</span></button>
        <button
          className="musicBox"
          aria-label="Cajita de música y cuidados"
          onClick={() => open('radio')}
        >
          <Prop id="music" /><span>Cuidados</span>
        </button>
        <button
          className="hot arm"
          disabled={workshopLocked(save)} title={workshopLocked(save) ? 'Practica o pelea primero' : undefined}
          onClick={() => (broken.length ? open('repair') : a.navigate('taller'))}
        >
          <span>{broken.length ? 'Reparar' : 'Armar'}{workshopLocked(save)&& <small>Tras un duelo</small>}</span>
        </button>
        <button className="hot album" onClick={() => open('album')}>
          <span>Recuerdos</span>
        </button>
        <button className="hot terminal" aria-label={priority==='arena' ? (prize ? 'Arena · Premio' : 'Arena · Continuar') : 'Arena'} onClick={() => open('league')}>
          <span>Arena<small>{workshopLocked(save)?'Primer duelo':priority==='arena' ? (prize ? 'Premio' : 'Continuar') : 'Combatir'}</small></span>
        </button>
        <button className="hot meet" onClick={startPlaying}>
          <span>Ritmos</span>

        </button>
        {broken.length > 0 && (
          <button className="warning" onClick={() => open('repair')}>
            ⚠ {broken.map((s) => PIECE_BY_ID[parts[s]].name).join(' · ')} · Reparar gratis
          </button>
        )}
      </div>
      {panel === 'ball' && <Court n={n} sprite={sprite} close={() => open(undefined)} />}
      {panel && panel !== 'ball' && (
        <div className="tray" data-panel={panel}>
          <button
            className="exit"
            aria-label="Volver al banco"
            onClick={() => {
              open(undefined);
              say('');
              setProgress(0);setDemo(-1);hideNotes(false);replay(0);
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
            <blockquote>{message || request?.line || n.life?.agency?.last?.line}</blockquote>
            {message ? <button onClick={() => { say(''); if (!request) open(undefined); }}>
              {request ? 'Seguir hablando' : 'Volver al taller'}
            </button> : request ? <>
              {(Object.keys(request.choices) as Answer[]).map(choice => <button key={choice} onClick={() => answer(choice)}>{request.choices[choice].label}</button>)}
              <button onClick={() => open(undefined)}>Hablar después</button>
            </> : <button onClick={() => open(undefined)}>Volver al taller</button>}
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
              <h2>{learned===3?'Dueto libre':'Imita a '+n.name}</h2>
              <div className="lesson">
                <strong>
                  Vínculo {n.bond} ·{' '}
                  {learned === 3 ? 'Ritmos dominados' : 'Ritmo ' + level + ' de 3'}
                </strong>
                <p>
                  {skill.level === 0
                    ? 'Aprendan esta señal para pedir una carta en combate.'
                    : skill.level < 3
                      ? 'Siguiente ritmo · ' + lessons[skill.level]
                      : 'Puedes pedir una carta del mazo o del descarte, incluidas reacciones.'}
                </p>
              </div>
              <button className="listen-rhythm" disabled={demoActive} onClick={()=>{setProgress(0);hideNotes(false);setDemo(0);replay(v=>v+1);}}>♪ Escuchar a {n.name}</button>
              <div className="notes" data-playing={demoActive}>
                {pattern.map((v, i) => (
                  <span key={i} data-sounding={demo===i} style={{ color: i < progress ? '#91ffad' : '#ffd576' }}>
                    {demoActive || (!hiddenNotes && progress === 0) || i < progress ? notes[v] : '·'}
                  </span>
                ))}
              </div>
              {notes.map((v, i) => (
                <button key={v} disabled={demoActive} onClick={() => play(i)}>
                  {v}
                </button>
              ))}
              <p className="rhythm-guide">{demoActive ? n.name+' está tocando…' : hiddenNotes || progress ? 'Ahora tú. Repite de memoria.' : 'Escucha su frase o lee los símbolos.'}</p>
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
              <Album photos={save.photos??[]}/>
              <details className="album-history"><summary>Historias y recuerdos escritos</summary>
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
              </details>
            </>
          )}
          {panel === 'league' && (
            <>
              <h2>Arena</h2>
              <div className="tray-scroll">
              {save.nextCalibration && <p className="calibration-note">{calibrationLabel(save.nextCalibration)} · próximo duelo</p>}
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
              <button className="practice-ticket" onClick={() => a.dispatch({type:'practice'})}>Tutorial de combate <small>3 rondas · opcional · sin riesgo</small></button>
              {!workshopLocked(save) && <Decks />}
              <p>
                {skill.level && !trainedCards.length
                  ? 'Señal lista para las cartas de su medalla.'
                  : skill.level
                    ? 'Señal preparada · ' + styles[skill.focus]
                    : 'Compartan un pase, un saludo o un ritmo: desbloquea una señal para pedir una carta por duelo.'}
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
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
