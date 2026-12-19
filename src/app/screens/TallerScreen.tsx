import './workshop.css';
import { benchLine } from '../battleMemory';
import { Plans } from '../Plans';
import { activeDeck, library } from '../../duelo/programs';
import { frames, assemble } from '../../duelo/frames';
import { ActionArt, expression } from '../Cartridge';
import { Decks } from '../Decks';
import { matchesSignal, signalFor, styles } from '../../duelo/signal';
import { PixelArt } from '../PixelArt';
import { useEffect, useMemo, useState } from 'react';
import type { Slot } from '../../shared';
import { cardDef, PIECE_BY_ID, pieceModel, type PieceModel } from '../../duelo';
import { Riko } from '../Riko';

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
  'cat-pounce': 'Tras moverte, +4 daño esta ronda',
  siege: '+5 con este brazo si la cabeza tiene escudo',
  'mantis-hunt': 'Al consumir una marca roba 1',
  'shell-salvage': 'Perder brazo da 12 escudo a la cabeza',
  'thermal-cycle': 'Al cruzar a 70–99 calor, +1 energía (1/ronda)',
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

function PieceFacts({ piece, label }: { piece: PieceModel; label: string }) {
  return (
    <div>
      <small>{label}</small>
      <strong>{piece.name}</strong>
      <span>{piece.maxHp} HP · {piece.armor ?? 0} arm.</span>
      <p>{piece.passive ? PASSIVE_TEXT[piece.passive] : 'Sin pasiva'}</p>
    </div>
  );
}

