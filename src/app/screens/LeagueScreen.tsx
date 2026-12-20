import { Cup } from './Cup';
import { Goal } from '../Plans';
import { opening, opponent, venues, type League } from '../../duelo/league';
import { supportName } from '../../duelo/guard';
import { Decks } from '../Decks';
import { useGameActions, useGameStore } from '../GameStore';
import { DEFAULT_LOADOUT } from '../gameState';
import { Riko } from '../Riko';
import './league.css';
import { leagueStory } from '../leagueStory';

function rematchTip(run: League) {
  if (run.wins === 0) return 'El misil busca tu brazo más débil. El Martillo hidráulico tiene 42 de vida y la Hoja solo 30.';
  if (run.wins === 1) return 'Prueba Zancos de salto contra Sujetar o reserva energía para Esquivar el segundo golpe.';
  return run.adaptation === 'arms'
    ? 'Usa Ventilar antes de pasar o cambia a Fortaleza para jugar con menos calor.'
    : 'Daña el brazo izquierdo con Pulso básico. En rondas pares usa un arma para abrir la guardia.';
}

export function LeagueScreen() {
  const { state: { save } } = useGameStore();
  const { dispatch, navigate } = useGameActions();
  const n = save?.nucleos[0];
  if (!save || !n) return null;
  const run = save.league ?? opening;
  const rival = opponent(run);
  const final = run.wins === 3;
  const prize = save.arena?.winner === 'a' && !save.reward;
  const broken = !!save.damage?.length;
  const story = leagueStory(run, n.name);
  const { head, torso, leftArm, rightArm, legs } = rival.models;
  const parts = { head: head.id, torso: torso.id, leftArm: leftArm.id, rightArm: rightArm.id, legs: legs.id };
  const last = run.setback === 'quit' ? 'Retirada' : 'Derrota';
  const record = run.losses ? 'Temporada completa' : '★ Invicto';
  function start() {
    if (prize) return navigate('arena');
    if (broken) dispatch({ type: 'mend', now: Date.now() });
    dispatch({ type: 'leagueStart', now: Date.now() });
  }
  const action = final ? 'Nueva temporada' : run.setback ? 'Revancha' : 'Pelear';
  return (
    <section className="league-board">
      <header><h1>Liga del Barrio</h1><b>★ {run.titles}</b></header>
      <ol>
        {venues.map((place, i) => (
          <li key={place} data-cleared={i < run.wins} aria-current={i === run.wins ? 'step' : undefined}>
            <b>{i < run.wins ? '✓' : '0' + (i + 1)}</b>{place}
          </li>
        ))}
      </ol>
      <div className="league-roof" data-venue={rival.id}>
        <Riko name={n.name} parts={save.loadout ?? DEFAULT_LOADOUT} seed={n.seed} happy={final} />
        {final ? <Cup /> : <strong>VS</strong>}
        <Riko name={rival.name} parts={parts} seed={0} enemy rivalId={rival.id} happy={final} />
      </div>
      <div className="league-copy">
        <h2>{final ? (run.losses ? '¡Campeones!' : '¡Campeones invictos!') : story.speaker + ' · ' + rival.name}</h2>
        {final ? <p>{story.line}</p> : <div className="rival-dialogue">
          <div className="rival-voice"><span>{story.speaker}</span><small>{story.stakes}</small></div>
          <blockquote>«{story.line}»</blockquote>
        </div>}
        {!final && story.clue && <div className="rival-clue">
          <strong>{story.clue.title}</strong><p>{story.clue.detail}</p>
        </div>}
        {run.setback && <p className="league-note">
          {run.setback === 'draw' ? 'Empate. Repite el duelo sin penalización.' : last + '. Conservas tu lugar en la liga.'}
        </p>}
        {final ? (
          <p className="league-note">Cambios de armado · {run.changes}<br />Copas sin derrotas · {run.unbeaten}</p>
        ) : (
          <p className="league-note">{run.setback === 'loss' ? rematchTip(run) : rival.teaches} Guardia en rondas pares · {supportName(rival.pattern.id)}</p>
        )}
        {!final && <Goal save={save} rival={rival.id}/>}
        <div className="league-record">
          <span>{run.wins}/3 victorias · {run.losses} {run.losses === 1 ? 'derrota' : 'derrotas'}</span>
          <span>{final ? record : 'En curso'}</span>
        </div>
        <button className="league-fight" onClick={start}>
          {prize ? 'Elegir recompensa pendiente' : (broken ? 'Reparar gratis · ' : '') + action + ' ▸'}
        </button>
        <div className="league-tools">
          <button onClick={() => {
            if (broken) dispatch({ type: 'mend', now: Date.now() });
            navigate('taller');
          }}>{broken ? 'Reparar y armar' : 'Armar'}</button>
          <Decks />
        </div>
        <button className="league-home" onClick={() => navigate('crianza')}>Volver al banco</button>
        {!final && !run.losses && <small>Gana los tres duelos sin perder ni abandonar para conseguir la insignia de invicto.</small>}
      </div>
    </section>
  );
}
