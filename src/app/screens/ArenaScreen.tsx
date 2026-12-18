// ArenaScreen — Arena de combate por CARTAS (NUCLEO_PLAN §4 + §6 "La arena
// cuenta qué ocurrió"). Construye un duelo (duelo/) con la identidad del núcleo y
// un rival, y presenta: bots enfrentados, HP por pieza, calor/energía, la INTENCIÓN
// del rival, la mano con costes/etiquetas, previsualización exacta del daño y las
// ventanas de reacción. Determinista: toda acción pasa por applyInput.

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Slot } from '../../shared';
import {
  applyInput,
  canPlayCard,
  cardDef,
  createDuel,
  currentThreat,
  effectiveCost,
  legalReactions,
  legalTargets,
  playableHand,
  CHATARRA_NOVATA,
  LEAGUE_RIVALS,
  STARTER_PLAYER,
  type CardInstance,
  type DuelInput,
  type DuelState,
  type Fighter,
  type Loadout,
  type RivalDef,
} from '../../duelo';
import { PIECE_MODELS } from '../../duelo';
import { drawBot } from '../../render';
import { displayBot, fighterHp } from '../dueloDisplay';
import { useGameActions, useGameStore } from '../GameStore';
import { ownedModels, playerLoadout, primaryNucleo } from '../gameState';

