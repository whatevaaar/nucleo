// CombatScreen — pantalla de Combate JUGABLE en tiempo real (S3-3).
//
// Flujo:
//   1. Gatea: sin bot armado ⇒ manda al Taller.
//   2. El jugador elige un rival del catálogo determinista de ejemplo.
//   3. Arranca la batalla (useBattleController): su bot (lado 'a', manual) vs el
//      rival (lado 'b', IA). El loop en vivo avanza el motor y dibuja el HUD.
//   4. Inputs: toca una parte IDLE → elige la pieza objetivo del enemigo → ataca.
//      Botón de Overclock habilitado solo cuando el medidor está lleno.
//   5. Fin: al destruirse una cabeza (o rendirse), ensambla el BattleResult y lo
//      entrega al store con 'applyBattleResult' (+ recompensa) y navega a Resultado.
//
// Reutiliza el patrón exacto que el botón de ejemplo de S3-2 dejó montado:
// dispatch('applyBattleResult', { result, reward, now }) → navigate('resultado').

import { useCallback, useState } from 'react';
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

/** Etiquetas legibles por slot para los botones. */
const SLOT_LABEL: Record<Slot, string> = {
  head: 'Cabeza',
  torso: 'Torso',
  leftArm: 'Brazo izq.',
  rightArm: 'Brazo der.',
  legs: 'Piernas',
};

/** Las 5 piezas del enemigo como objetivos posibles, en orden estable. */
const TARGET_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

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

export function CombatScreen() {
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
    />
  );
}

interface ActiveBattleProps {
  playerBot: Bot;
  playerNucleo: Nucleo;
  chosen: ChosenOpponent;
  onExit: () => void;
}

function ActiveBattle({
  playerBot,
  playerNucleo,
  chosen,
  onExit,
}: ActiveBattleProps) {
  const actions = useGameActions();
  // El oponente (preset IA o fantasma) y su seed ya vienen resueltos.
  const { opponent, seed } = chosen;

  // Pieza objetivo seleccionada (para el próximo ataque). Por defecto, cabeza.
  const [target, setTarget] = useState<Slot>('head');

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

  const { canvasRef, view, useAbility, releaseOverclock, endTurn, surrender } =
    useBattleController({
      playerBot,
      playerNucleo,
      enemyBot: opponent.bot,
      enemyNucleo: opponent.nucleo,
      seed,
      onFinished,
    });

  // Si el objetivo elegido ya murió, cae al primer objetivo vivo disponible.
  const effectiveTarget: Slot | undefined = view.enemyTargets.includes(target)
    ? target
    : view.enemyTargets[0];

  const statusText = view.over
    ? resultText(view.winner)
    : view.playerTurn
      ? `Tu turno (ronda ${view.round}): tienes ${view.cycles} Cycles.`
      : 'Turno del rival…';

  return (
    <section className="screen screen--left">
      <h2 className="screen-title">Combate</h2>
      <p className="screen-note">
        {playerBot.name} vs {chosen.label}
      </p>

      <canvas
        ref={canvasRef}
        className="combat-canvas"
        width={360}
        height={480}
        aria-label="Campo de combate"
      />

      <div className="card">
        <div className="card-row">
          <span className="label">Estado</span>
          <span className="value">{statusText}</span>
        </div>
        <div className="card-row">
          <span className="label">Cycles</span>
          <span className="value value--mono">{view.cycles}</span>
        </div>
      </div>

      {!view.over && (
        <>
          {/* Selector de pieza objetivo del enemigo. */}
          <div className="card">
            <h3 className="card-title">Apuntar a</h3>
            <div className="action-grid">
              {TARGET_SLOTS.map((slot) => {
                const alive = view.enemyTargets.includes(slot);
                const selected = effectiveTarget === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    className={selected ? 'btn btn--primary' : 'btn'}
                    disabled={!alive}
                    onClick={() => setTarget(slot)}
                  >
                    {SLOT_LABEL[slot]}
                    {!alive ? ' (rota)' : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Habilidades del jugador: costo en Cycles + cooldown. */}
          <div className="card">
            <h3 className="card-title">Habilidades</h3>
            <div className="part-options">
              {view.abilities.map((ab) => (
                <button
                  key={ab.slot}
                  type="button"
                  className="part-btn"
                  disabled={!ab.usable || (ab.needsTarget && !effectiveTarget)}
                  onClick={() => {
                    if (ab.needsTarget) {
                      if (effectiveTarget) useAbility(ab.slot, effectiveTarget);
                    } else {
                      // Las habilidades de utilidad (Guardia/Reposición) no apuntan;
                      // el objetivo se ignora en el motor.
                      useAbility(ab.slot, effectiveTarget ?? ab.slot);
                    }
                  }}
                >
                  <span className="part-name">{ab.name}</span>
                  <span className="part-meta">
                    {ab.broken
                      ? 'rota'
                      : ab.cooldown > 0
                        ? `cooldown ${ab.cooldown}`
                        : `${ab.cost} Cycles`}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Overclock: efecto de control, habilitado solo con el medidor lleno. */}
          <div className="card">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!view.overclockReady}
              onClick={releaseOverclock}
            >
              Overclock {Math.round(view.overclock)}/100
            </button>
          </div>

          {/* Terminar turno: resuelve la jugada y deja actuar a la IA. */}
          <div className="card">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!view.playerTurn}
              onClick={endTurn}
            >
              Terminar turno
            </button>
          </div>

          <div className="card">
            <button type="button" className="btn" onClick={surrender}>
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
