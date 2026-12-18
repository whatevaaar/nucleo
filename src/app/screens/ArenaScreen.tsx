import { Signal } from '../Signal';
import { guardSource, GUARD_REDUCTION } from '../../duelo/guard';
import { PixelArt } from '../PixelArt';
import { useMemo, useState } from 'react';
import type { Slot } from '../../shared';
import {
  applyInput,
  canPlayCard,
  cardDef,
  currentThreat,
  effectiveCost,
  legalReactions,
  legalTargets,
  playableHand,
  rivalById,
  type CardInstance,
  type DuelInput,
  type DuelState,
  type Fighter,
} from '../../duelo';
import { PIECE_MODELS } from '../../duelo';
import { Riko } from '../Riko';
import { stepInvalid } from '../../duelo/engine';
import { useGameActions, useGameStore } from '../GameStore';
import { prizes, primaryNucleo } from '../gameState';

const SLOT_LABEL: Record<Slot, string> = {
  head: 'Cabeza',
  torso: 'Torso',
  leftArm: 'Brazo izq.',
  rightArm: 'Brazo der.',
  legs: 'Piernas',
};
const SLOT_ORDER: Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

function origin(slot: Slot | 'core') {
  return slot === 'core' ? 'Núcleo' : SLOT_LABEL[slot];
}
const tags: Record<string, string> = {
  reaction: 'Reacción',
  guided: 'Guiado',
  mobility: 'Movilidad',
  dodgeable: 'Esquivable',
  melee: 'Cuerpo a cuerpo',
};
/** Banda de calor → clase de color (verde/ámbar/rojo/apagado). */
function heatBand(heat: number): string {
  if (heat >= 100) return 'heat--over';
  if (heat >= 70) return 'heat--danger';
  if (heat >= 40) return 'heat--warm';
  return 'heat--cool';
}