const SLOT_LABEL: Record<Slot, string> = {
  head: 'Cabeza',
  torso: 'Torso',
  leftArm: 'Brazo izq.',
  rightArm: 'Brazo der.',
  legs: 'Piernas',
};
const SLOT_ORDER: Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Hash estable de un string → entero de 32 bits (para seeds de identidad rival). */
function hashId(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Banda de calor → clase de color (verde/ámbar/rojo/apagado). */
function heatBand(heat: number): string {
  if (heat >= 100) return 'heat--over';
  if (heat >= 80) return 'heat--danger';
  if (heat >= 50) return 'heat--warm';
  return 'heat--cool';
}

export function ArenaScreen() {
  const { state } = useGameStore();
  const actions = useGameActions();
  const nucleo = state.save ? primaryNucleo(state.save) : undefined;

  const [rival, setRival] = useState<RivalDef>(CHATARRA_NOVATA);
  const [duel, setDuel] = useState<DuelState | null>(null);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<Slot | null>(null);
  const [keepUids, setKeepUids] = useState<string[]>([]);
  const [matchKey, setMatchKey] = useState(0);
  const [rewardClaimed, setRewardClaimed] = useState(false);

  // Armado real del jugador desde el save (editado en el Taller); STARTER si falta.
  const myLoadout: Loadout = useMemo(
    () => (state.save ? playerLoadout(state.save) : STARTER_PLAYER),
    [state.save],
  );
  const rivalLoadout: Loadout = rival.models;
  const playerSeed = (nucleo?.seed ?? 1) >>> 0;
  const rivalSeed = hashId(rival.id);

  // Crea (o recrea) el duelo cuando cambia el rival o se pide revancha.
  useEffect(() => {
    if (!nucleo) return;
    const seed = (playerSeed ^ hashId(rival.id) ^ (matchKey * 0x9e3779b1)) >>> 0;
    setDuel(
      createDuel({
        seed,
        sideA: { botId: 'player', nucleoId: nucleo.id, name: nucleo.name, models: myLoadout },
        sideB: { botId: rival.id, nucleoId: rival.id, name: rival.name, models: rivalLoadout },
        pattern: rival.pattern,
      }),
    );
    setSelectedUid(null);
    setSelectedTarget(null);
    setKeepUids([]);
    setRewardClaimed(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rival, matchKey, nucleo?.id]);

  // --- Dibujo de los dos bots enfrentados -----------------------------------
  const enemyCanvas = useRef<HTMLCanvasElement>(null);
  const playerCanvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!duel || !nucleo) return;
    const enemy = displayBot(rivalLoadout, rivalSeed, { botId: rival.id, nucleoId: rival.id, name: rival.name }, fighterHp(duel.b));
    const player = displayBot(myLoadout, playerSeed, { botId: 'player', nucleoId: nucleo.id, name: nucleo.name }, fighterHp(duel.a));
    const paint = (canvas: HTMLCanvasElement | null, bot: typeof enemy, flip: boolean) => {
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const pad = canvas.width * 0.06;
      drawBot(ctx, bot, {
        bounds: { x: pad, y: pad, width: canvas.width - pad * 2, height: canvas.height - pad * 2 },
        flip,
      });
    };
    paint(enemyCanvas.current, enemy, true);
    paint(playerCanvas.current, player, false);
  }, [duel, nucleo, rival, rivalSeed, playerSeed, rivalLoadout, myLoadout]);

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
    return { kind: 'play', side: 'a', uid: selectedCard.uid, target: selectedTarget ?? undefined };
  }, [duel, selectedCard, needsTarget, selectedTarget]);

  const preview = useMemo(() => {
    if (!duel || !previewInput) return null;
    const after = applyInput(duel, previewInput);
    return summarize(duel, after);
  }, [duel, previewInput]);

  // Recompensas: hasta 3 modelos aún no poseídos (orden estable del catálogo).
  const rewardChoices = useMemo(() => {
    if (!state.save) return [];
    const owned = new Set(ownedModels(state.save));
    return PIECE_MODELS.filter((m) => !owned.has(m.id)).slice(0, 3);
  }, [state.save]);

  if (!nucleo) return <p className="screen-note">Sin núcleo todavía.</p>;
  if (nucleo.stage !== 'hatched') {
    return (
      <section className="screen screen--left">
        <h2 className="screen-title">Arena</h2>
        <p className="screen-note">El núcleo aún no eclosiona. Vuelve a la Incubadora.</p>
      </section>
    );
  }
  if (!duel) return <p className="screen-note">Preparando el duelo…</p>;

  const finished = duel.phase === 'finished';
  const myTurn = duel.phase === 'playerAction';
  const reacting = duel.phase === 'reactionWindow';
  const closing = duel.phase === 'endRound';
  const threat = currentThreat(duel);
  const reactions = reacting ? legalReactions(duel) : [];

  const dispatch = (input: DuelInput) => {
    setDuel((d) => (d ? applyInput(d, input) : d));
    setSelectedUid(null);
    setSelectedTarget(null);
  };

  const confirmPlay = () => {
    if (previewInput) dispatch(previewInput);
  };

  const overclockReady =
    myTurn && !duel.a.overclockUsed && duel.a.heat >= 80 && duel.a.heat <= 99;

  return (
    <section className="screen arena">
      <div className="arena-top">
        <h2 className="screen-title">Arena · Liga de barrio</h2>
        <div className="arena-rival-pick">
          {LEAGUE_RIVALS.map((r) => (
            <button
              key={r.id}
              type="button"
              className={r.id === rival.id ? 'chip chip--active' : 'chip'}
              onClick={() => setRival(r)}
            >
              {r.name}
            </button>
          ))}
        </div>
      </div>

      {/* --- Rival (arriba, encarado) --- */}
      <FighterPanel
        fighter={duel.b}
        side="enemy"
        canvasRef={enemyCanvas}
        teaches={rival.teaches}
      />

      {/* --- Intención / amenaza --- */}
      <IntentionBanner duel={duel} threat={threat} />

      {/* --- Jugador (abajo) --- */}
      <FighterPanel
        fighter={duel.a}
        side="player"
        canvasRef={playerCanvas}
        targetable={selfTarget && needsTarget ? legalTargets(duel, selectedUid ?? '') : []}
        onTarget={(slot) => setSelectedTarget(slot)}
        selectedTarget={selfTarget ? selectedTarget : null}
      />

      {/* --- Objetivos enemigos (cuando la carta apunta al rival) --- */}
      {myTurn && needsTarget && !selfTarget && selectedCard && (
        <TargetRow
          fighter={duel.b}
          legal={legalTargets(duel, selectedCard.uid)}
          selected={selectedTarget}
          onPick={setSelectedTarget}
          label={`Objetivo de ${cardDef(selectedCard.cardId).name}`}
        />
      )}

      {/* --- Previsualización --- */}
      {preview && selectedCard && (
        <PreviewPanel card={selectedCard} preview={preview} onConfirm={confirmPlay} onCancel={() => { setSelectedUid(null); setSelectedTarget(null); }} />
      )}

      {/* --- Resultado + recompensa (§7: elegir 1 de 3) --- */}
      {finished && (
        <div className="arena-result card" role="status">
          <h3 className="card-title">
            {duel.draw ? 'Empate' : duel.winner === 'a' ? `¡${nucleo.name} gana!` : `${rival.name} gana`}
          </h3>
          <p className="screen-note">
            Ronda {duel.round}.{' '}
            {duel.winner === 'b' && 'Repara gratis y vuelve a intentarlo.'}
          </p>

          {duel.winner === 'a' && !rewardClaimed && rewardChoices.length > 0 && (
            <div className="reward-pick">
              <p className="reward-label">Elige una recompensa:</p>
              <div className="reward-cards">
                {rewardChoices.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="reward-btn"
                    onClick={() => { actions.unlockModel(m.id); setRewardClaimed(true); }}
                  >
                    <strong>{m.name}</strong>
                    <span className="reward-cards-list">{m.cards.map((c) => c).join(' · ')}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {rewardClaimed && <p className="reward-done">✓ Pieza añadida a tu taller.</p>}

          <div className="arena-actions">
            <button type="button" className="btn btn--primary" onClick={() => setMatchKey((k) => k + 1)}>
              Revancha
            </button>
            <button type="button" className="btn" onClick={() => actions.navigate('taller')}>
              Al taller
            </button>
          </div>
        </div>
      )}

      {/* --- Reacción --- */}
      {reacting && (
        <ReactionBar duel={duel} reactions={reactions} onReact={(uid) => dispatch({ kind: 'react', side: 'a', uid })} onPass={() => dispatch({ kind: 'pass', side: 'a' })} />
      )}

      {/* --- Cierre de ronda: conservar ≤2 --- */}
      {closing && (
        <KeepBar
          hand={duel.a.hand}
          kept={keepUids}
          onToggle={(uid) =>
            setKeepUids((cur) => (cur.includes(uid) ? cur.filter((u) => u !== uid) : cur.length < 2 ? [...cur, uid] : cur))
          }
          onClose={() => { dispatch({ kind: 'keep', side: 'a', uids: keepUids }); setKeepUids([]); }}
        />
      )}

      {/* --- Mano del jugador --- */}
      {myTurn && (
        <Hand
          duel={duel}
          selectedUid={selectedUid}
          onSelect={(uid) => { setSelectedUid(uid); setSelectedTarget(null); }}
        />
      )}

      {/* --- Controles --- */}
      {myTurn && (
        <div className="arena-controls">
          {overclockReady && selectedCard && cardDef(selectedCard.cardId).cost <= 2 && (
            <button
              type="button"
              className="btn btn--overclock"
              onClick={() => dispatch({ kind: 'overclock', side: 'a', uid: selectedCard.uid, target: selectedTarget ?? undefined })}
            >
              ⚡ Overclock ({cardDef(selectedCard.cardId).name} gratis)
            </button>
          )}
          <button type="button" className="btn btn--primary" onClick={() => dispatch({ kind: 'pass', side: 'a' })}>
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
  canvasRef,
  teaches,
  targetable = [],
  onTarget,
  selectedTarget,
}: {
  fighter: Fighter;
  side: 'enemy' | 'player';
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  teaches?: string;
  targetable?: Slot[];
  onTarget?: (slot: Slot) => void;
  selectedTarget?: Slot | null;
}) {
  return (
    <div className={`fighter-panel fighter-panel--${side}`}>
      <div className="fighter-stage">
        <canvas ref={canvasRef} className="fighter-canvas" width={200} height={200} aria-label={`${fighter.name}`} />
        <div className="fighter-meta">
          <div className="fighter-name">{fighter.name}</div>
          <Meters heat={fighter.heat} energy={fighter.energy} />
          {teaches && <p className="fighter-teaches">{teaches}</p>}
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
                {slot === 'head' ? '◆ ' : ''}{SLOT_LABEL[slot]}
                {p.marked ? ' ⊙' : ''}
                {p.disabledTtl > 0 ? ' ⌁' : ''}
                {p.shield > 0 ? ` 🛡${p.shield}` : ''}
              </span>
              <span className="piece-hpbar">
                <span className="piece-hpfill" style={{ width: `${Math.max(0, (p.hp / p.maxHp) * 100)}%` }} />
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
        <span className="meter-label">🔥 {heat}</span>
        <span className="meter-track">
          <span className={`meter-fill ${heatBand(heat)}`} style={{ width: `${Math.min(100, heat)}%` }} />
        </span>
      </div>
      <div className="meter meter--energy" title={`Energía ${energy}`}>
        <span className="meter-label">⚡</span>
        <span className="energy-pips">
          {Array.from({ length: Math.max(3, energy) }, (_, i) => (
            <span key={i} className={`pip${i < energy ? ' pip--on' : ''}`} />
          ))}
        </span>
      </div>
    </div>
  );
}

function IntentionBanner({ duel, threat }: { duel: DuelState; threat: ReturnType<typeof currentThreat> }) {
  const intention = duel.intention;
  if (duel.phase === 'finished') return null;
  if (duel.phase === 'reactionWindow' && threat) {
    const def = cardDef(threat.cardId);
    return (
      <div className="intention-banner intention-banner--threat">
        <span className="intention-icon">⚠</span>
        <span className="intention-text">
          <strong>{def.name}</strong> → {SLOT_LABEL[threat.target ?? 'head']} · {threat.predictedDamage} daño
          {def.tags.length > 0 && <em className="tags"> [{def.tags.join(', ')}]</em>}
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
        Rival prepara:{' '}
        {intention.steps.map((s, i) => {
          const def = cardDef(s.cardId);
          return (
            <span key={i} className="intention-step">
              {def.name} → {SLOT_LABEL[s.target ?? 'head']} ({s.predictedDamage})
              {i < intention.steps.length - 1 ? ', ' : ''}
            </span>
          );
        })}
      </span>
    </div>
  );
}

function TargetRow({
  fighter,
  legal,
  selected,
  onPick,
  label,
}: {
  fighter: Fighter;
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
              className={`target-btn${selected === slot ? ' target-btn--active' : ''}`}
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
  preview,
  onConfirm,
  onCancel,
}: {
  card: CardInstance;
  preview: PreviewSummary;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const def = cardDef(card.cardId);
  return (
    <div className="preview-panel card">
      <div className="preview-head">
        <strong>{def.name}</strong>
        <span className="preview-cost">coste {def.cost}</span>
      </div>
      <ul className="preview-list">
        {preview.lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
        {preview.lines.length === 0 && <li>Sin cambios previstos.</li>}
      </ul>
      <div className="arena-actions">
        <button type="button" className="btn btn--primary" onClick={onConfirm}>
          Confirmar
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

function Hand({ duel, selectedUid, onSelect }: { duel: DuelState; selectedUid: string | null; onSelect: (uid: string) => void }) {
  const cards = playableHand(duel.a);
  return (
    <div className="hand">
      <div className="hand-label">Tu mano</div>
      <div className="hand-cards">
        {cards.map((inst) => {
          const def = cardDef(inst.cardId);
          const check = canPlayCard(duel, inst.uid);
          const cost = effectiveCost(duel.a, inst.cardId);
          const isCore = inst.source === 'core';
          return (
            <button
              key={inst.uid}
              type="button"
              className={`card-tile${selectedUid === inst.uid ? ' card-tile--active' : ''}${check.ok ? '' : ' card-tile--disabled'}${isCore ? ' card-tile--core' : ''}`}
              disabled={!check.ok}
              title={check.ok ? def.text : check.reason}
              onClick={() => onSelect(inst.uid)}
            >
              <span className="card-cost">{cost}</span>
              <span className="card-name">{def.name}</span>
              <span className="card-tags">{def.tags.length ? def.tags.join('·') : isCore ? 'núcleo' : '—'}</span>
              <span className="card-text">{def.text}</span>
              {!check.ok && <span className="card-reason">{check.reason}</span>}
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
            <button key={inst.uid} type="button" className="btn btn--react" onClick={() => onReact(inst.uid)} title={def.text}>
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
  const recent = duel.log.filter((e) => e.round === duel.round && e.text).slice(-6);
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
        lines.push(`${SLOT_LABEL[slot]} de ${label}: −${b.hp - a.hp}${a.broken && !b.broken ? ' (ROTA)' : ''}`);
      }
      if (a.shield > b.shield) lines.push(`Escudo +${a.shield - b.shield} en ${SLOT_LABEL[slot]} de ${label}`);
      if (!b.marked && a.marked) lines.push(`Marca en ${SLOT_LABEL[slot]} de ${label}`);
    }
  }
  const dh = after.a.heat - before.a.heat;
  if (dh !== 0) lines.push(`Tu calor ${dh > 0 ? '+' : ''}${dh} (→ ${after.a.heat})`);
  const de = after.a.energy - before.a.energy;
  if (de !== 0) lines.push(`Energía ${de > 0 ? '+' : ''}${de}`);
  return { lines };
}
