import { reactionPlan } from '../../ReactionHint';
import { ActionArt, Cartridge } from '../../Cartridge';
import { catalog } from '../../../duelo/programs';
import { useLayoutEffect, useRef } from 'react';
import { useInspection } from './useInspection';
import {
  canPlayCard,
  cardDef,
  effectiveCost,
  playableHand,
  type CardInstance,
  type DuelState,
} from '../../../duelo';
import { origin } from './labels';

export function Hand({
  duel,
  selectedUid,
  recommended,
  onSelect,
  onInspect,
  aim,
  onDrag,
  family,
  enlarge,
}: {
  duel: DuelState;
  enlarge: (c: CardInstance | null) => void;
  selectedUid: string | null;
  recommended?: string;
  onSelect: (uid: string) => void;
  onInspect: (id: string) => void;
  aim: (uid:string, target:Element|null) => void;
  onDrag: (uid: string) => void;
  family?: string;
}) {
  const cards = playableHand(duel.a);
  const inspect = useInspection(cards, enlarge, aim);
  return (
    <div ref={inspect.rack} className="rack" onPointerDown={inspect.down} onPointerMove={inspect.move}
      onPointerUp={inspect.end} onPointerCancel={inspect.end}
      onContextMenu={e => e.preventDefault()}
    >
      {[false, true].map((core) => (
        <div className={core ? 'backups' : 'drawn'} key={String(core)}>
          {cards
            .filter((c) => (c.sourceModelId === 'core') === core)
            .map((c, i, list) => {
              const {d,check,free,off} = availability(duel,c);
              const angle = (i - (list.length - 1) / 2) * 1.6;
              return (
                <button
                  key={c.uid}
                  data-uid={c.uid}
                  data-card={d.id}
                  data-recommended={recommended===c.uid}
                  className={
                    'card-tile socket' +
                    (family && family === catalog[d.id]?.family ? ' linked' : '')
                  }
                  style={
                    {
                      '--deal': core ? 0 : i,
                      '--angle': angle + 'deg',
                      '--lift': Math.abs(angle) * 1.5 + 'px',
                    } as React.CSSProperties
                  }
                  aria-label={
                    d.name +
                    ', ' +
                    effectiveCost(duel.a, d.id) +
                    ' de energía. ' +
                    d.text +
                    (off ? ' ' + check.reason : '')
                  }
                  draggable={!off}
                  onDragStart={(e) => {
                    inspect.reset(); onDrag(c.uid);
                    e.dataTransfer.setData('text/plain', c.uid);
                  }}
                  onDragEnd={() => onDrag('')}
                  aria-pressed={selectedUid === c.uid}
                  disabled={off && !d.reaction}

                  onPointerEnter={e => { if(e.pointerType === 'mouse') onInspect(d.id); }}
                  onPointerLeave={e => { if(e.pointerType === 'mouse') inspect.reset(); onInspect(''); }}
                  onFocus={() => onInspect(d.id)}
                  aria-keyshortcuts="i"
                  onKeyDown={event => {
                    if (event.key === 'i' && !event.repeat) {
                      inspect.reset();
                      enlarge(c);
                    }
                    if (event.key === 'Escape') inspect.reset();
                  }}
                  onBlur={() => { inspect.reset(); onInspect(''); }}
                  onClick={(e) => {
                    if (!inspect.consumed.current || e.detail === 0) { inspect.reset(); onSelect(c.uid); }
                  }}
                >
                  <Cartridge
                    id={d.id}
                    source={origin(c.source)}
                    signal={duel.signal?.uid === c.uid}
                    cost={effectiveCost(duel.a, d.id)}
                    reason={
                      off
                        ? d.reaction
                          ? undefined
                          : check.energyShort
                            ? 'Sin energía'
                            : check.reason
                        : free
                          ? 'Overclock'
                          : undefined
                    }
                  />
                </button>
              );
            })}
        </div>
      ))}
    </div>
  );
}

