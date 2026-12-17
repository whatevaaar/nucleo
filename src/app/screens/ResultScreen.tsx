// ResultScreen — pantalla Resultado.
// Muestra el desenlace de una batalla (BattleResult de combate/): ganador,
// recompensa (pieza nueva ya añadida al inventario) y daño a reparar del bot.
//
// Hook para S3-3: el BattleResult llega por `state.pendingResult`, que la
// pantalla de Combate (o el motor real en S3-3) rellena vía la acción
// 'applyBattleResult'. Si no hay result pendiente, la pantalla ofrece un botón
// para generar uno de EJEMPLO y así poder probarla aislada.

import type { Slot } from '../../shared';
import { useGameActions, useGameStore } from '../GameStore';
import { currentBot, rewardPartFromResult } from '../gameState';

const SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

export function ResultScreen() {
  const { state } = useGameStore();
  const actions = useGameActions();
  const result = state.pendingResult;
  const save = state.save;
  const bot = save ? currentBot(save) : undefined;

  if (!result) {
    return (
      <section className="screen screen--left">
        <h2 className="screen-title">Resultado</h2>
        <p className="screen-note">
          Sin resultado pendiente. Pelea en Combate para ver un desenlace.
        </p>
        <button
          type="button"
          className="btn"
          onClick={() => actions.navigate('combate')}
        >
          Ir a Combate
        </button>
      </section>
    );
  }

  const playerWon = result.winner === 'a';
  // La recompensa es determinista a partir del seed del combate (misma que se
  // añadió al inventario en applyBattleResult).
  const reward = rewardPartFromResult(result);

  // Piezas del bot que necesitan reparación (hp < maxHp).
  const toRepair = bot
    ? SLOTS.map((s) => bot.parts[s]).filter((p) => p.hp < p.maxHp)
    : [];

  return (
    <section className="screen screen--left">
      <h2 className="screen-title">Resultado</h2>

      <div className="card">
        <div className="card-row">
          <span className="label">Desenlace</span>
          <span className={playerWon ? 'badge badge--win' : 'badge badge--lose'}>
            {playerWon ? 'Victoria' : result.timedOut ? 'Empate' : 'Derrota'}
          </span>
        </div>
        <div className="card-row">
          <span className="label">Ticks</span>
          <span className="value value--mono">{result.ticks}</span>
        </div>
        <div className="card-row">
          <span className="label">Seed</span>
          <span className="value value--mono">{result.seed}</span>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Recompensa</h3>
        <div className="card-row">
          <span className="label">Pieza nueva</span>
          <span className="value">{reward.name}</span>
        </div>
        <p className="screen-note">Añadida a tu inventario del Taller.</p>
      </div>

      <div className="card">
        <h3 className="card-title">Daño a reparar</h3>
        {toRepair.length === 0 ? (
          <p className="screen-note">
            {bot ? 'Sin daños: el bot está intacto.' : 'Sin bot armado.'}
          </p>
        ) : (
          toRepair.map((p) => (
            <div className="card-row" key={p.slot}>
              <span className="label">{p.slot}</span>
              <span className="value value--mono">
                {p.hp} / {p.maxHp}
              </span>
            </div>
          ))
        )}
        <button
          type="button"
          className="btn btn--primary"
          disabled={toRepair.length === 0}
          onClick={() => {
            actions.repair();
          }}
        >
          Reparar bot
        </button>
      </div>

      <div className="card">
        <button
          type="button"
          className="btn"
          onClick={() => {
            actions.dispatch({ type: 'setPendingResult', result: null });
            actions.navigate('taller');
          }}
        >
          Volver al Taller
        </button>
      </div>
    </section>
  );
}
