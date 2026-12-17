// IncubatorScreen — pantalla Incubadora.
// Muestra el stage del núcleo, su temperamento y afinidades, y la cuenta
// regresiva de hatching (desde hatchAt). Botón Skip (skipHatch) y, cuando está
// hatched, atajo al Taller.
//
// El reloj real (Date.now) vive aquí: un intervalo de 1s refresca la cuenta.

import { useEffect, useState } from 'react';
import { getStage } from '../../nucleo';
import { useGameActions, useGameStore } from '../GameStore';
import { hatchRemainingMs, primaryNucleo } from '../gameState';

/** Formatea ms restantes como mm:ss para la cuenta regresiva. */
function formatCountdown(ms: number): string {
  const totalSec = Math.ceil(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function IncubatorScreen() {
  const { state } = useGameStore();
  const actions = useGameActions();
  // Tick de reloj local (1s) solo para refrescar la cuenta regresiva visible.
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const save = state.save;
  const nucleo = save ? primaryNucleo(save) : undefined;
  const stage = nucleo ? getStage(nucleo, now) : null;

  // Cuando el reloj alcanza un nuevo stage, sincronizamos el stage persistido.
  // (Hook incondicional; el efecto es no-op si aún no hay núcleo o no cambió.)
  const persistedStage = nucleo?.stage;
  useEffect(() => {
    if (stage && persistedStage && stage !== persistedStage) {
      actions.advanceHatching();
    }
  }, [stage, persistedStage, actions]);

  if (!nucleo || !stage) {
    return <p className="screen-note">Sin núcleo todavía.</p>;
  }

  const remaining = hatchRemainingMs(nucleo, now);
  const hatched = stage === 'hatched';

  return (
    <section className="screen screen--left">
      <h2 className="screen-title">Incubadora</h2>

      <div className="card">
        <div className="card-row">
          <span className="label">Núcleo</span>
          <span className="value">{nucleo.name}</span>
        </div>
        <div className="card-row">
          <span className="label">Stage</span>
          <span className={`badge badge--${stage}`}>{stage}</span>
        </div>
        <div className="card-row">
          <span className="label">Temperamento</span>
          <span className="value">{nucleo.temperament}</span>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Afinidades</h3>
        {(['shoot', 'aim', 'melee', 'defense'] as const).map((key) => (
          <div className="card-row" key={key}>
            <span className="label">{key}</span>
            <StatBar value={nucleo.affinities[key]} />
          </div>
        ))}
      </div>

      <div className="card">
        {hatched ? (
          <>
            <p className="screen-note">El núcleo eclosionó. ¡Arma tu bot!</p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => actions.navigate('taller')}
            >
              Ir al Taller
            </button>
          </>
        ) : (
          <>
            <div className="card-row">
              <span className="label">Eclosiona en</span>
              <span className="value value--mono">{formatCountdown(remaining)}</span>
            </div>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => actions.skipHatch()}
            >
              Skip hatching
            </button>
          </>
        )}
      </div>

      {/*
        Panel de debug SOLO en dev: reinicia la eclosión para volver a verla.
        `import.meta.env.DEV` es false en build de producción ⇒ Vite elimina
        este bloque del bundle (tree-shaking), no aparece en prod.
      */}
      {import.meta.env.DEV && (
        <div className="card">
          <button
            type="button"
            className="btn"
            onClick={() => actions.resetHatch()}
          >
            🐛 Reiniciar eclosión (debug)
          </button>
        </div>
      )}
    </section>
  );
}

/** Barra de stat 0–100 reutilizable. */
export function StatBar({ value }: { value: number }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <span className="statbar" aria-label={`${Math.round(pct)}/100`}>
      <span className="statbar-fill" style={{ width: `${pct}%` }} />
      <span className="statbar-num">{Math.round(pct)}</span>
    </span>
  );
}
