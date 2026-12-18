import { ActionArt, Cartridge } from '../../Cartridge';
import { catalog } from '../../../duelo/programs';
import { useRef } from 'react';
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
  onSelect,
  onInspect,
  onDrag,
  family,
  enlarge,
}: {
  duel: DuelState;
  enlarge: (c: CardInstance | null) => void;
  selectedUid: string | null;
  onSelect: (uid: string) => void;
  onInspect: (id: string) => void;
  onDrag: (uid: string) => void;
  family?: string;
}) {
  const cards = playableHand(duel.a);
  const start = useRef<number | null>(null);
  const sliding = useRef(false);
  return (
    <div
      className="rack"
      onPointerDown={(e) => {
        sliding.current = false;
        start.current = e.pointerType === 'touch' ? e.clientX : null;
      }}
      onPointerMove={(e) => {
        if (start.current === null || Math.abs(e.clientX - start.current) < 8) return;
        const uid = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest<HTMLElement>('[data-uid]')?.dataset.uid;
        const current = cards.find((c) => c.uid === uid);
        if (current) {
          sliding.current = true;
          enlarge(current);
        }
      }}
      onPointerUp={() => {
        start.current = null;
        enlarge(null);
      }}
      onPointerCancel={() => {
        start.current = null;
        enlarge(null);
      }}
    >
      {[false, true].map((core) => (
        <div className={core ? 'backups' : 'drawn'} key={String(core)}>
          {cards
            .filter((c) => (c.sourceModelId === 'core') === core)
            .map((c, i, list) => {
              const d = cardDef(c.cardId),
                check = canPlayCard(duel, c.uid);
              const free =
                duel.a.heat >= 80 &&
                duel.a.heat < 100 &&
                !duel.a.overclockUsed &&
                d.cost <= 2 &&
                check.reason?.startsWith('Falta energía');
              const off = !check.ok && !free;
              const angle = (i - (list.length - 1) / 2) * 1.6;
              return (
                <button
                  key={c.uid}
                  data-uid={c.uid}
                  data-card={d.id}
                  className={
                    'card-tile socket' +
                    (family && family === catalog[d.id]?.family ? ' linked' : '')
                  }
                  style={
                    {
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
                    onDrag(c.uid);
                    e.dataTransfer.setData('text/plain', c.uid);
                  }}
                  onDragEnd={() => onDrag('')}
                  aria-pressed={selectedUid === c.uid}
                  disabled={off && !d.reaction}
                  title={d.text + (off ? ' ' + check.reason : '')}
                  onPointerEnter={() => onInspect(d.id)}
                  onPointerLeave={() => onInspect('')}
                  onFocus={() => onInspect(d.id)}
                  onBlur={() => onInspect('')}
                  onClick={(e) => {
                    if (!sliding.current || e.detail === 0) onSelect(c.uid);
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
                          : check.reason?.startsWith('Falta energía')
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
