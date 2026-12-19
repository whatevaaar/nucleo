import { Goal } from '../Plans';
import { opening, opponent, venues, type League } from '../../duelo/league';
import { supportName } from '../../duelo/guard';
import { Decks } from '../Decks';
import { useGameActions, useGameStore } from '../GameStore';
import { DEFAULT_LOADOUT } from '../gameState';
import { Riko } from '../Riko';
import './league.css';

function message(run: League, name: string) {
  switch (run.wins) {
    case 0: return '«¿Ves esa antena en la azotea? Ahí se pelea la final. Guárdanos un lugar».';
    case 1: return '«Lía me pidió las grabaciones de tu pelea. A ver qué hace ' + name + ' contra dos martillos».';
    case 2: return run.adaptation === 'arms'
      ? '«Me dejaste sin brazo en el tianguis. Ahora Remache también dispara con la cabeza».'
      : '«En el tianguis me rompiste el visor. A ver si puedes con el nuevo. Le soldé una Fortaleza debajo».';
    case 3: return 'Lía pone la copa en el suelo. Remache empuja un asa hacia ' + name + ' y los dos la levantan.';
  }
}

function rematchTip(run: League) {
  if (run.wins === 0) return 'El misil busca tu brazo más débil. El Martillo hidráulico tiene 42 de vida y la Hoja solo 30.';
  if (run.wins === 1) return 'Prueba Zancos de salto contra Sujetar o reserva energía para Esquivar el segundo golpe.';
  return run.adaptation === 'arms'
    ? 'Usa Ventilar antes de pasar o cambia a Fortaleza para jugar con menos calor.'
    : 'Daña el brazo izquierdo con Pulso básico. En rondas pares usa un arma para abrir la guardia.';
}

function Cup() {
  return (
    <svg viewBox="0 0 24 22" className="league-cup" shapeRendering="crispEdges" role="img" aria-label="Copa del barrio">
      <path fill="#7e322c" d="M1 3h22v6h-2v2h-5v3h-2v3h4v4H6v-4h4v-3H8v-3H3V9H1z"/>
      <path fill="#ffb642" d="M1 2h22v6h-2v2h-5v2h-2v2h-1v3h4v2H7v-2h4v-3H9v-2H7v-2H3V8H1z"/>
      <path fill="#392439" d="M3 4h3v4H3zm15 0h3v4h-3z"/>
      <path fill="#fff2a4" d="M5 1h14v2H5zm3 3h2v5H8zm1 13h5v1H9z"/>
      <path fill="#c25536" d="M13 4h2v2h2v2h-2v2h-2V8h-2V6h2z"/>
    </svg>
  );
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
  const pilot = run.wins === 1 ? 'Bruno' : 'Lía';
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
          <li key={place} aria-current={i === run.wins ? 'step' : undefined}>
            <b>{i < run.wins ? '✓' : '0' + (i + 1)}</b>{place}
          </li>
        ))}
      </ol>
      <div className="league-roof">
        <Riko name={n.name} parts={save.loadout ?? DEFAULT_LOADOUT} seed={n.seed} happy={final} />
        {final ? <Cup /> : <strong>VS</strong>}
        <Riko name={rival.name} parts={parts} seed={0} enemy rivalId={rival.id} happy={final} />
      </div>
      <div className="league-copy">
        <h2>{final ? (run.losses ? '¡Campeones!' : '¡Campeones invictos!') : pilot + ' · ' + rival.name}</h2>
        <p>{run.setback === 'loss' ? rematchTip(run) : message(run, n.name)}</p>
        {run.setback && <p className="league-note">
          {run.setback === 'draw' ? 'Empate. Repite el duelo sin penalización.' : last + '. Conservas tu lugar en la liga.'}
        </p>}
        {final ? (
          <p className="league-note">Cambios de armado · {run.changes}<br />Copas sin derrotas · {run.unbeaten}</p>
        ) : (
          <p className="league-note">{rival.teaches} Guardia en rondas pares · {supportName(rival.pattern.id)}</p>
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