export function TallerScreen() {
  const { state } = useGameStore();
  const actions = useGameActions();
  const save = state.save;
  const nucleo = save ? primaryNucleo(save) : undefined;

  // Selección por slot (ids de modelo); arranca del armado guardado.
  const [selected, setSelected] = useState<Record<Slot, string> | null>(null);
  const [slot, setSlot] = useState<Slot>('rightArm');
  const [savedPulse, setSavedPulse] = useState(false);

  useEffect(() => {
    if (!save) return;
    const loadout = playerLoadout(save);
    const init = {} as Record<Slot, string>;
    for (const slot of SLOTS) init[slot] = loadout[slot].id;
    setSelected(init);
  }, [save?.loadout]);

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
    if (!models) return [] as { id: string; name: string; cost: number; count: number }[];
    const counts = new Map<string, { id: string; name: string; cost: number; count: number }>();
    for (const slot of SLOTS) {
      for (const cid of models[slot].cards) {
        const def = cardDef(cid);
        const e = counts.get(cid) ?? { id: cid, name: def.name, cost: def.cost, count: 0 };
        e.count += 1;
        counts.set(cid, e);
      }
    }
    return [...counts.values()].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  }, [models]);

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

  const cur = models[slot];
  const original = savedLoadout?.[slot];
  const comparing = original && original.id !== cur.id;
  const affection = benchLine(nucleo,Object.values(selected));
  const active = activeDeck(library(save?.library));
  const combo = new Set([...active.cards, ...deckList.map(c => c.id)]);
  const tips = [
    models.head.passive === 'cat-pounce' && combo.has('replegarse') && 'Replegarse activa el Radar de lince. Ataca en la misma ronda para sumar 4 de daño.',
    models.head.passive === 'mantis-hunt' && 'Marca antes de golpear. Ojos compuestos roba una carta al consumir la marca.',
    models.torso.passive === 'shell-salvage' && (combo.has('despiece')
      ? 'Despiece voluntario activa Caparazón y da 12 de escudo a la cabeza.'
      : 'Prueba Despiece voluntario de Chatarrero para activar Caparazón.'),
    models.torso.passive === 'thermal-cycle' && 'Prueba Inyección al llegar a 40 de calor. El Reactor devuelve 1 de energía al cruzar 70 sin fusión.',
    [models.leftArm,models.rightArm].some(m => m.passive === 'siege') &&
      (combo.has('vigia') ? 'Vigía' : 'Guardia sobre la cabeza') + ' activa el Obús. Sus disparos ganan 5 de daño.',
  ].filter(Boolean);
  const signal = signalFor(nucleo);
  const previous = savedLoadout ? SLOTS.flatMap((s) => savedLoadout[s].cards) : [];
  const changes = [...new Set([...previous, ...deckList.map((d) => d.id)])]
    .map((id) => ({
      id,
      delta:
        (deckList.find((d) => d.id === id)?.count ?? 0) - previous.filter((k) => k === id).length,
    }))
    .filter((d) => d.delta);
  const equip = () => {
    actions.setLoadout({ ...selected });
    setSavedPulse(true);
  };

  return (
    <section className="screen taller-card">
      <header className="bench-head">
        <h2 className="screen-title">Taller de {nucleo.name}</h2>
        <Decks />
      </header>

      <div className="taller-grid">
        <div className="taller-preview">
          <div className="bench-stage">
            <div className="part-map" role="group" aria-label="Seleccionar pieza en el robot">
              <Riko happy={savedPulse} parts={selected} seed={nucleo.seed} name={nucleo.name} focusSlot={slot} />
              {SLOTS.map(k => (
                <button key={k} data-slot={k} aria-label={'Ver ' + SLOT_LABEL[k]}
                  aria-pressed={k === slot} onClick={() => setSlot(k)} />
              ))}
            </div>
          </div>
          <div className="part-tabs" role="group" aria-label="Inventario por pieza">
            {SLOTS.map(k => (
              <button key={k} aria-pressed={k === slot} onClick={() => setSlot(k)}>
                {SLOT_LABEL[k]}{savedLoadout?.[k].id !== selected[k] && ' *'}
              </button>
            ))}
          </div>
          <div className="frames" role="group" aria-label="Probar chasis">
            {frames.map(frame => {
              const kit = assemble(frame);
              return <button key={frame} type="button"
                aria-pressed={SLOTS.every(k => selected[k] === kit[k])}
                onClick={() => {setSelected(kit); setSavedPulse(false);}}>
                <PixelArt kind="part" id={kit.head} />{frame}
              </button>;
            })}
          </div>
          {affection && <div className="deck-signal" role="status">{affection}</div>}
        </div>

        <div className="taller-slots">
          <div className="slot-block">
            <div className="slot-head">
              <span className="slot-name">{SLOT_LABEL[slot]}</span>
              {comparing && <button className="undo-piece" onClick={() => setSelected({...selected, [slot]:original.id})}>
                Restaurar pieza
              </button>}
            </div>
            <div className="comparison" aria-live="polite">
              {comparing && <PieceFacts piece={original} label="Equipada" />}
              <PieceFacts piece={cur} label={comparing ? 'En prueba' : 'Equipada'} />
            </div>
                <div className="slot-options">
                  {optionsFor(slot).map((m) => (
                    <button
                      key={m.id}
                      aria-pressed={selected[slot] === m.id}
                      type="button"
                      className={`slot-opt${selected[slot] === m.id ? ' slot-opt--active' : ''}`}
                      onClick={() => {
                        setSavedPulse(false);
                        setSelected((p) => (p ? { ...p, [slot]: m.id } : p));
                      }}
                    >
                      <PixelArt kind="part" id={m.id} />
                      <span className="slot-opt-name">{m.name}</span>
                      <span className="slot-opt-meta">
                        HP {m.maxHp}
                        {m.armor ? ` · arm ${m.armor}` : ''}
                      </span>
                      <span className="slot-opt-cards">
                        {m.cards.map((c) => cardDef(c).name).join(', ')}
                      </span>
                    </button>
                  ))}
                </div>
          </div>
        </div>
      </div>
      <div className="bench-info">
          {save && <Plans save={save}/>}
          <div className="deck-preview">
            <div className="deck-title">
              Equipo · {deckList.reduce((n, d) => n + d.count, 0)} cartas
            </div>
            {tips.length > 0 && <div className="deck-signal" aria-live="polite">
              <b>{active.name}</b> · {tips.join(' ')}
            </div>}
            <div className="deck-signal">
              Señal · {styles[signal.focus]}
              {!signal.level ? ' · Aprende el primer ritmo en Jugar' : ''}
              {!deckList.some((d) => matchesSignal(d.id, signal.focus, signal.level))
                ? ' · Sin cartas compatibles'
                : ''}
            </div>
            <ul className="deck-list">
              {deckList.map((d) => (
                <li
                  key={d.name}
                  className={matchesSignal(d.id, signal.focus, signal.level) ? 'compatible' : ''}
                >
                  <ActionArt id={d.id} />
                  <span className="deck-cost">{d.cost}</span>
                  <span className="deck-name">{d.name}</span>
                  {d.count > 1 && <span className="deck-count">×{d.count}</span>}
                </li>
              ))}
            </ul>
          </div>
      </div>

      <div className="taller-actions">
        {!!changes.length && (
          <div className="deck-delta" role="status">
            {changes.map((d) => (
              <span className={d.delta > 0 ? 'gain' : 'loss'} key={d.id}>
                {d.delta > 0 ? '+' : ''}
                {d.delta} {cardDef(d.id).name}
              </span>
            ))}
          </div>
        )}
        <button type="button" className="btn btn--primary" disabled={isSaved} onClick={equip}>
          {isSaved ? '✓ Armado guardado' : 'Equipar · ' + active.name}
        </button>
        {isSaved && savedPulse && (
          <span className="workshop-saved" role="status">
            {expression(nucleo.medal, 'joy')} Listo para pelear.
          </span>
        )}
        <button type="button" className="btn" onClick={() => actions.navigate(state.fromLeague ? 'liga' : 'crianza')}>
          {isSaved ? (state.fromLeague ? 'Volver a la liga' : 'Volver al banco') : 'Descartar cambios'}
        </button>
      </div>
    </section>
  );
}
