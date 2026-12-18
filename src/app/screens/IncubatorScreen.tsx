// IncubatorScreen — pantalla Incubadora.
// Muestra el stage del núcleo, su temperamento y afinidades, y la cuenta
// regresiva de hatching (desde hatchAt). Botón Skip (skipHatch) y, cuando está
// hatched, atajo al Taller.
//
// El reloj real (Date.now) vive aquí: un intervalo de 1s refresca la cuenta.

import { useEffect, useMemo, useRef, useState } from 'react';
import { getStage, HATCH_DURATION_MS, needsNaming, suggestName } from '../../nucleo';
import {
  drawNucleoEgg,
  hatchVisual,
  PALETTE_COLORS,
  resolvePalette,
} from '../../render';
import { useGameActions, useGameStore } from '../GameStore';
import { Riko } from '../Riko';
import { DEFAULT_LOADOUT, hatchRemainingMs, primaryNucleo } from '../gameState';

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
  // Borrador del nombre en el primer contacto (null = aún usa la sugerencia).
  const [nameDraft, setNameDraft] = useState<string | null>(null);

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

  // --- Eclosión VISUAL en <canvas> (huevo → grietas → núcleo) ----------------
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Paleta del núcleo, derivada determinísticamente de su seed (coherente y
  // estable entre renders). Da color al core revelado.
  const palette = useMemo(() => {
    const names = Object.keys(PALETTE_COLORS);
    const seed = nucleo?.seed ?? 0;
    const name = names[(seed >>> 0) % names.length] ?? '';
    return resolvePalette(name);
  }, [nucleo?.seed]);

  // Loop de animación (capa UI): vibración del huevo + pulso del core. Usa el
  // reloj real (Date.now/rAF) solo para la fase de animación `anim` 0..1.
  const animBounds = useRef({ x: 0, y: 0, width: 0, height: 0 });
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !nucleo || !stage) return;
    animBounds.current = { x: 0, y: 0, width: canvas.width, height: canvas.height };
    let raf = 0;
    const draw = () => {
      // La fase visual se recalcula cada frame con el reloj real (progreso vivo).
      const t = Date.now();
      const rem = hatchRemainingMs(nucleo, t);
      const liveStage = getStage(nucleo, t);
      const visual = hatchVisual(liveStage, rem, HATCH_DURATION_MS);
      const anim = (t % 1000) / 1000; // 0..1, periodo 1s.
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawNucleoEgg(ctx, visual.phase, {
        bounds: animBounds.current,
        palette,
        progress: visual.progress,
        anim,
      });
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [nucleo, stage, palette]);

  if (!nucleo || !stage) {
    return <p className="screen-note">Sin núcleo todavía.</p>;
  }

  const remaining = hatchRemainingMs(nucleo, now);
  const hatched = stage === 'hatched';
  const unnamed = needsNaming(nucleo.name, nucleo.id);

  return (
    <section className="screen screen--left">
      <h2 className="screen-title">Incubadora</h2>

      {/* Eclosión visual: la cápsula de incubación progresa con el stage + cuenta. */}
      <div className="preview-stage">
        {hatched ? (
          <Riko
            name={unnamed ? 'Robot recién nacido' : nucleo.name}
            parts={save?.loadout ?? DEFAULT_LOADOUT}
            damage={save?.damage}
            seed={nucleo.seed}
          />
        ) : (
          <canvas
            ref={canvasRef}
            className="egg-canvas"
            width={240}
            height={300}
            aria-label={`Cápsula de incubación del núcleo (${stage})`}
          />
        )}
        <p className="preview-caption">
          {stage === 'egg'
            ? 'Cápsula incubando…'
            : stage === 'hatching'
              ? '¡La cápsula se abre!'
              : 'Núcleo revelado'}
        </p>
      </div>

      {/* Primer contacto: nombrar (§3.2). NO revelamos la ficha de personalidad;
          los rasgos se descubren por conducta (el diagnóstico va en modo dev). */}
      {hatched ? (
        unnamed ? (
          <div className="card naming-card">
            <h3 className="card-title">Te está mirando…</h3>
            <p className="screen-note naming-note">
              ¿Cómo lo llamarás?
            </p>
            <input
              className="name-input"
              type="text"
              maxLength={16}
              value={nameDraft ?? suggestName(nucleo.seed)}
              onChange={(e) => setNameDraft(e.target.value)}
              aria-label="Nombre del núcleo"
            />
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => actions.rename(nameDraft?.trim() || suggestName(nucleo.seed))}
            >
              Es {(nameDraft ?? suggestName(nucleo.seed)).trim() || suggestName(nucleo.seed)}
            </button>
          </div>
        ) : (
          <div className="card">
            <p className="screen-note greeting-note">
              <strong>{nucleo.name}</strong> gira su visor hacia ti y emite su sonido.
            </p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => actions.navigate('crianza')}
            >
              Ir al Taller con {nucleo.name}
            </button>
          </div>
        )
      ) : (
        <div className="card">
          <div className="card-row">
            <span className="label">Eclosiona en</span>
            <span className="value value--mono">{formatCountdown(remaining)}</span>
          </div>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => actions.skipHatch()}
          >
            Acelerar eclosión
          </button>
        </div>
      )}

      {/* Diagnóstico de personalidad: SOLO en dev (el plan pide no revelar la
          ficha al jugador; los rasgos se infieren por conducta). */}
      {import.meta.env.DEV && (
        <div className="card">
          <h3 className="card-title">🐛 Diagnóstico (dev)</h3>
          <div className="card-row">
            <span className="label">Temperamento</span>
            <span className="value">{nucleo.temperament}</span>
          </div>
          {(['shoot', 'aim', 'melee', 'defense'] as const).map((key) => (
            <div className="card-row" key={key}>
              <span className="label">{key}</span>
              <StatBar value={nucleo.affinities[key]} />
            </div>
          ))}
        </div>
      )}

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
