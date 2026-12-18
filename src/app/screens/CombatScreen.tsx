// CombatScreen — pantalla de Combate JUGABLE por turnos, "Layout A" (U-2b).
//
// Flujo:
//   1. Gatea: sin bot armado ⇒ manda al Taller.
//   2. El jugador elige un rival del catálogo determinista de ejemplo.
//   3. Arranca la batalla (useBattleController): su bot (lado 'a', manual) vs el
//      rival (lado 'b', IA). La escena (canvas) muestra los bots GRANDES con HP y
//      estados DIEGÉTICOS; la UI (DOM) es la barra superior + mano de cartas.
//   4. Interacción B (feedback REAL): tocar una CARTA resuelve la acción al
//      instante (el rival pierde HP ya, los Cycles bajan ya, el bot se anima); tap
//      en una pieza enemiga = apuntar ahí; "Terminar turno" cierra y deja a la IA.
//   5. Fin: al destruirse una cabeza (o rendirse), ensambla el BattleResult y lo
//      entrega al store con 'applyBattleResult' (+ recompensa) y navega a Resultado.
//
// Layout A (COMBAT_UI §2): barra superior (ronda/turno/Cycles en pips/Overclock
// etiquetado) + escenario (canvas con bots y HP/estados diegéticos) + mano de
// cartas horizontal scrollable + acciones (Overclock / Terminar / Rendirse).

import { useCallback, useRef, useState } from 'react';
import type { BattleState, Side } from '../../combate';
import type { Bot, Nucleo, Slot } from '../../shared';
import { useGameActions, useGameStore } from '../GameStore';
import { currentBot, primaryNucleo, rewardPartFromResult } from '../gameState';
import {
  makeOpponentFromPreset,
  OPPONENT_PRESETS,
  type Opponent,
} from '../opponents';
import { ghostAsOpponent, SAMPLE_GHOSTS } from '../ghosts';
import { buildBattleResult, useBattleController } from '../useBattleController';

/** Etiquetas legibles por slot para los botones/cartas. */
const SLOT_LABEL: Record<Slot, string> = {
  head: 'Cabeza',
  torso: 'Torso',
  leftArm: 'Brazo izq.',
  rightArm: 'Brazo der.',
  legs: 'Piernas',
};

/**
 * Rival ya resuelto para pelear: su etiqueta, el Opponent (bot + núcleo IA) y la
 * seed del combate. Unifica el camino de presets de IA (S3-3) y de fantasmas
 * (S4-1): ambos terminan aquí y el resto del flujo de batalla no cambia.
 */
interface ChosenOpponent {
  label: string;
  opponent: Opponent;
  /** Seed del combate. Preset: derivada del reloj. Fantasma: la del snapshot. */
  seed: number;
}

/** Props de la pantalla. El delay del revelado se expone SOLO para tests. */
export interface CombatScreenProps {
  /**
   * Delay (ms) entre revelaciones de turnos de la IA. En producción se omite y usa
   * el valor por defecto (~750ms); los tests lo bajan a 0 para no esperar de verdad.
   */
  aiRevealDelayMs?: number;
}

