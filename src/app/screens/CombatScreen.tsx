// CombatScreen — pantalla de Combate JUGABLE en tiempo real (S3-3).
//
// Flujo:
//   1. Gatea: sin bot armado ⇒ manda al Taller.
//   2. El jugador elige un rival del catálogo determinista de ejemplo.
//   3. Arranca la batalla (useBattleController): su bot (lado 'a', manual) vs el
//      rival (lado 'b', IA). El loop en vivo avanza el motor y dibuja el HUD.
//   4. Inputs: toca una parte IDLE → elige la pieza objetivo del enemigo → ataca.
//      Botón de Medaforce habilitado solo cuando el medidor está lleno.
//   5. Fin: al destruirse una cabeza (o rendirse), ensambla el BattleResult y lo
//      entrega al store con 'applyBattleResult' (+ recompensa) y navega a Resultado.
//
// Reutiliza el patrón exacto que el botón de ejemplo de S3-2 dejó montado:
// dispatch('applyBattleResult', { result, reward, now }) → navigate('resultado').

import { useCallback, useMemo, useState } from 'react';
import type { BattleState, Side } from '../../combate';
import type { Bot, Nucleo, Slot } from '../../shared';
import { useGameActions, useGameStore } from '../GameStore';
import { currentBot, primaryNucleo, rewardPartFromResult } from '../gameState';
import {
  makeOpponentFromPreset,
  OPPONENT_PRESETS,
  type OpponentPreset,
} from '../opponents';
import { buildBattleResult, useBattleController } from '../useBattleController';

/** Etiquetas legibles por slot para los botones. */
const SLOT_LABEL: Record<Slot, string> = {
  head: 'Cabeza',
  leftArm: 'Brazo izq.',
  rightArm: 'Brazo der.',
  legs: 'Piernas',
};

const PHASE_LABEL: Record<string, string> = {
  idle: 'lista',
  charge: 'cargando',
  cooldown: 'enfriando',
};

export function CombatScreen() {
  const { state } = useGameStore();
  const actions = useGameActions();
  const save = state.save;
  const bot = save ? currentBot(save) : undefined;
  const nucleo = save ? primaryNucleo(save) : undefined;

  // Rival + seed de combate elegidos. null ⇒ aún en la pantalla de selección.
  const [preset, setPreset] = useState<OpponentPreset | null>(null);
  const [battleSeed, setBattleSeed] = useState<number>(0);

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
  if (!preset) {
    return (
      <section className="screen screen--left">
        <h2 className="screen-title">Combate</h2>
        <div className="card">
          <h3 className="card-title">Elige rival</h3>
          <p className="screen-note">
            Cada rival es determinista: misma seed ⇒ mismo bot (rejugable).
          </p>
          <div className="part-options">
            {OPPONENT_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className="part-btn"
                onClick={() => {
                  // Seed del combate derivada del reloj (capa app, permitido).
                  setBattleSeed(Date.now() >>> 0);
                  setPreset(p);
                }}
              >
                <span className="part-name">{p.label}</span>
                <span className="part-meta">seed {p.seed.toString(16)}</span>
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
      preset={preset}
      seed={battleSeed}
      onExit={() => setPreset(null)}
    />
  );
}

interface ActiveBattleProps {
  playerBot: Bot;
  playerNucleo: Nucleo;
  preset: OpponentPreset;
  seed: number;
  onExit: () => void;
}

function ActiveBattle({
  playerBot,
  playerNucleo,
  preset,
  seed,
  onExit,
}: ActiveBattleProps) {
  const actions = useGameActions();
  // El oponente se genera una sola vez por preset (determinista).
  const opponent = useMemo(() => makeOpponentFromPreset(preset), [preset]);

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

  const { canvasRef, view, attack, releaseMedaforce, surrender } =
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
    : view.canAct
      ? 'Tu turno: elige una parte y apunta.'
      : 'Cargando… espera a que una parte quede lista.';

  return (
    <section className="screen screen--left">
      <h2 className="screen-title">Combate</h2>
      <p className="screen-note">
        {playerBot.name} vs {preset.label}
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
      </div>

      {!view.over && (
        <>
          {/* Selector de pieza objetivo del enemigo. */}
          <div className="card">
            <h3 className="card-title">Apuntar a</h3>
            <div className="action-grid">
              {(['head', 'leftArm', 'rightArm', 'legs'] as Slot[]).map((slot) => {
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

          {/* Partes accionables del jugador con su estado de medidor. */}
          <div className="card">
            <h3 className="card-title">Tus partes</h3>
            <div className="part-options">
              {view.parts.map((p) => (
                <button
                  key={p.slot}
                  type="button"
                  className="part-btn"
                  disabled={!p.ready || !effectiveTarget}
                  onClick={() =>
                    effectiveTarget && attack(p.slot, effectiveTarget)
                  }
                >
                  <span className="part-name">{SLOT_LABEL[p.slot]}</span>
                  <span className="part-meta">
                    {p.broken ? 'rota' : (PHASE_LABEL[p.phase] ?? p.phase)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Medaforce: habilitada solo con el medidor lleno. */}
          <div className="card">
            <button
              type="button"
              className="btn btn--primary"
              disabled={!view.medaforceReady}
              onClick={releaseMedaforce}
            >
              Medaforce {Math.round(view.medaforce)}/100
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
