import { playTones } from '../synth';
import { KitReport } from './KitReport';
import { profile, tradeoffs, comboDelta } from './kit';
import { CORE_CARDS } from '../../duelo';
import { mountedCards } from '../../duelo/setup';
import './workshop.css';
import { benchLine, fittingLine } from '../battleMemory';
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

const STYLE = {
  Felino:'Replegarse → +4 daño; encadena cortes',
  Tanque:'Escudo en cabeza → Obús +5 daño',
  Mantis:'Consume una marca → roba 1 carta',
  Escarabajo:'Perder un brazo → 12 escudo en cabeza',
};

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
  const [removed, remove] = useState<PieceModel>();
  const [chassis, setChassis] = useState(false);
  const [report, showReport] = useState(false);
  const [slot, setSlot] = useState<Slot>('rightArm');
  const [savedPulse, setSavedPulse] = useState(false);

  useEffect(() => {
    if (!save) return;
    const loadout = playerLoadout(save);
    const init = {} as Record<Slot, string>;
    for (const slot of SLOTS) init[slot] = loadout[slot].id;
    setSelected(init);
    showReport(false);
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

  const active = activeDeck(library(save?.library));
  const programCount = active.cards.length;
  // Cartas de hardware montadas, agrupadas por carta.
  const deckList = useMemo(() => {
    if (!models) return [] as { id: string; name: string; cost: number; count: number }[];
    const counts = new Map<string, { id: string; name: string; cost: number; count: number }>();
    for (const slot of SLOTS) {
      for (const cid of mountedCards(models[slot],slot,programCount,active.hardwareOmit)) {
        const def = cardDef(cid);
        const e = counts.get(cid) ?? { id: cid, name: def.name, cost: def.cost, count: 0 };
        e.count += 1;
        counts.set(cid, e);
      }
    }
    return [...counts.values()].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
  }, [models,programCount,active.hardwareOmit]);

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
  const affection = benchLine(nucleo,Object.values(selected)) ??
    (isSaved ? '' : fittingLine(nucleo));
  const signal = signalFor(nucleo);
  const before = profile(savedLoadout ?? models, active.cards, signal, active.hardwareOmit);
  const after = profile(models, active.cards, signal, active.hardwareOmit);
  const previous = savedLoadout ? SLOTS.flatMap((s) => mountedCards(savedLoadout[s],s,programCount,active.hardwareOmit)) : [];
  const changes = [...new Set([...previous, ...deckList.map((d) => d.id)])]
    .map((id) => ({
      id,
      delta:
        (deckList.find((d) => d.id === id)?.count ?? 0) - previous.filter((k) => k === id).length,
    }))
    .filter((d) => d.delta);
  const summary = tradeoffs(before,after);
  const combo = comboDelta(before,after);
  function switchView(value:boolean) {
    setChassis(value);
    showReport(false);
    window.scrollTo(0,0);
  }
  function tryKit(kit:Record<Slot,string>) {
    playTones([[0,1,1,.048,'noise',.045],[.075,190,90,.085,'triangle',.08],[.13,720,860,.045]]);
    remove(cur.id !== kit[slot] ? cur : undefined);
    setSavedPulse(false);
    setSelected(kit);
    showReport(false);
  }
  function openSlot(key:Slot) {
    remove(undefined);
    setSlot(key);
    switchView(false);
  }
  const equip = () => {
    showReport(false);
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
              <Riko key={SLOTS.map(k => selected[k]).join('|')} happy={savedPulse} parts={selected} seed={nucleo.seed} name={nucleo.name} focusSlot={slot} />
              {removed && <span key={removed.id} className="unplug" aria-hidden="true" onAnimationEnd={()=>remove(undefined)}>
                <PixelArt kind="part" id={removed.id}/>
              </span>}
              {SLOTS.map(k => (
                <button key={k} data-slot={k} aria-label={'Ver ' + SLOT_LABEL[k]}
                  aria-pressed={k === slot} onClick={() => openSlot(k)} />
              ))}
            </div>
          </div>
          <div className="bench-switch" role="group" aria-label="Modo de armado">
            <button aria-pressed={!chassis} onClick={()=>switchView(false)}>Piezas</button>
            <button aria-pressed={chassis} onClick={()=>switchView(true)}>Chasis</button>
          </div>
          {!chassis && <div className="part-tabs" role="group" aria-label="Inventario por pieza">
            {SLOTS.map(k => (
              <button key={k} aria-pressed={k === slot} onClick={() => openSlot(k)}>
                {SLOT_LABEL[k]}{savedLoadout?.[k].id !== selected[k] && ' *'}
              </button>
            ))}
          </div>}
          {affection && <div className="deck-signal" role="status">{affection}</div>}
        </div>

        <div className="taller-slots">
          {report ? (
            <KitReport before={before} after={after} changes={changes}
            signal={styles[signal.focus] + (signal.level ? '' : ' · Aprende el ritmo en Ritmos')} />
          ) : chassis ? (
            <section className="chassis-shelf">
              <h3>Probar chasis completo</h3>
              <p>Prueba las cinco piezas sin guardar. Conservas tus programas.</p>
              <div className="frames" role="group" aria-label="Probar chasis">
                {frames.map(frame => {
                  const kit = assemble(frame);
                  return <button key={frame} type="button"
                    aria-pressed={SLOTS.every(k => selected[k] === kit[k])}
                    onClick={() => tryKit(kit)}>
                    <Riko parts={kit} seed={nucleo.seed} name={frame}/>
                    <strong>{frame}</strong><span>{STYLE[frame]}</span>
                  </button>;
                })}
              </div>
              {summary.length > 0 && <div className="trade" role="status">{summary.join(' · ')}</div>}
              {!!combo.length && <p className="chassis-combos">{combo.join(' · ')}</p>}
            </section>
          ) : <>
          <div className="slot-block">
            <div className="slot-head">
              <span className="slot-name">{SLOT_LABEL[slot]}</span>
              {comparing && <button className="undo-piece" onClick={() => tryKit({...selected, [slot]:original.id})}>
                Restaurar pieza
              </button>}
            </div>
            <div className="comparison" aria-live="polite">
              {comparing && <PieceFacts piece={original} label="Equipada" />}
              <PieceFacts piece={cur} label={comparing ? 'En prueba' : 'Equipada'} />
            </div>
            {summary.length > 0 && <div className="trade" role="status">{summary.join(' · ')}</div>}
                <div className="slot-options">
                  {optionsFor(slot).map((m) => (
                    <button
                      key={m.id}
                      aria-pressed={selected[slot] === m.id}
                      type="button"
                      className={`slot-opt${selected[slot] === m.id ? ' slot-opt--active' : ''}`}
                      onClick={() => {
                        if(selected[slot] !== m.id) tryKit({...selected,[slot]:m.id});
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
          </>}
        </div>
      </div>
      <div className="bench-info">
          {save && <Plans save={save}/>}
          <details className="deck-preview">
            <summary className="deck-title">Cartas por origen · {active.name}</summary>
            <h4>Piezas · {deckList.reduce((sum,d)=>sum+d.count,0)} cartas</h4>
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
            <h4>Programas · {active.cards.length} cartas</h4>
            <p>{active.cards.map(id => cardDef(id).name).join(' · ')}</p>
            <h4>Núcleo · Siempre disponibles fuera del mazo</h4>
            <p>{CORE_CARDS.map(id => cardDef(id).name).join(' · ')}</p>
          </details>
      </div>

      <div className="taller-actions" data-dirty={!isSaved}>
        <button className="undo-piece" aria-pressed={report} onClick={() => {
          showReport(!report);
          window.scrollTo(0,0);
        }}>{report ? (chassis?'Ver chasis':'Ver piezas') : isSaved ? 'Ver mazo' : 'Ver impacto'}</button>
        <button type="button" className="btn btn--primary"
          aria-label={isSaved ? undefined : 'Equipar · ' + active.name} disabled={isSaved} onClick={equip}>
          {isSaved ? '✓ Armado guardado' : <>Equipar<span> · {active.name}</span></>}
        </button>
        {isSaved && savedPulse && (
          <span className="workshop-saved" role="status">
            {expression(nucleo.medal, 'joy')} Listo para pelear.
          </span>
        )}
        <button type="button" className="btn" onClick={() => {
          if (isSaved || !savedLoadout) actions.navigate(state.fromLeague ? 'liga' : 'crianza');
          else tryKit(Object.fromEntries(SLOTS.map(k=>[k,savedLoadout[k].id])) as Record<Slot,string>);
        }}>
          {isSaved ? (state.fromLeague ? 'Volver a la liga' : 'Volver al banco') : <>Descartar<span> cambios</span></>}
        </button>
      </div>
    </section>
  );
}
