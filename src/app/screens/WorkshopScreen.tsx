// WorkshopScreen — pantalla Taller.
// Lista las piezas del inventario por slot, deja elegir una por slot, previsualiza
// el bot resultante con drawBot en un <canvas>, y ensambla con buildBot → store
// (capturando BuildBotError y mostrándolo).

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Bot, Part, Slot } from '../../shared';
import { buildBot, BuildBotError, partsForSlot } from '../../taller';
import { drawBot } from '../../render';
import { useGameActions, useGameStore } from '../GameStore';
import { currentBot, primaryNucleo } from '../gameState';

/** Slots en orden estable para la UI (5 selecciones). */
const SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];
const SLOT_LABEL: Record<Slot, string> = {
  head: 'Cabeza',
  torso: 'Torso',
  leftArm: 'Brazo izq.',
  rightArm: 'Brazo der.',
  legs: 'Piernas',
};

export function WorkshopScreen() {
  const { state } = useGameStore();
  const actions = useGameActions();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const save = state.save;
  const nucleo = save ? primaryNucleo(save) : undefined;
  const inventory = save?.inventory ?? [];
  const existingBot = save ? currentBot(save) : undefined;

  // Selección por slot: arranca del bot existente, o de la primera pieza de cada slot.
  const [selected, setSelected] = useState<Partial<Record<Slot, string>>>({});
  const [error, setError] = useState<string | null>(null);

  // Inicializa la selección cuando hay inventario (una vez / al cambiar de bot).
  useEffect(() => {
    setSelected((prev) => {
      if (Object.keys(prev).length > 0) return prev;
      const init: Partial<Record<Slot, string>> = {};
      for (const slot of SLOTS) {
        const fromBot = existingBot?.parts[slot]?.id;
        const first = partsForSlot(inventory, slot)[0]?.id;
        const pick = fromBot ?? first;
        if (pick) init[slot] = pick;
      }
      return init;
    });
  }, [inventory, existingBot]);

  // Mapa slot → Part elegida (si la selección está completa y válida).
  const selectedParts = useMemo<Partial<Record<Slot, Part>>>(() => {
    const map: Partial<Record<Slot, Part>> = {};
    for (const slot of SLOTS) {
      const id = selected[slot];
      const part = inventory.find((p) => p.id === id && p.slot === slot);
      if (part) map[slot] = part;
    }
    return map;
  }, [selected, inventory]);

  // Bot de previsualización: intentamos armarlo; si no valida, no hay preview.
  const previewBot = useMemo<Bot | null>(() => {
    if (!nucleo) return null;
    try {
      return buildBot(nucleo, selectedParts, undefined, { id: 'preview' });
    } catch {
      return null;
    }
  }, [nucleo, selectedParts]);

  // Dibuja la previsualización en el canvas cuando cambia el bot.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (previewBot) {
      // Pequeño margen para que la silueta respire dentro del lienzo grande.
      const pad = canvas.width * 0.08;
      drawBot(ctx, previewBot, {
        bounds: {
          x: pad,
          y: pad,
          width: canvas.width - pad * 2,
          height: canvas.height - pad * 2,
        },
      });
    }
  }, [previewBot]);

  if (!nucleo) {
    return <p className="screen-note">Sin núcleo todavía.</p>;
  }
  if (nucleo.stage !== 'hatched') {
    return (
      <section className="screen screen--left">
        <h2 className="screen-title">Taller</h2>
        <p className="screen-note">
          El núcleo aún no eclosiona. Vuelve a la Incubadora.
        </p>
        <button
          type="button"
          className="btn"
          onClick={() => actions.navigate('incubadora')}
        >
          Ir a la Incubadora
        </button>
      </section>
    );
  }

  function assemble() {
    setError(null);
    try {
      const parts = {} as Record<Slot, Part>;
      for (const slot of SLOTS) {
        const part = selectedParts[slot];
        if (!part) throw new BuildBotError(`falta elegir la pieza de "${slot}"`);
        parts[slot] = part;
      }
      actions.dispatch({ type: 'buildBot', parts, now: Date.now() });
    } catch (e) {
      setError(e instanceof BuildBotError ? e.message : String(e));
    }
  }

  return (
    <section className="screen screen--left">
      <h2 className="screen-title">Taller</h2>

      {/* Preview GRANDE y legible del bot ensamblado; se actualiza en vivo al
          cambiar cualquiera de las 5 piezas (depende de previewBot). */}
      <div className="preview-stage">
        <canvas
          ref={canvasRef}
          className="preview-canvas"
          width={320}
          height={380}
          aria-label="Previsualización del bot"
        />
        {previewBot ? (
          <p className="preview-caption">
            {previewBot.name} · chasis {previewBot.tinpet}
          </p>
        ) : (
          <p className="preview-caption preview-caption--empty">
            Elige una pieza por slot para ver tu bot.
          </p>
        )}
      </div>

      {SLOTS.map((slot) => {
        const options = partsForSlot(inventory, slot);
        return (
          <div className="card" key={slot}>
            <h3 className="card-title">{SLOT_LABEL[slot]}</h3>
            <div className="part-options">
              {options.map((part) => (
                <button
                  key={part.id}
                  type="button"
                  className={
                    selected[slot] === part.id
                      ? 'part-btn part-btn--active'
                      : 'part-btn'
                  }
                  onClick={() =>
                    setSelected((prev) => ({ ...prev, [slot]: part.id }))
                  }
                >
                  <span className="part-name">{part.name}</span>
                  <span className="part-meta">
                    HP {part.maxHp}
                    {part.action ? ` · ${part.action.type} ${part.action.power}` : ''}
                    {part.mobility ? ` · ev ${part.mobility.evasion}` : ''}
                    {part.armor ? ` · arm ${part.armor.armor}` : ''}
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      })}

      {error && <p className="error-text">{error}</p>}

      <div className="card">
        <button type="button" className="btn btn--primary" onClick={assemble}>
          Ensamblar bot
        </button>
        {existingBot && (
          <button
            type="button"
            className="btn"
            onClick={() => actions.navigate('crianza')}
          >
            Ir a Crianza
          </button>
        )}
      </div>
    </section>
  );
}
