// TallerScreen — Taller por CARTAS (NUCLEO_PLAN §4.1 + §6 "Equipar da una vista
// previa… pasivas, cartas entrantes y salientes"). Elige un modelo de pieza por
// slot entre los poseídos, previsualiza el bot (drawBot) y el mazo resultante
// (15 cartas), y guarda el armado en el save (loadout). El combate lee ese armado.

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Slot } from '../../shared';
import { cardDef, PIECE_BY_ID, pieceModel, type PieceModel } from '../../duelo';
import { drawBot } from '../../render';
import { displayBot } from '../dueloDisplay';
import { useGameActions, useGameStore } from '../GameStore';
import { ownedModels, playerLoadout, primaryNucleo } from '../gameState';

const SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];
const SLOT_LABEL: Record<Slot, string> = {
  head: 'Cabeza',
  torso: 'Torso',
  leftArm: 'Brazo izq.',
  rightArm: 'Brazo der.',
  legs: 'Piernas',
};
const PASSIVE_TEXT: Record<string, string> = {
  'scout-mark-bonus': 'Primer ataque contra marca +4',
  'warhead-first-strike': '1er ataque de la ronda: +5 calor, +2 daño',
  'fortress-armor': 'Armadura propia 3',
  'reactor-store-energy': 'Guarda 1 energía para la próxima ronda',
  'blaster-second-shot': '2º ataque del brazo en la ronda +4',
  'blade-evade-bonus': 'Tras esquivar, próximo Corte +5',
  'hammer-vs-armor': '+5 contra piezas con armadura',
  'flamer-extra-heat': 'Incinerar +5 de calor al rival',
  'interceptor-cool': 'Al cancelar, enfría 10 (1/ronda)',
  'legs-free-retreat': 'Primer Replegarse del duelo gratis',
  'spider-ignore-immobilize': 'Ignora la primera inmovilización',
  'tracks-armor-charge': 'Armadura propia 2; Embestir +5 calor',
};

/** Familia de ranura que acepta cada slot. */
function kindForSlot(slot: Slot): 'head' | 'torso' | 'arm' | 'legs' {
  if (slot === 'leftArm' || slot === 'rightArm') return 'arm';
  return slot;
}

export function TallerScreen() {
  const { state } = useGameStore();
  const actions = useGameActions();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const save = state.save;
  const nucleo = save ? primaryNucleo(save) : undefined;

  // Selección por slot (ids de modelo); arranca del armado guardado.
  const [selected, setSelected] = useState<Record<Slot, string> | null>(null);
  const [savedPulse, setSavedPulse] = useState(false);

  useEffect(() => {
    if (!save || selected) return;
    const loadout = playerLoadout(save);
    const init = {} as Record<Slot, string>;
    for (const slot of SLOTS) init[slot] = loadout[slot].id;
    setSelected(init);
  }, [save, selected]);

  const owned = save ? ownedModels(save) : [];
  const optionsFor = (slot: Slot): PieceModel[] =>
    owned.map((id) => PIECE_BY_ID[id]).filter((m) => m && m.kind === kindForSlot(slot));

  // Modelos resueltos de la selección actual.
  const models = useMemo<Record<Slot, PieceModel> | null>(() => {
    if (!selected) return null;
    const out = {} as Record<Slot, PieceModel>;
    for (const slot of SLOTS) out[slot] = pieceModel(selected[slot]);
    return out;
  }, [selected]);

  // Mazo resultante (15 cartas) agrupado por carta, para la curva/lista.
  const deckList = useMemo(() => {
    if (!models) return [] as { name: string; cost: number; count: number }[];
    const counts = new Map<string, { name: string; cost: number; count: number }>();
    for (const slot of SLOTS) {
      for (const cid of models[slot].cards) {
        const def = cardDef(cid);
        const e = counts.get(cid) ?? { name: def.name, cost: def.cost, count: 0 };
        e.count += 1;
        counts.set(cid, e);
      }
    }
    return [...counts.values()].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  }, [models]);

  // Previsualización del bot.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !models || !nucleo) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const loadout = { ...models };
    const bot = displayBot(loadout, nucleo.seed, { botId: 'preview', nucleoId: nucleo.id, name: nucleo.name });
    const pad = canvas.width * 0.08;
    drawBot(ctx, bot, { bounds: { x: pad, y: pad, width: canvas.width - pad * 2, height: canvas.height - pad * 2 } });
  }, [models, nucleo]);

  if (!nucleo) return <p className="screen-note">Sin núcleo todavía.</p>;
  if (nucleo.stage !== 'hatched') {
    return (
      <section className="screen screen--left">
        <h2 className="screen-title">Taller</h2>
        <p className="screen-note">El núcleo aún no eclosiona. Vuelve a la Incubadora.</p>
      </section>
    );
  }
  if (!selected || !models) return <p className="screen-note">Cargando taller…</p>;

  const savedLoadout = save ? playerLoadout(save) : null;
  const isSaved = SLOTS.every((s) => savedLoadout && savedLoadout[s].id === selected[s]);

  const equip = () => {
    actions.setLoadout({ ...selected });
    setSavedPulse(true);
  };

  return (
    <section className="screen taller-card">
      <h2 className="screen-title">Taller de {nucleo.name}</h2>

      <div className="taller-grid">
        <div className="taller-preview">
          <canvas ref={canvasRef} className="preview-canvas" width={260} height={300} aria-label="Previsualización del bot" />
          <div className="deck-preview">
            <div className="deck-title">Mazo · {deckList.reduce((n, d) => n + d.count, 0)} cartas</div>
            <ul className="deck-list">
              {deckList.map((d) => (
                <li key={d.name}>
                  <span className="deck-cost">{d.cost}</span>
                  <span className="deck-name">{d.name}</span>
                  {d.count > 1 && <span className="deck-count">×{d.count}</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="taller-slots">
          {SLOTS.map((slot) => {
            const opts = optionsFor(slot);
            const cur = models[slot];
            return (
              <div className="slot-block" key={slot}>
                <div className="slot-head">
                  <span className="slot-name">{SLOT_LABEL[slot]}</span>
                  <span className="slot-passive">{cur.passive ? PASSIVE_TEXT[cur.passive] : '—'}</span>
                </div>
                <div className="slot-options">
                  {opts.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`slot-opt${selected[slot] === m.id ? ' slot-opt--active' : ''}`}
                      onClick={() => { setSavedPulse(false); setSelected((p) => (p ? { ...p, [slot]: m.id } : p)); }}
                    >
                      <span className="slot-opt-name">{m.name}</span>
                      <span className="slot-opt-meta">HP {m.maxHp}{m.armor ? ` · arm ${m.armor}` : ''}</span>
                      <span className="slot-opt-cards">{m.cards.map((c) => cardDef(c).name).join(', ')}</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="taller-actions">
        <button type="button" className="btn btn--primary" disabled={isSaved} onClick={equip}>
          {isSaved ? '✓ Armado guardado' : 'Equipar armado'}
        </button>
        {isSaved && savedPulse && <span className="workshop-saved" role="status">✓ Listo para pelear.</span>}
        <button type="button" className="btn" onClick={() => actions.navigate('arena')}>
          A la Arena ▸
        </button>
      </div>
    </section>
  );
}
