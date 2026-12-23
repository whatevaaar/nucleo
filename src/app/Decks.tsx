import { cardsOfMedal } from '../duelo/medalCards';
import { useState, useRef, useLayoutEffect } from 'react';
import {
  activeDeck,
  catalog,
  count,
  families,
  library,
  LIMIT, MIN_PROGRAMS,
  programs,
  validDeck,
} from '../duelo/programs';
import { useGameActions, useGameStore } from './GameStore';
import { Cartridge, category } from './Cartridge';
import { differentKit, lockedKit, playerLoadout } from './gameState';
import { cardDef } from '../duelo';
import { mountedEquipment, slotTrimmed, omittable, DUEL_SLOTS } from '../duelo/setup';
import './decks.css';
import { CardButton, Strategy, synergy } from './ProgramInfo';
export function Decks() {
  const { state } = useGameStore();
  const actions = useGameActions();
  const l = library(state.save?.library);
  const active = activeDeck(l);
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, set] = useState(active);
  const [family, filter] = useState('');
  const [mine, showMine] = useState(false);
  const [cost, price] = useState('');
  const [kind, type] = useState('');
  const [part, selectPart] = useState('');
  const save = state.save;
  const chosen = draft.loadout ?? save?.loadout;
  const hardware = save ? playerLoadout({...save,loadout:chosen}) : undefined;
  const equipment = hardware ? mountedEquipment(hardware,draft.cards.length,draft.hardwareOmit) : [];
  const switching = save && chosen && differentKit(save,chosen);
  const blocked = switching && lockedKit(save);
  const medal = state.save?.nucleos[0]?.medal;
  const innate = cardsOfMedal(medal);
  const total = [...equipment.flatMap((m) => m.cards), ...draft.cards, ...innate.map(c=>c.id)];
  const available = programs.filter(
    (p) =>
      (!family || p.family === family) &&
      l.collection.includes(p.id) &&
      (!cost || String(p.cost) === cost) &&
      (!kind || category(p.id) === kind),
  );
  const [detail, zoom] = useState('');
  const preview = useRef<HTMLDivElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const reading = !!detail;
  useLayoutEffect(() => {
    if (reading) preview.current?.focus();
    else origin.current?.focus({preventScroll:true});
  },[reading]);
  function inspect(id:string, button:HTMLButtonElement) {
    origin.current = button;
    zoom(id);
  }
  const existing = l.decks.some((d) => d.name === draft.name.trim());
  return (
    <>
      <button
        className="deck-open"
        onClick={() => {
          set(active);
          showMine(false);
          filter('');
          price('');
          type('');
          selectPart('');
          zoom('');
          dialog.current?.showModal();
        }}
      >
        Mazos · {active.name} ▸
      </button>
      <dialog className="deck-book binder" aria-label="Mis mazos" ref={dialog}
        onCancel={event => {
          if (detail) {
            event.preventDefault();
            zoom('');
          }
        }}>
        <div className="deck-tools" inert={!!detail}>
          <button onClick={() => dialog.current?.close()}>Cerrar ×</button>
          <strong>Mis mazos</strong>
          <select
            aria-label="Cargar mazo"
            value={l.decks.find((d) => d.name === draft.name)?.name ?? ''}
            onChange={(e) => {
              const next = l.decks.find(d => d.name === e.target.value);
              set(next ?? { name: '', cards: [] });
              selectPart('');
              if (save && next?.loadout && differentKit(save, next.loadout)) showMine(true);
            }}
          >
            <option value="">Nuevo mazo</option>
            {l.decks.map((d) => (
              <option key={d.name} value={d.name}>
                {d.name === active.name ? '★ ' : ''}
                {d.name}
              </option>
            ))}
          </select>
          <input
            aria-label="Nombre del mazo"
            maxLength={28}
            placeholder="Nombre del mazo"
            value={draft.name}
            onChange={(e) => set({ ...draft, name: e.target.value })}
          />
          <button
            disabled={blocked || !validDeck(l, draft)}
            onClick={() => {
              actions.dispatch({
                type: 'saveDeck',
                deck: { ...draft, name: draft.name.trim() },
                now: Date.now(),
              });
              dialog.current?.close();
            }}
          >
            {blocked ? 'Equipo bloqueado' : existing ? 'Actualizar y usar' : 'Guardar y usar'}
          </button>
        </div>

        <div className="tabs deck-tools" inert={!!detail}>
          <button aria-pressed={!mine} onClick={() => showMine(false)}>
            Colección · {l.collection.length}
          </button>
          <button aria-pressed={mine} onClick={() => showMine(true)}>
            Mi mazo · {draft.cards.length}/{LIMIT}
          </button>
          <b>
            {total.length} cartas · {draft.cards.length}/{LIMIT} programas
          </b>
        </div>
        <Strategy cards={draft.cards} pieces={equipment}>
          <small className="deck-trade">{draft.cards.length>10 ? 'Mazo ampliado · 10 cartas de equipo fijas' : 'Los programas adicionales sustituyen una carta por pieza.'}</small>
        </Strategy>
        <div inert={!!detail} className={'sheets ' + (mine ? 'mine' : '')}>
          <section className="collection">
            <div className="deck-tools">
              {['', ...families].map((f) => (
                <button key={f} aria-pressed={family === f} onClick={() => filter(f)}>
                  {f || 'Todas'}
                </button>
              ))}
              <select aria-label="Coste" value={cost} onChange={(e) => price(e.target.value)}>
                <option value="">Coste</option>
                {[0, 1, 2, 3].map((n) => (
                  <option value={n} key={n}>
                    {n} ϟ
                  </option>
                ))}
              </select>
              <select aria-label="Tipo" value={kind} onChange={(e) => type(e.target.value)}>
                <option value="">Tipo</option>
                {['Ataque', 'Apoyo', 'Defensa'].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </div>
            {!available.length && <p>Sin cartas con esos filtros.</p>}
            <div className="program-grid">
              {available.map((p) => {
                const used = count(draft.cards, p.id),
                  owned = count(l.collection, p.id);
                const full = draft.cards.length >= LIMIT,
                  limit = used >= Math.min(2, owned);
                return (
                  <article key={p.id}>
                    <button
                      className="add"
                      disabled={full || limit}
                      onClick={() => {
                        set({ ...draft, cards: [...draft.cards, p.id] });
                        if (draft.cards.length === LIMIT - 1) showMine(true);
                      }}
                    >
                      {limit ? 'En mazo' : full ? 'Mazo lleno' : '+ Añadir'} · {used}/{Math.min(2, owned)}
                    </button>
                    <CardButton
                      className="inspect"
                      aria-label={'Ver ' + p.name}
                      onRead={button=>inspect(p.id,button)}
                    >
                      <Cartridge id={p.id} />
                    </CardButton>
                    {synergy(p.id,draft.cards,equipment) && <small className="card-synergy">{synergy(p.id,draft.cards,equipment)}</small>}
                  </article>
                );
              })}
            </div>
          </section>
          <section className="selection">
            <strong>
              Programas · {draft.cards.length}/{LIMIT}
            </strong>
            <details open={!!switching}><summary>Equipo del mazo</summary>
              <p>Este mazo equipa {equipment.map(m => m.name).join(' · ')}.</p>
            </details>
            {blocked && <p>Termina el duelo y repara las piezas antes de cambiar el equipo.</p>}
            {switching && <button type="button" onClick={() => set({...draft,loadout:save?.loadout})}>
              Conservar equipo actual
            </button>}
            <p>{draft.cards.length<MIN_PROGRAMS ? "Faltan "+(MIN_PROGRAMS-draft.cards.length)+" programas para guardar." : "Máximo 2 copias por carta."}</p>
            {draft.cards.map((id, i) => (
              <div className="program-row" key={id+'-'+i}>
                <CardButton className="remove" aria-label={'Ver '+catalog[id].name}
                  onRead={button=>inspect(id,button)}>
                  <span><Cartridge id={id}/></span>
                  <span>{catalog[id].name}<small>{catalog[id].text}</small></span>
                </CardButton>
                <button type="button" className="take-out" aria-label={'Quitar '+catalog[id].name}
                  onClick={()=>{
                    set({...draft,cards:draft.cards.filter((_,j)=>j!==i)});
                    showMine(false);
                  }}>Quitar</button>
              </div>
            ))}
            {!!innate.length && <><h4>Medalla {medal} · cartas fijas</h4>{innate.map(c=><div key={c.id} className="program-row"><CardButton className="remove" aria-label={'Ver '+c.name} onRead={button=>inspect(c.id,button)}><span><Cartridge id={c.id}/></span><span>{c.name}<small>{c.text}</small></span></CardButton></div>)}</>}
            <h4>Coste de energía · {total.length} cartas</h4>
            {[0, 1, 2, 3].map((n) => {
              const num = total.filter((id) => cardDef(id).cost === n).length;
              return (
                <div key={n} className="curve">
                  {n}ϟ <meter min="0" max={total.length} value={num} />
                  {num}
                </div>
              );
            })}
            <p>
              {families
                .map((f) => f + ' ×' + draft.cards.filter((id) => catalog[id].family === f).length)
                .join(' · ')}
            </p>
            <strong>Equipo · {equipment.flatMap(m=>m.cards).length} cartas</strong>
            <p>Entre {MIN_PROGRAMS} y {LIMIT} programas. Elige qué carta de cada pieza se sustituye. Se conserva al menos un ataque por arma.</p>

            {hardware && DUEL_SLOTS.filter(slot=>slotTrimmed(slot,draft.cards.length)).map(slot=>{
              const model=hardware[slot],allowed=omittable(model);
              const saved=draft.hardwareOmit?.[slot],selected=saved!==undefined&&allowed.includes(saved)?saved:allowed.at(-1);
              return <label className="hardware-choice" key={slot}>{model.name} · retirar
                <select aria-label={'Retirar carta de '+slot} value={selected} onChange={e=>set({...draft,hardwareOmit:{...draft.hardwareOmit,[slot]:Number(e.target.value)}})}>
                  {allowed.map(i=><option key={i} value={i}>{cardDef(model.cards[i]).name}</option>)}
                </select>
              </label>;
            })}
            <div className="deck-tools">
              <select aria-label="Pieza" value={part} onChange={(e) => selectPart(e.target.value)}>
                <option value="">Todas las piezas</option>
                {equipment.map((m, i) => (
                  <option key={i} value={i}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            {equipment.map((m, i) =>
              !part || String(i) === part ? (
                <p key={i}>
                  {m.name}
                  <br />
                  {[...new Set(m.cards)].map((id) => (
                    <button
                      key={id}
                      className="equip-view"
                      aria-label={'Ver ' + cardDef(id).name}
                      onClick={e => inspect(id,e.currentTarget)}
                    >
                      {cardDef(id).name} ×{count(m.cards, id)}
                    </button>
                  ))}
                </p>
              ) : null,
            )}
          </section>
        </div>
        {detail && (
          <section className="gallery" aria-label={cardDef(detail).name}>
            <button type="button" className="gallery-backdrop" aria-label="Volver a los mazos" tabIndex={-1} onClick={()=>zoom('')} />
            <div className="magnify" tabIndex={-1} ref={preview}>
              <div className="reader-face">
                <Cartridge id={detail} expanded
                  source={equipment.find((m) => m.cards.includes(detail))?.name} />
                <button className="close-gallery reader-close" aria-label="Cerrar carta" onClick={()=>zoom('')}>×</button>
              </div>
            </div>
          </section>
        )}
      </dialog>
    </>
  );
}