export function CombatScreen({ aiRevealDelayMs }: CombatScreenProps = {}) {
  const { state } = useGameStore();
  const actions = useGameActions();
  const save = state.save;
  const bot = save ? currentBot(save) : undefined;
  const nucleo = save ? primaryNucleo(save) : undefined;

  // Rival elegido (preset IA o fantasma). null ⇒ aún en la pantalla de selección.
  const [chosen, setChosen] = useState<ChosenOpponent | null>(null);

  // --- Gate: sin bot armado, al Taller --------------------------------------
  if (!bot || !nucleo) {
    return (
      <section className="screen screen--left">
        <h2 className="screen-title">Combate</h2>
        <div className="card">
          <p className="screen-note">
            No tienes un bot armado. Ármalo en el Taller antes de pelear.
          </p>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => actions.navigate('taller')}
          >
            Ir al Taller
          </button>
        </div>
      </section>
    );
  }

  // --- Selección de rival ---------------------------------------------------
  if (!chosen) {
    return (
      <section className="screen screen--left">
        <h2 className="screen-title">Combate</h2>

        {/* Rivales de IA del catálogo (S3-3). Seed del combate desde el reloj. */}
        <div className="card">
          <h3 className="card-title">Elige rival (IA)</h3>
          <p className="screen-note">
            Cada rival es determinista: misma seed ⇒ mismo bot (rejugable).
          </p>
          <div className="part-options">
            {OPPONENT_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="part-btn"
                onClick={() =>
                  setChosen({
                    label: p.label,
                    opponent: makeOpponentFromPreset(p),
                    // Seed del combate derivada del reloj (capa app, permitido).
                    seed: Date.now() >>> 0,
                  })
                }
              >
                <span className="part-name">{p.label}</span>
                <span className="part-meta">seed {p.seed.toString(16)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Fantasmas (S4-1): snapshots con su PROPIA seed ⇒ pelea replayable. */}
        <div className="card">
          <h3 className="card-title">Fantasmas</h3>
          <p className="screen-note">
            Un fantasma es un bot congelado; pelea con su seed ⇒ idéntica al
            re-pelearla.
          </p>
          <div className="part-options">
            {SAMPLE_GHOSTS.map((ghost) => (
              <button
                key={ghost.id}
                type="button"
                className="part-btn"
                onClick={() =>
                  setChosen({
                    label: ghost.label,
                    opponent: ghostAsOpponent(ghost),
                    // Un fantasma usa SU seed: la pelea es determinista/replayable.
                    seed: ghost.seed >>> 0,
                  })
                }
              >
                <span className="part-name">{ghost.label}</span>
                <span className="part-meta">
                  fantasma · seed {ghost.seed.toString(16)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // Batalla activa: delega al componente que monta el controlador en vivo.
  return (
    <ActiveBattle
      playerBot={bot}
      playerNucleo={nucleo}
      chosen={chosen}
      onExit={() => setChosen(null)}
      aiRevealDelayMs={aiRevealDelayMs}
    />
  );
}

interface ActiveBattleProps {
  playerBot: Bot;
  playerNucleo: Nucleo;
  chosen: ChosenOpponent;
  onExit: () => void;
  /** Delay del revelado de IA (solo tests); se pasa al controlador. */
  aiRevealDelayMs?: number;
}

/** Pips de un recurso 0..max: ◉ lleno (gastado=false) / ○ gastado. */
function Pips({ filled, total }: { filled: number; total: number }) {
  const pips: string[] = [];
  for (let i = 0; i < total; i += 1) pips.push(i < filled ? '◉' : '○');
  return <span className="pips" aria-hidden>{pips.join('')}</span>;
}

function ActiveBattle({
  playerBot,
  playerNucleo,
  chosen,
  onExit,
  aiRevealDelayMs,
}: ActiveBattleProps) {
  const actions = useGameActions();
  // El oponente (preset IA o fantasma) y su seed ya vienen resueltos.
  const { opponent, seed } = chosen;

  // Al terminar la batalla: ensambla el BattleResult y entrégalo al store con la
  // acción EXISTENTE (igual que el sample de S3-2), luego navega a Resultado.
  const onFinished = useCallback(
    (battle: BattleState) => {
      const result = buildBattleResult(battle);
      const reward = rewardPartFromResult(result);
      actions.dispatch({
        type: 'applyBattleResult',
        result,
        reward,
        now: Date.now(),
      });
      actions.navigate('resultado');
    },
    [actions],
  );

  const {
    canvasRef,
    view,
    useAbility,
    releaseOverclock,
    endTurn,
    surrender,
    setTarget,
    aimAtPoint,
  } = useBattleController({
    playerBot,
    playerNucleo,
    enemyBot: opponent.bot,
    enemyNucleo: opponent.nucleo,
    seed,
    onFinished,
    aiRevealDelayMs,
  });

  const canvasRefLocal = useRef<HTMLCanvasElement | null>(null);

  // Tap en el escenario → apunta a la pieza enemiga bajo el dedo (coords de canvas).
  const onCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = canvasRefLocal.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      // Mapea del espacio CSS al espacio interno del canvas (por si está escalado).
      const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
      aimAtPoint(x, y);
    },
    [aimAtPoint],
  );

  const turnText = view.over
    ? resultText(view.winner)
    : view.phase === 'enemy'
      ? 'Turno del rival…'
      : 'Tu turno';
  // Clase del banner según la fase: resalta de quién es el turno (feedback de playtest).
  const bannerClass =
    view.phase === 'over'
      ? 'combat-banner combat-banner--over'
      : view.phase === 'enemy'
        ? 'combat-banner combat-banner--enemy'
        : 'combat-banner combat-banner--you';

  return (
    <section className="screen screen--left combat-screen">
      <h2 className="screen-title">Combate</h2>

      {/* --- Banner de turno PROMINENTE: de quién es el turno + la transición --- */}
      <div className={bannerClass} role="status" aria-live="polite">
        {turnText}
      </div>

      {/* --- Barra superior: ronda + turno + Cycles (pips) + Overclock --- */}
      <div className="combat-topbar">
        <div className="combat-topbar-row">
          <span className="combat-round">Ronda {view.round}</span>
          <span
            className={
              view.playerTurn ? 'combat-turn combat-turn--you' : 'combat-turn'
            }
          >
            ● {view.phase === 'enemy' ? 'Turno del rival' : 'Tu turno'}
          </span>
        </div>
        <div className="combat-topbar-row">
          <span className="combat-cycles">
            Te quedan <Pips filled={view.cycles} total={view.cyclesMax} />{' '}
            {view.cycles} Cycles
          </span>
          <span
            className={
              view.overclockReady
                ? 'combat-oc combat-oc--ready'
                : 'combat-oc'
            }
            title="Overclock: aturde + escudo"
          >
            Overclock {Math.round(view.overclock)} · aturde + escudo
          </span>
        </div>
      </div>

      {/* --- Log de combate: últimos eventos traducidos (legible en turno rival) --- */}
      {view.log.length > 0 && (
        <ul className="combat-log" aria-label="Registro de combate">
          {view.log.map((line) => (
            <li
              key={line.key}
              className={
                line.mine ? 'combat-log-line combat-log-line--mine' : 'combat-log-line'
              }
            >
              {line.text}
            </li>
          ))}
        </ul>
      )}

      {/* --- Escenario: bots grandes + HP/estados diegéticos (canvas) --- */}
      <canvas
        ref={(el) => {
          canvasRef.current = el;
          canvasRefLocal.current = el;
        }}
        className="combat-canvas"
        width={360}
        height={420}
        aria-label="Campo de combate"
        onClick={onCanvasClick}
      />

      {!view.over && (
        <>
          {/* Fila de objetivo: la pieza apuntada + cambiar. */}
          <div className="combat-target-row">
            <span className="combat-target-label">
              OBJETIVO: {SLOT_LABEL[view.target]} rival
            </span>
            <div className="combat-target-chips">
              {view.enemyPieces.map((p) => (
                <button
                  key={p.slot}
                  type="button"
                  className={
                    view.target === p.slot
                      ? 'combat-chip combat-chip--active'
                      : 'combat-chip'
                  }
                  disabled={p.broken}
                  aria-label={`Apuntar a ${SLOT_LABEL[p.slot]} (${
                    p.broken ? 'rota' : `${p.hp}/${p.maxHp}`
                  })`}
                  aria-pressed={view.target === p.slot}
                  onClick={() => setTarget(p.slot)}
                >
                  {SLOT_LABEL[p.slot]}
                  <span className="combat-chip-hp">
                    {p.broken ? 'rota' : `${p.hp}/${p.maxHp}`}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Guía corta del loop (reduce el "picar aleatorio" del playtest). */}
          <p className="combat-guide">
            Gasta Cycles en habilidades y luego <strong>Termina el turno</strong>.
          </p>

          {/* --- Mano de cartas (DOM), scrollable horizontal --- */}
          <div className="combat-hand" aria-label="Tu mano">
            {view.abilities.map((ab) => {
              // Texto de estado de la carta: usable ⇒ "listo"; si no, la RAZÓN.
              const stateText = ab.usable ? 'listo' : ab.disabledReason;
              const stateClass = ab.broken
                ? 'combat-card-state combat-card-state--broken'
                : ab.cooldown > 0
                  ? 'combat-card-state combat-card-state--cd'
                  : ab.usable
                    ? 'combat-card-state combat-card-state--ready'
                    : 'combat-card-state combat-card-state--off';
              return (
                <button
                  key={ab.slot}
                  type="button"
                  className={
                    ab.usable ? 'combat-card' : 'combat-card combat-card--off'
                  }
                  disabled={!ab.usable}
                  // El aria-label lleva la RAZÓN para que ningún disabled sea mudo.
                  aria-label={`${ab.name}, ${ab.cost} Cycles, ${stateText}`}
                  title={ab.usable ? ab.effect : `No disponible: ${ab.disabledReason}`}
                  onClick={() => useAbility(ab.slot)}
                >
                  <span className="combat-card-name">{ab.name}</span>
                  <span className="combat-card-cost">
                    <Pips filled={ab.cost} total={ab.cost} /> {ab.cost}cy
                  </span>
                  <span className="combat-card-effect">{ab.effect}</span>
                  <span className={stateClass}>[{stateText}]</span>
                </button>
              );
            })}
          </div>

          {/* --- Habilidad especial: Overclock (aparte de las cartas) --- */}
          <div className="combat-actions">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!view.overclockReady}
              onClick={releaseOverclock}
              title={
                view.overclockReady
                  ? 'Overclock: aturde + escudo'
                  : 'Overclock: aún no está llena'
              }
            >
              ⚡ OVERCLOCK: aturde + escudo
            </button>
          </div>

          {/* --- CIERRE del turno: sección aparte, distinta de las cartas --- */}
          <div className="combat-end">
            <button
              type="button"
              className="btn combat-end-btn"
              disabled={!view.playerTurn}
              onClick={endTurn}
            >
              {view.phase === 'enemy'
                ? 'Turno del rival…'
                : 'Terminar turno ▶'}
            </button>
            <button type="button" className="btn combat-surrender" onClick={surrender}>
              Rendirse
            </button>
          </div>
        </>
      )}

      {view.over && (
        <div className="card">
          <button type="button" className="btn" onClick={onExit}>
            Salir
          </button>
        </div>
      )}
    </section>
  );
}

/** Texto del desenlace desde el punto de vista del jugador (lado 'a'). */
function resultText(winner: Side | null): string {
  if (winner === 'a') return '¡Victoria! Llevándote al Resultado…';
  if (winner === 'b') return 'Derrota. Llevándote al Resultado…';
  return 'Empate. Llevándote al Resultado…';
}