export function ArenaScreen() {
  const { state } = useGameStore();
  const actions = useGameActions();
  const nucleo = state.save ? primaryNucleo(state.save) : undefined;

  const duel = state.save?.arena;
  const rival = rivalById(duel?.b.botId ?? '');
  const rewardClaimed = state.save?.reward;
  const [leaving, askLeave] = useState(false);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<Slot | null>(null);
  const [keepUids, setKeepUids] = useState<string[]>([]);
  // --- Previsualización exacta (§4.2): applyInput sobre una copia, sin mutar ---
  const selectedCard = useMemo(() => {
    if (!duel || !selectedUid) return null;
    return playableHand(duel.a).find((c) => c.uid === selectedUid) ?? null;
  }, [duel, selectedUid]);

  const needsTarget = selectedCard ? !!cardDef(selectedCard.cardId).needsTarget : false;
  const selfTarget = selectedCard ? !!cardDef(selectedCard.cardId).selfTarget : false;

  const previewInput = useMemo<DuelInput | null>(() => {
    if (!duel || !selectedCard) return null;
    if (needsTarget && !selectedTarget) return null;
    return {
      kind: canPlayCard(duel, selectedCard.uid).ok ? 'play' : 'overclock',
      side: 'a',
      uid: selectedCard.uid,
      target: selectedTarget ?? undefined,
    };
  }, [duel, selectedCard, needsTarget, selectedTarget]);

  const preview = useMemo(() => {
    if (!duel || !previewInput) return null;
    const after = applyInput(duel, previewInput);
    return summarize(duel, after);
  }, [duel, previewInput]);

  const rewardChoices = state.save ? prizes(state.save).cards : [];
  if (!nucleo) return <p className="screen-note">Sin núcleo todavía.</p>;
  if (nucleo.stage !== 'hatched') {
    return (
      <section className="screen screen--left">
        <h2 className="screen-title">Arena</h2>
        <p className="screen-note">El núcleo aún no eclosiona. Vuelve a la Incubadora.</p>
      </section>
    );
  }
  if (!duel || !rival) return <p className="screen-note">Preparando el duelo…</p>;

  const guard = guardSource(duel);
  const finished = duel.phase === 'finished';
  const myTurn = duel.phase === 'playerAction';
  const reacting = duel.phase === 'reactionWindow';
  const closing = duel.phase === 'endRound';
  const threat = currentThreat(duel);
  const reactions = reacting ? legalReactions(duel) : [];

  const dispatch = (input: DuelInput) => {
    actions.dispatch({ type: 'move', input, now: Date.now() });
    setSelectedUid(null);
    setSelectedTarget(null);
  };

  const hitIndex = duel.log.map((e) => e.type).lastIndexOf('hit');
  const impact = duel.log[hitIndex]?.round === duel.round ? duel.log[hitIndex] : undefined;
  const confirmPlay = () => {
    if (previewInput) dispatch(previewInput);
  };

  const overclockReady = myTurn && !duel.a.overclockUsed && duel.a.heat >= 80 && duel.a.heat <= 99;

  return (
    <section className="screen arena">
      <details className="piles">
        <summary>
          Robo {duel.a.deck.length} · Cementerio {duel.a.discard.length} · Exilio{' '}
          {duel.a.exile?.length ?? 0} ▾
        </summary>
        El cementerio se baraja al faltar cartas. El exilio dura hasta el final del duelo.
        {[
          ['Robo (sin orden)', duel.a.deck],
          ['Cementerio', duel.a.discard],
          ['Exilio', duel.a.exile ?? []],
        ].map(([title, pile]) => (
          <p key={String(title)}>
            {String(title)} ·{' '}
            {(pile as CardInstance[])
              .map((c) => cardDef(c.cardId).name)
              .sort()
              .join(' · ') || '—'}
          </p>
        ))}
        Calor 40 / 70 / 90 → +10 / 25 / 40% de daño. Desde 90 pierdes 5 al cierre. A 100, fusión
        inmediata (−12 y apagado). {duel.a.fuse && 'Fusible listo.'}
      </details>
      <div className={'match' + (guard ? ' guarded' : '')}>
        <div className="hud">
          <FighterPanel
            fighter={duel.a}
            side="player"
            targetable={selfTarget && needsTarget ? legalTargets(duel, selectedUid ?? '') : []}
            onTarget={setSelectedTarget}
            selectedTarget={selfTarget ? selectedTarget : null}
          />
          <div className="round">
            RONDA {duel.round}
            <Signal
              duel={duel}
              onCall={(uid) => {
                dispatch({ kind: 'signal', side: 'a', uid });
                if (canPlayCard(applyInput(duel, { kind: 'signal', side: 'a', uid }), uid).ok)
                  setSelectedUid(uid);
              }}
            />
            {!finished && <button onClick={() => askLeave(!leaving)}>Salir</button>}
          </div>
          <FighterPanel
            fighter={duel.b}
            side="enemy"
            targetable={!selfTarget && needsTarget ? legalTargets(duel, selectedUid ?? '') : []}
            onTarget={setSelectedTarget}
            selectedTarget={!selfTarget ? selectedTarget : null}
          />
        </div>
        {leaving && !finished && (
          <div className="quit">
            ¿Abandonar este duelo?
            <button onClick={() => askLeave(false)}>Seguir</button>
            <button onClick={() => actions.dispatch({ type: 'leave', now: Date.now() })}>
              Abandonar
            </button>
          </div>
        )}
        <IntentionBanner duel={duel} threat={threat} />
        {guard && (
          <div className="guard-tip">
            <b>Cabeza protegida · −{GUARD_REDUCTION} al primer golpe de coste 2</b>
            <br />
            Daña{' '}
            {guard === 'legs'
              ? 'las piernas'
              : guard === 'leftArm'
                ? 'el brazo izquierdo'
                : 'el brazo derecho'}{' '}
            para marcar la cabeza. Pulso básico no cuenta.
          </div>
        )}
        <div className="ring">
          {[duel.a, duel.b].map((f, i) => (
            <div
              className={'fighter ' + (impact?.side === f.side ? 'swing' : impact ? 'recoil' : '')}
              key={f.botId + ':' + hitIndex}
            >
              {impact && impact.side !== f.side && impact.damage != null && (
                <b className="impact" key={duel.log.indexOf(impact)}>
                  −{impact.damage}
                </b>
              )}
              <Riko
                name={f.name}
                seed={i ? 0 : nucleo.seed}
                enemy={!!i}
                happy={finished && duel.winner === f.side}
                parts={{
                  head: f.pieces.head.modelId,
                  torso: f.pieces.torso.modelId,
                  legs: f.pieces.legs.modelId,
                  leftArm: f.pieces.leftArm.modelId,
                  rightArm: f.pieces.rightArm.modelId,
                }}
                damage={SLOT_ORDER.filter((s) => f.pieces[s].broken)}
              />
            </div>
          ))}
        </div>
      </div>
      {myTurn && selectedCard && (
        <div className="chosen">
          <PixelArt id={selectedCard.cardId} />
          {cardDef(selectedCard.cardId).name} · {cardDef(selectedCard.cardId).text}
          {needsTarget && !selectedTarget && (
            <button onClick={() => setSelectedUid(null)}>Cancelar</button>
          )}
        </div>
      )}
      {/* --- Objetivos enemigos (cuando la carta apunta al rival) --- */}
      {myTurn && needsTarget && selectedCard && (
        <TargetRow
          guard={selfTarget ? undefined : guard}
          fighter={selfTarget ? duel.a : duel.b}
          legal={legalTargets(duel, selectedCard.uid)}
          selected={selectedTarget}
          onPick={setSelectedTarget}
          label={`Objetivo de ${cardDef(selectedCard.cardId).name}`}
        />
      )}

      {/* --- Previsualización --- */}
      {preview && selectedCard && (
        <PreviewPanel
          card={selectedCard}
          cost={previewInput?.kind === 'overclock' ? 0 : effectiveCost(duel.a, selectedCard.cardId)}
          preview={preview}
          onConfirm={previewInput?.kind === 'overclock' ? undefined : confirmPlay}
          onCancel={() => {
            setSelectedUid(null);
            setSelectedTarget(null);
          }}
        />
      )}

      {/* --- Resultado + recompensa (§7: elegir 1 de 3) --- */}
      {finished && (
        <div className="arena-result card" role="status">
          <h3 className="card-title">
            {duel.draw
              ? 'Empate'
              : duel.winner === 'a'
                ? `¡${nucleo.name} gana!`
                : `${rival.name} gana`}
          </h3>
          <p className="screen-note">
            Ronda {duel.round} ·{' '}
            {SLOT_ORDER.filter((s) => duel.a.pieces[s].broken)
              .map((s) => duel.a.pieces[s].name)
              .join(', ') || 'Sin roturas'}{' '}
            {duel.signal?.used && (
              <span className="signal-report">
                {duel.a.name} respondió a tu señal con {cardDef(duel.signal.used).name}.
              </span>
            )}
            {duel.winner === 'b' && 'Repara gratis y vuelve a intentarlo.'}
          </p>

          {duel.winner === 'a' && !rewardClaimed && rewardChoices.length > 0 && (
            <div className="reward-pick">
              <p className="reward-label">Elige un programa para tu colección</p>
              <div className="reward-cards">
                {rewardChoices.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="reward-btn"
                    onClick={() => {
                      actions.dispatch({ type: 'claim', model: m.id, now: Date.now() });
                    }}
                  >
                    <PixelArt id={m.id} />
                    <strong>{m.name}</strong>
                    <span className="reward-cards-list">
                      {m.family} {m.rare ? '★' : ''} · {m.cost}⚡ · {m.text}
                    </span>
                  </button>
                ))}
              </div>
              <button
                onClick={() => actions.dispatch({ type: 'claim', model: 'skip', now: Date.now() })}
              >
                Omitir carta
              </button>
            </div>
          )}
          {rewardClaimed && (
            <p className="reward-done">
              ✓ {rewardClaimed === 'skip' ? 'Carta omitida' : 'Recompensa guardada'}{' '}
              {state.save?.bonusPart &&
                ' · Pieza extra: ' + PIECE_MODELS.find((m) => m.id === state.save?.bonusPart)?.name}
            </p>
          )}

          <div className="arena-actions">
            {(!rewardChoices.length || rewardClaimed || duel.winner !== 'a') && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  actions.dispatch({ type: 'mend', now: Date.now() });
                  actions.dispatch({ type: 'start', rival: rival.id, now: Date.now() });
                }}
              >
                {state.save?.damage?.length ? 'Reparar y volver a pelear' : 'Revancha'}
              </button>
            )}
            <button className="btn" onClick={() => actions.navigate('crianza')}>
              Al taller
            </button>
          </div>
        </div>
      )}

      {/* --- Reacción --- */}
      {reacting && (
        <ReactionBar
          duel={duel}
          reactions={reactions}
          onReact={(uid) => dispatch({ kind: 'react', side: 'a', uid })}
          onPass={() => dispatch({ kind: 'pass', side: 'a' })}
        />
      )}

      {/* --- Cierre de ronda: conservar ≤2 --- */}
      {closing && (
        <KeepBar
          hand={duel.a.hand}
          kept={keepUids}
          onToggle={(uid) =>
            setKeepUids((cur) =>
              cur.includes(uid)
                ? cur.filter((u) => u !== uid)
                : cur.length < 2
                  ? [...cur, uid]
                  : cur,
            )
          }
          onClose={() => {
            dispatch({ kind: 'keep', side: 'a', uids: keepUids });
            setKeepUids([]);
          }}
        />
      )}

      {/* --- Mano del jugador --- */}
      {myTurn && (
        <Hand
          duel={duel}
          selectedUid={selectedUid}
          onSelect={(uid) => {
            setSelectedUid(uid === selectedUid ? null : uid);
            setSelectedTarget(null);
          }}
        />
      )}

      {/* --- Controles --- */}
      {myTurn && (
        <div className="arena-controls">
          {overclockReady && preview && selectedCard && cardDef(selectedCard.cardId).cost <= 2 && (
            <button
              type="button"
              className="btn btn--overclock"
              onClick={() =>
                dispatch({
                  kind: 'overclock',
                  side: 'a',
                  uid: selectedCard.uid,
                  target: selectedTarget ?? undefined,
                })
              }
            >
              <PixelArt kind="icon" id="energy" /> Overclock ({cardDef(selectedCard.cardId).name}{' '}
              gratis, +15 calor)
            </button>
          )}
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => dispatch({ kind: 'pass', side: 'a' })}
          >
            Pasar turno ▸
          </button>
        </div>
      )}

      {/* --- Registro causal (última ronda) --- */}
      <LogPanel duel={duel} />
    </section>
  );
}

