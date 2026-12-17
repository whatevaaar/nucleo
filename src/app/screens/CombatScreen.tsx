// CombatScreen — placeholder navegable de Combate (S3-3).
// NO implementa el loop de combate: eso es tarea S3-3. Reutiliza CombatCanvas
// como base de montaje. El botón "pelear" produce un BattleResult de EJEMPLO
// (determinista) para poder recorrer el flujo hasta la pantalla Resultado antes
// de que exista el motor en vivo.
//
// Hook para S3-3: cuando el motor real exista, bastará con despachar
// 'applyBattleResult' con el BattleResult real + la recompensa, igual que aquí.

import type { BattleResult } from '../../combate';
import { CombatCanvas } from '../CombatCanvas';
import { useGameActions, useGameStore } from '../GameStore';
import { currentBot, rewardPartFromResult } from '../gameState';

/**
 * Construye un BattleResult de ejemplo determinista (el jugador 'a' gana) para
 * probar el flujo hacia Resultado sin el motor de combate real.
 */
function sampleResult(seed: number): BattleResult {
  const zeroHp = { head: 0, leftArm: 12, rightArm: 0, legs: 20 };
  const fullHp = { head: 50, leftArm: 30, rightArm: 28, legs: 40 };
  return {
    winner: 'a',
    loser: 'b',
    timedOut: false,
    ticks: 540,
    seed,
    finalHp: { a: fullHp, b: zeroHp },
    log: [],
  };
}

export function CombatScreen() {
  const { state } = useGameStore();
  const actions = useGameActions();
  const save = state.save;
  const bot = save ? currentBot(save) : undefined;

  function fightSample() {
    // Seed de ejemplo derivada del reloj (capa app, permitido para un sample).
    const seed = Date.now() >>> 0;
    const result = sampleResult(seed);
    const reward = rewardPartFromResult(result);
    actions.dispatch({
      type: 'applyBattleResult',
      result,
      reward,
      now: Date.now(),
    });
    actions.navigate('resultado');
  }

  return (
    <section className="screen">
      <h2 className="screen-title">Combate</h2>
      <p className="screen-note">Placeholder — el motor en vivo llega en S3-3.</p>
      <CombatCanvas />
      <div className="card">
        <button
          type="button"
          className="btn btn--primary"
          disabled={!bot}
          onClick={fightSample}
        >
          Pelear (S3-3)
        </button>
        {!bot && (
          <p className="screen-note">Arma un bot en el Taller antes de pelear.</p>
        )}
      </div>
    </section>
  );
}