export function ReactionBar({
  duel,
  reactions,
  onReact,
  onPass,
}: {
  duel: DuelState;
  reactions: CardInstance[];
  onReact: (uid: string) => void;
  onPass: () => void;
}) {
  return (
    <div className="reaction-bar card">
      <span className="reaction-label">Elige tu reacción · {duel.a.energy} ϟ</span>
      <div className="reaction-cards">
        {reactions.map((inst) => {
          const def = cardDef(inst.cardId);
          return (
            <button
              key={inst.uid}
              type="button"
              className="btn btn--react"
              onClick={() => onReact(inst.uid)}
              title={def.text}
            >
              <ActionArt id={def.id} />
              <span>
                {def.name} · {effectiveCost(duel.a, inst.cardId)} ϟ<small>{def.text}</small>
              </span>
            </button>
          );
        })}
        <button type="button" className="btn" onClick={onPass}>
          Dejar pasar
        </button>
      </div>
    </div>
  );
}

export function KeepBar({
  hand,
  kept,
  onToggle,
  onClose,
}: {
  hand: CardInstance[];
  kept: string[];
  onToggle: (uid: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="keep-bar card">
      <span className="keep-label">Conserva hasta 2 cartas para la próxima ronda</span>
      <div className="keep-cards">
        {hand.map((inst) => {
          const def = cardDef(inst.cardId);
          return (
            <button
              key={inst.uid}
              type="button"
              data-uid={inst.uid}
              className={`chip${kept.includes(inst.uid) ? ' chip--active' : ''}`}
              onClick={() => onToggle(inst.uid)}
            >
              <ActionArt id={def.id} />
              {def.name}
            </button>
          );
        })}
      </div>
      <button type="button" className="btn btn--primary" onClick={onClose}>
        Cerrar ronda ▸
      </button>
    </div>
  );
}

export function availability(duel:DuelState, c:CardInstance) {
  const d = cardDef(c.cardId);
  const check = canPlayCard(duel,c.uid);
  const free = !check.ok && canPlayCard(duel,c.uid,true).ok;
  return {d,check,free,off:!check.ok && !free};
}

export function Reader({duel,card,onClose,onBrowse,onChoose,children}:{
  duel:DuelState; card:CardInstance; onClose:()=>void; onBrowse:(c:CardInstance)=>void;
  onChoose:()=>void; children:React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<number | null>(null);
  const backdrop = useRef(false);
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  },[]);
  const cards = playableHand(duel.a);
  const index = cards.findIndex(c => c.uid === card.uid);
  const step = (dir:number) => onBrowse(cards[(index+dir+cards.length)%cards.length]);
  const {d,off,check,free} = availability(duel,card);
  const plan = d.reaction ? reactionPlan(duel,card) : null;
  return (
    <dialog ref={dialog} className="lens" aria-labelledby="reader-name"
      onCancel={e=>{e.preventDefault();onClose();}}
      onPointerDown={e=>{backdrop.current = e.target === e.currentTarget;}}
      onClick={e=>{if(backdrop.current && e.target === e.currentTarget) onClose();}}
      onKeyDown={e=>{
        if(e.key === 'ArrowLeft') step(-1);
        if(e.key === 'ArrowRight') step(1);
      }}>
      <article onPointerDown={e=>{
          start.current = (e.target as Element).closest('button') ? null : e.clientX;
        }}
        onPointerCancel={()=>{start.current=null;}}
        onPointerUp={e=>{
          if(start.current !== null && Math.abs(e.clientX-start.current)>44)
            step(e.clientX < start.current ? 1 : -1);
          start.current=null;
        }}>
        <header><span>MANO · {index+1} / {cards.length}</span>
          <button aria-label="Cerrar carta" onClick={onClose}>×</button></header>
        <ActionArt id={d.id}/>
        <div aria-live="polite">
          <strong id="reader-name">{d.name}</strong>
          <small>{effectiveCost(duel.a,d.id)} ϟ · {card.sourceModelId === 'program' ? 'Programa' : origin(card.source)}</small>
          {d.text}
          {children}
          {plan && <small>{typeof plan === 'string' ? plan : plan.text}</small>}
          {off && !d.reaction && <small>{check.reason}</small>}
          {free && <small>Overclock disponible</small>}
        </div>
        <footer>
          <button aria-label="Carta anterior" onClick={()=>step(-1)}>◀</button>
          <button className="btn--primary" disabled={plan ? typeof plan === 'string' : off} onClick={onChoose}>{plan ? 'Preparar' : 'Elegir'}</button>
          <button aria-label="Carta siguiente" onClick={()=>step(1)}>▶</button>
        </footer>
      </article>
    </dialog>
  );
}