// ---------------------------------------------------------------------------
// Sub-componentes
// ---------------------------------------------------------------------------

function FighterPanel({
  fighter,
  side,

  targetable = [],
  onTarget,
  selectedTarget,
}: {
  fighter: Fighter;
  side: 'enemy' | 'player';

  targetable?: Slot[];
  onTarget?: (slot: Slot) => void;
  selectedTarget?: Slot | null;
}) {
  return (
    <div className={`fighter-panel fighter-panel--${side}`}>
      <div className="fighter-stage">
        <div className="fighter-meta">
          <div className="fighter-name">{fighter.name}</div>
          <Meters heat={fighter.heat} energy={fighter.energy} />
        </div>
      </div>
      <div className="piece-rows">
        {SLOT_ORDER.map((slot) => {
          const p = fighter.pieces[slot];
          const isTargetable = targetable.includes(slot);
          return (
            <button
              key={slot}
              type="button"
              className={`piece-row${p.broken ? ' piece-row--broken' : ''}${isTargetable ? ' piece-row--targetable' : ''}${selectedTarget === slot ? ' piece-row--selected' : ''}`}
              disabled={!isTargetable}
              onClick={() => isTargetable && onTarget?.(slot)}
            >
              <span className="piece-label">
                {slot === 'head' ? '◆ ' : ''}
                {SLOT_LABEL[slot]}
                {p.marked ? ' ⊙' : ''}
                {p.disabledTtl > 0 ? ' ⌁' : ''}
                {p.shield > 0 ? ` 🛡${p.shield}` : ''}
              </span>
              <span className="piece-hpbar">
                <span
                  className="piece-hpfill"
                  style={{ width: `${Math.max(0, (p.hp / p.maxHp) * 100)}%` }}
                />
                <span className="piece-hpnum">{p.broken ? 'ROTA' : `${p.hp}/${p.maxHp}`}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Meters({ heat, energy }: { heat: number; energy: number }) {
  return (
    <div className="meters">
      <div className="meter meter--heat" title={`Calor ${heat}`}>
        <span className="meter-label">
          <PixelArt kind="icon" id="heat" /> {heat}
        </span>
        <span className="meter-track">
          <span
            className={`meter-fill ${heatBand(heat)}`}
            style={{ width: `${Math.min(100, heat)}%` }}
          />
        </span>
      </div>
      <div className="meter meter--energy" title={`Energía ${energy}`}>
        <span className="meter-label">
          <PixelArt kind="icon" id="energy" />
        </span>
        <span className="energy-pips">
          {Array.from({ length: Math.max(3, energy) }, (_, i) => (
            <span key={i} className={`pip${i < energy ? ' pip--on' : ''}`} />
          ))}
        </span>
      </div>
    </div>
  );
}

function IntentionBanner({
  duel,
  threat,
}: {
  duel: DuelState;
  threat: ReturnType<typeof currentThreat>;
}) {
  const intention = duel.intention;
  if (duel.phase === 'finished' || duel.phase === 'endRound') return null;
  if (duel.phase === 'reactionWindow' && threat) {
    const def = cardDef(threat.cardId);
    return (
      <div className="intention-banner intention-banner--threat">
        <span className="intention-icon">⚠</span>
        <span className="intention-text">
          <strong>
            {origin(threat.source)} · {def.name}
          </strong>{' '}
          → {SLOT_LABEL[threat.target ?? 'head']}{' '}
          {threat.predictedDamage != null && '· ' + threat.predictedDamage + ' daño'}
          {def.tags.length > 0 && (
            <em className="tags"> [{def.tags.map((t) => tags[t]).join(', ')}]</em>
          )}
        </span>
      </div>
    );
  }
  if (!intention || intention.steps.length === 0) {
    return <div className="intention-banner intention-banner--calm">El rival no prepara nada.</div>;
  }
  return (
    <div className="intention-banner">
      <span className="intention-icon">◎</span>
      <span className="intention-text">
        {duel.b.pieces.head.shield > 0 && (
          <strong>Escudo en cabeza +{duel.b.pieces.head.shield} · </strong>
        )}
        Rival prepara:{' '}
        {intention.steps.map((s, i) => {
          const def = cardDef(s.cardId);
          return (
            <span key={i} className="intention-step">
              {origin(s.source)} · {def.name} → {SLOT_LABEL[s.target ?? 'head']}{' '}
              {s.predictedDamage != null && '(' + s.predictedDamage + ')'}{' '}
              {stepInvalid(duel, s) && <strong>Cancelado · {stepInvalid(duel, s)}</strong>}
              {i < intention.steps.length - 1 ? ', ' : ''}
            </span>
          );
        })}
      </span>
    </div>
  );
}

function TargetRow({
  guard,
  fighter,
  legal,
  selected,
  onPick,
  label,
}: {
  fighter: Fighter;
  guard?: Slot;
  legal: Slot[];
  selected: Slot | null;
  onPick: (slot: Slot) => void;
  label: string;
}) {
  return (
    <div className="target-row card">
      <span className="target-label">{label}</span>
      <div className="target-buttons">
        {SLOT_ORDER.filter((s) => legal.includes(s)).map((slot) => {
          const p = fighter.pieces[slot];
          return (
            <button
              key={slot}
              type="button"
              className={`target-btn${guard === slot ? ' opening' : ''}${selected === slot ? ' target-btn--active' : ''}`}
              onClick={() => onPick(slot)}
            >
              {SLOT_LABEL[slot]} <span className="target-hp">{p.hp}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PreviewPanel({
  card,
  cost,
  preview,
  onConfirm,
  onCancel,
}: {
  card: CardInstance;
  cost: number;
  preview: PreviewSummary;
  onConfirm?: () => void;
  onCancel: () => void;
}) {
  const def = cardDef(card.cardId);
  return (
    <div className="preview-panel card">
      <div className="preview-head">
        <strong>{def.name}</strong>
        <span className="preview-cost">coste {cost}</span>
      </div>
      <ul className="preview-list">
        {preview.lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
        {preview.lines.length === 0 && <li>Sin cambios previstos.</li>}
      </ul>
      <div className="arena-actions">
        {onConfirm ? (
          <button type="button" className="btn btn--primary" onClick={onConfirm}>
            Confirmar
          </button>
        ) : (
          <strong>Solo con Overclock</strong>
        )}
        <button type="button" className="btn" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

function shortEffect(def: ReturnType<typeof cardDef>) {
  const e = def.effect;
  if ('family' in def) return def.exhaust ? 'Exiliar' : 'Programa';
  if (e?.damage) return e.conditional ? 'Daño base ' + e.damage : 'Daño ' + e.damage;
  if (e?.shield) return 'Escudo ' + e.shield.amount;
  if (e?.selfCool) return 'Calor −' + e.selfCool;
  if (e?.energyGain) return 'Energía +' + e.energyGain;
  if (e?.draw) return 'Roba ' + e.draw;
  if (e?.mark) return 'Marca';
  if (e?.immobilize) return 'Inmoviliza';
  if (e?.disableComponent) return 'Desactiva';
  return 'Reacción';
}

function Hand({
  duel,
  selectedUid,
  onSelect,
}: {
  duel: DuelState;
  selectedUid: string | null;
  onSelect: (uid: string) => void;
}) {
  const cards = playableHand(duel.a);
  return (
    <div className="hand">
      <div className="hand-label">Tu mano</div>
      <div className="hand-cards">
        {cards.map((inst) => {
          const def = cardDef(inst.cardId);
          const check = canPlayCard(duel, inst.uid);
          const free =
            duel.a.heat >= 80 &&
            duel.a.heat < 100 &&
            !duel.a.overclockUsed &&
            def.cost <= 2 &&
            check.reason?.startsWith('Falta energía');
          const cost = effectiveCost(duel.a, inst.cardId);
          const isCore = inst.sourceModelId === 'core';
          return (
            <button
              key={inst.uid}
              type="button"
              className={`card-tile${selectedUid === inst.uid ? ' card-tile--active' : ''}${check.ok ? '' : ' card-tile--disabled'}${isCore ? ' card-tile--core' : ''}`}
              data-type={
                isCore
                  ? 'core'
                  : def.tags.includes('reaction')
                    ? 'reaction'
                    : def.effect?.damage
                      ? 'attack'
                      : 'support'
              }
              aria-pressed={selectedUid === inst.uid}
              disabled={!check.ok && !free}
              title={check.ok ? def.text : check.reason}
              onClick={() => onSelect(inst.uid)}
            >
              <span className="card-cost">{cost}</span>
              {duel.signal?.uid === inst.uid && <span className="from-signal">Señal</span>}
              <span className="card-name">{def.name}</span>
              <span className="card-tags">
                <span>{inst.sourceModelId === 'program' ? 'Programa' : origin(inst.source)}</span>{' '}
                <span className="traits">{def.tags.map((t) => tags[t]).join(' · ')}</span>
              </span>
              <span className="emblem" aria-hidden="true">
                <PixelArt id={def.id} />
              </span>
              <span className="card-text">{def.text}</span>
              {check.ok ? (
                <span className="quick-effect">{shortEffect(def)}</span>
              ) : (
                <span className="card-reason">{free ? 'Overclock' : check.reason}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ReactionBar({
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
      <span className="reaction-label">¿Reaccionar? (energía {duel.a.energy})</span>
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
              <PixelArt id={def.id} />
              {def.name} ({effectiveCost(duel.a, inst.cardId)})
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

function KeepBar({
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
              <PixelArt id={def.id} />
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

function LogPanel({ duel }: { duel: DuelState }) {
  const recent = duel.log.filter((e) => e.text).slice(-8);
  return (
    <div className="log-panel">
      <div className="log-label">Ronda {duel.round}</div>
      <ul className="log-list">
        {recent.map((e, i) => (
          <li key={i} className={`log-line log-line--${e.side}`}>
            {e.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Previsualización: diff de estados (exacto, sin mutar)
// ---------------------------------------------------------------------------

interface PreviewSummary {
  lines: string[];
}

function summarize(before: DuelState, after: DuelState): PreviewSummary {
  const lines: string[] = [];
  const sides: Array<['a' | 'b', string]> = [
    ['b', 'rival'],
    ['a', 'tu bot'],
  ];
  for (const [side, label] of sides) {
    for (const slot of SLOT_ORDER) {
      const b = before[side].pieces[slot];
      const a = after[side].pieces[slot];
      if (a.hp < b.hp) {
        lines.push(
          `${SLOT_LABEL[slot]} de ${label}: −${b.hp - a.hp}${a.broken && !b.broken ? ' (ROTA)' : ''}`,
        );
      }
      if (a.shield < b.shield)
        lines.push('Escudo −' + (b.shield - a.shield) + ' en ' + SLOT_LABEL[slot]);
      if (a.disabledTtl > b.disabledTtl) lines.push(SLOT_LABEL[slot] + ' sin conexión');
      if (a.shield > b.shield)
        lines.push(`Escudo +${a.shield - b.shield} en ${SLOT_LABEL[slot]} de ${label}`);
      if (
        !b.marked &&
        a.marked &&
        !(
          side === 'b' &&
          after.log.slice(before.log.length).some((e) => e.type === 'guard' && e.side === 'a')
        )
      )
        lines.push(`Marca en ${SLOT_LABEL[slot]} de ${label}`);
    }
  }
  for (const step of before.intention?.steps ?? []) {
    if (!stepInvalid(before, step) && stepInvalid(after, step))
      lines.push('Cancela ' + cardDef(step.cardId).name);
  }
  for (const event of after.log.slice(before.log.length))
    if (event.type === 'guard' && event.text) lines.push(event.text);
  if (after.b.heat !== before.b.heat)
    lines.push('Calor rival ' + before.b.heat + ' → ' + after.b.heat);
  if (after.b.overheatedThisRound && !before.b.overheatedThisRound) lines.push('Apagado rival');
  const dh = after.a.heat - before.a.heat;
  if (after.a.overheatedThisRound && !before.a.overheatedThisRound)
    lines.push('Fusión: −12 a la cabeza y pierdes tus reacciones');
  if (dh !== 0) lines.push(`Tu calor ${dh > 0 ? '+' : ''}${dh} (→ ${after.a.heat})`);
  const de = after.a.energy - before.a.energy;
  if (de !== 0) lines.push(`Energía ${de > 0 ? '+' : ''}${de}`);
  return { lines };
}
