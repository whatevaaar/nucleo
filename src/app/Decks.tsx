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
import { mountedEquipment } from '../duelo/setup';
import './decks.css';
import { CardButton, Strategy } from './ProgramInfo';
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
  const equipment = hardware ? mountedEquipment(hardware,draft.cards.length) : [];
  const swapped = hardware ? (['head','torso','legs'] as const).map(slot=>cardDef(hardware[slot].cards[2]).name) : [];
  const extra = Math.max(0,draft.cards.length-MIN_PROGRAMS);
  const nextSwap = swapped[extra];
  const switching = save && chosen && differentKit(save,chosen);
  const blocked = switching && lockedKit(save);
  const total = [...equipment.flatMap((m) => m.cards), ...draft.cards];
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
  const gallery = catalog[detail] ? (mine ? [...new Set(draft.cards)] : available.map(c=>c.id)) :
    [...new Set(equipment.flatMap((m,i) => !part || part===String(i) ? m.cards : []))];
  const index = gallery.indexOf(detail);
  function browse(delta:number) {
    if (index >= 0) zoom(gallery[(index+delta+gallery.length)%gallery.length]);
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
        onKeyDown={event=>{
          if (!detail) return;
          if (event.key === 'ArrowLeft') browse(-1);
          if (event.key === 'ArrowRight') browse(1);
        }}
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
          {swapped.length > 0 && <small className="deck-trade">
            {extra > 0 && 'Sustituidas: '+swapped.slice(0,extra).join(' · ')+'. '}
            {nextSwap && 'Siguiente programa sustituye '+nextSwap+'.'}
          </small>}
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
                      {limit ? 'En mazo' : full ? 'Mazo lleno' : '+ Añadir'} · {used}/{owned}
                    </button>
                    <CardButton
                      className="inspect"
                      aria-label={'Ver ' + p.name}
                      onRead={button=>inspect(p.id,button)}
                    >
                      <Cartridge id={p.id} />
                    </CardButton>
                    <span>{p.text}</span>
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
            <p>Máximo 2 copias por carta.</p>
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
            <p>Entre {MIN_PROGRAMS} y {LIMIT} programas. Cada programa extra sustituye una carta de cabeza, torso y piernas, en ese orden.</p>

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
          <section className="gallery" aria-label="Explorar cartas">
          <div className="magnify" tabIndex={-1} ref={preview}>
            <span>
              <Cartridge
                id={detail}
                source={equipment.find((m) => m.cards.includes(detail))?.name}
              />
            </span>
            {cardDef(detail).text}
            <button className="close-gallery" onClick={()=>zoom('')}>Cerrar ×</button>
          </div>
          {index >= 0 && gallery.length > 1 && <nav aria-label="Cartas filtradas">
            <button aria-label="Carta anterior" onClick={()=>browse(-1)}>◀</button>
            <span aria-live="polite">{index+1} / {gallery.length}</span>
            <button aria-label="Carta siguiente" onClick={()=>browse(1)}>▶</button>
          </nav>}
          </section>
        )}
      </dialog>
    </>
  );
}
