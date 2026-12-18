import { reactionHint } from '../ReactionHint';
import { ActionArt, Cartridge, expression } from '../Cartridge';
import { catalog } from '../../duelo/programs';
import { useRef, useLayoutEffect } from 'react';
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
export function ArenaScreen() {
  const { state, saving } = useGameStore();
  const actions = useGameActions();
  const nucleo = state.save ? primaryNucleo(state.save) : undefined;

  const duel = state.save?.arena;
  const rival = rivalById(duel?.b.botId ?? '');
  const rewardClaimed = state.save?.reward;
  const [fast, speed] = useState(false);
  const [boost, setBoost] = useState(false);
  const [inspect, look] = useState('');
  const [magnified, enlarge] = useState<CardInstance | null>(null);
  const [motion, animate] = useState({ n: 0, id: '', type: '' });
  const dragged = useRef('');
  const [leaving, askLeave] = useState(false);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<Slot | null>(null);
  const [keepUids, setKeepUids] = useState<string[]>([]);
  // --- Previsualización exacta (§4.2): applyInput sobre una copia, sin mutar ---
  const selectedCard = useMemo(() => {
    if (!duel || !selectedUid) return null;
    return playableHand(duel.a).find((c) => c.uid === selectedUid) ?? null;
  }, [duel, selectedUid]);

  const reaction = !!selectedCard && !!cardDef(selectedCard.cardId).reaction;
  const advice = useMemo(
    () => (duel && selectedCard && reaction ? reactionHint(duel, selectedCard) : null),
    [duel, selectedCard, reaction],
  );
  const needsTarget = selectedCard ? !!cardDef(selectedCard.cardId).needsTarget : false;
  const selfTarget = selectedCard ? !!cardDef(selectedCard.cardId).selfTarget : false;

  const previewInput = useMemo<DuelInput | null>(() => {
    if (!duel || !selectedCard || reaction) return null;
    if (needsTarget && !selectedTarget) return null;
    return {
      kind: !boost && canPlayCard(duel, selectedCard.uid).ok ? 'play' : 'overclock',
      side: 'a',
      uid: selectedCard.uid,
      target: selectedTarget ?? undefined,
    };
  }, [duel, selectedCard, needsTarget, selectedTarget, boost, reaction]);

  const preview = useMemo(() => {
    if (!duel || !previewInput) return null;
    const after = applyInput(duel, previewInput);
    return { ...summarize(duel, after), after };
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
    const id = selectedCard?.cardId;
    const next = input === previewInput && preview ? preview.after : applyInput(duel, input);
    const shuffled = next.a.deck.length > duel.a.deck.length && duel.a.discard.length > 0;
    const broken = SLOT_ORDER.some((k) =>
      (['a', 'b'] as const).some(
        (side) => !duel[side].pieces[k].broken && next[side].pieces[k].broken,
      ),
    );
    animate((m) => ({
      n: m.n + 1,
      id: id || '',
      type: broken
        ? 'break'
        : shuffled
          ? 'shuffle'
          : input.kind === 'keep'
            ? 'discard'
            : id && cardDef(id).exhaust
              ? 'vanish'
              : id
                ? 'launch'
                : '',
    }));
    setBoost(false);
    look('');
    enlarge(null);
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

  const choose = (uid: string, target: Slot | null = null) => {
    setBoost(false);
    setSelectedUid(uid === selectedUid && !target ? null : uid);
    setSelectedTarget(target);
  };
  const legal = selectedCard ? legalTargets(duel, selectedCard.uid) : [];
  const forecast = preview?.after;
  const predictions: Partial<Record<Slot, number>> = {};
  if (selectedCard && needsTarget && !selfTarget && cardDef(selectedCard.cardId).effect?.damage) {
    for (const target of legal) {
      const next = applyInput(duel, {
        kind: boost || !canPlayCard(duel, selectedCard.uid).ok ? 'overclock' : 'play',
        uid: selectedCard.uid,
        side: 'a',
        target,
      });
      predictions[target] = duel.b.pieces[target].hp - next.b.pieces[target].hp;
    }
  }
  const incoming: Partial<Record<Slot, number>> = {};
  for (const step of duel.intention?.steps ?? []) {
    if (step.target && step.predictedDamage && !stepInvalid(duel, step) && myTurn)
      incoming[step.target] = (incoming[step.target] ?? 0) + step.predictedDamage;
  }
  const alert =
    duel.a.overheatedThisRound ||
    (forecast?.a.heat ?? duel.a.heat) >= 90 ||
    SLOT_ORDER.some((k) => (incoming[k] ?? 0) > 0 && (incoming[k] ?? 0) >= duel.a.pieces[k].hp);
  const combo = selectedCard && catalog[selectedCard.cardId]?.family;
  const mood =
    finished && duel.winner === 'a'
      ? 'joy'
      : alert
        ? 'alert'
        : combo &&
            duel.a.hand.some((c) => c.uid !== selectedUid && catalog[c.cardId]?.family === combo)
          ? 'joy'
          : selectedCard || inspect
            ? 'look'
            : null;
  const drop = (side: string, k: Slot) => {
    const uid = dragged.current,
      c = playableHand(duel.a).find((x) => x.uid === uid);
    if (
      c &&
      !!cardDef(c.cardId).selfTarget === (side === 'player') &&
      legalTargets(duel, uid).includes(k)
    )
      choose(uid, k);
    dragged.current = '';
  };
  return (
    <section className={'screen arena console' + (fast ? ' fast' : '')}>
      {selectedTarget && selectedCard && <AimLine key={selectedCard.uid + selectedTarget} />}
      {magnified && (
        <div className="lens">
          <span>
            <Cartridge
              id={magnified.cardId}
              source={origin(magnified.source)}
              cost={effectiveCost(duel.a, magnified.cardId)}
            />
          </span>
          {cardDef(magnified.cardId).text}
        </div>
      )}
      <div className="rail">
        <button
          onClick={() => speed(!fast)}
          aria-label="Animaciones rápidas"
          title="Velocidad de animación"
          aria-pressed={fast}
        >
          {fast ? '2×' : '1×'}
        </button>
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
          <LogPanel duel={duel} />
        </details>
        <span>R{duel.round}</span>
        <Signal
          remembered={nucleo.life?.keepsakes?.battle?.assist}
          duel={duel}
          onCall={(uid) => {
            dispatch({ kind: 'signal', side: 'a', uid });
            if (canPlayCard(applyInput(duel, { kind: 'signal', side: 'a', uid }), uid).ok)
              setSelectedUid(uid);
          }}
        />
        {!finished && <button onClick={() => askLeave(!leaving)}>Salir</button>}
      </div>
      <div className={'match' + (guard ? ' guarded' : '')}>
        <div className="hud">
          {(['a', 'b'] as const).map((side) => (
            <FighterPanel
              key={side}
              fighter={duel[side]}
              side={side === 'a' ? 'player' : 'enemy'}
              after={forecast?.[side]}
              incoming={side === 'a' ? incoming : {}}
              projections={side === 'b' ? predictions : {}}
              guard={side === 'b' ? guard : undefined}
              drop={drop}
              targetable={(side === 'a') === selfTarget ? legal : []}
              onTarget={setSelectedTarget}
              selectedTarget={(side === 'a') === selfTarget ? selectedTarget : null}
            />
          ))}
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
        <div className={alert ? 'ring danger' : 'ring'}>
          {guard && (
            <span className="guard-tip">
              Golpea {SLOT_LABEL[guard]} para abrir la guardia · Cabeza −{GUARD_REDUCTION} al primer
              golpe de coste 2
            </span>
          )}
          {motion.type && (
            <span key={motion.n} className={'motion ' + motion.type}>
              {motion.type === 'break'
                ? '✦ ROTURA ✦'
                : motion.type === 'shuffle'
                  ? '↻ Barajar'
                  : motion.type === 'discard'
                    ? '↗ Cementerio'
                    : motion.id && <ActionArt id={motion.id} />}
            </span>
          )}
          {[duel.a, duel.b].map((f, i) => (
            <div
              className={
                'fighter ' +
                (legal.length && !!i !== selfTarget ? 'aim ' : '') +
                (impact?.side === f.side ? 'swing' : impact ? 'recoil' : '')
              }
              key={f.botId + ':' + hitIndex}
            >
              {impact && impact.side !== f.side && impact.damage != null && (
                <b className="impact" key={duel.log.indexOf(impact)}>
                  −{impact.damage}
                </b>
              )}
              {!i && mood && (
                <span className="face" key={mood + selectedUid}>
                  {expression(nucleo.medal, mood)}
                </span>
              )}
              <Riko
                name={f.name}
                seed={i ? 0 : nucleo.seed}
                enemy={!!i}
                happy={(finished && duel.winner === f.side) || (!i && mood === 'joy')}
                parts={{
                  head: f.pieces.head.modelId,
                  torso: f.pieces.torso.modelId,
                  legs: f.pieces.legs.modelId,
                  leftArm: f.pieces.leftArm.modelId,
                  rightArm: f.pieces.rightArm.modelId,
                }}
                damage={SLOT_ORDER.filter((s) => f.pieces[s].broken)}
              />
              {legal.length > 0 &&
                !!i !== selfTarget &&
                legal.map((k) => (
                  <button
                    key={k}
                    className={'spot ' + k}
                    aria-label={'Apuntar a ' + SLOT_LABEL[k]}
                    aria-pressed={k === selectedTarget}
                    onClick={() => setSelectedTarget(k)}
                  >
                    {k === selectedTarget ? '◎' : '+'}
                  </button>
                ))}
            </div>
          ))}
        </div>
      </div>
      {myTurn && (
        <div className="dock" aria-live="polite">
          {selectedCard ? (
            <>
              <div className="brief">
                <ActionArt id={selectedCard.cardId} />
                <div>
                  <strong>{cardDef(selectedCard.cardId).name}</strong> ·{' '}
                  {cardDef(selectedCard.cardId).text}
                  {needsTarget && !selectedTarget && (
                    <b> Elige pieza {selfTarget ? 'propia' : 'rival'}.</b>
                  )}
                  {advice && <div className="reaction-advice">{advice}</div>}
                  {preview && <div className="preview-list">{preview.lines.join(' · ')}</div>}
                </div>
              </div>
              <div className="decision">
                <button onClick={() => choose(selectedCard.uid)}>Cancelar</button>
                {reaction && (
                  <button
                    className="pass-response"
                    onClick={() => dispatch({ kind: 'pass', side: 'a' })}
                  >
                    Pasar turno ▸
                  </button>
                )}
                {!reaction && overclockReady && cardDef(selectedCard.cardId).cost <= 2 && (
                  <button
                    className="boost"
                    disabled={!canPlayCard(duel, selectedCard.uid).ok}
                    aria-pressed={boost || previewInput?.kind === 'overclock'}
                    onClick={() => setBoost(!boost)}
                  >
                    Overclock · +15
                  </button>
                )}
                {preview && (
                  <button className="confirm" onClick={confirmPlay}>
                    Confirmar ·{' '}
                    {previewInput?.kind === 'overclock'
                      ? 0
                      : effectiveCost(duel.a, selectedCard.cardId)}
                    ϟ
                  </button>
                )}
              </div>
            </>
          ) : (
            <span className="hint">
              {inspect
                ? cardDef(inspect).text
                : 'Elige una carta' + (overclockReady ? ' · Overclock disponible' : '')}
            </span>
          )}
        </div>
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
                    <Cartridge id={m.id} />
                    <span>{m.text}</span>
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
              {saving ? 'Guardando…' : rewardMessage(rewardClaimed)}{' '}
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
          onSelect={choose}
          enlarge={enlarge}
          onInspect={look}
          onDrag={(uid) => {
            dragged.current = uid;
          }}
          family={combo || undefined}
        />
      )}
      {/* --- Controles --- */}
      {myTurn && (
        <div className="arena-controls">
          {!selectedCard && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => dispatch({ kind: 'pass', side: 'a' })}
            >
              Pasar turno ▸
            </button>
          )}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Sub-componentes
// ---------------------------------------------------------------------------

function AimLine() {
  const path = useRef<SVGPathElement>(null);
  useLayoutEffect(() => {
    const root = path.current?.closest('.console');
    if (!root) return;
    const from = root.querySelector('.socket[aria-pressed=true]');
    const to = root.querySelector('.spot[aria-pressed=true]');
    if (!from || !to) return;
    const draw = () => {
      const box = root.getBoundingClientRect(),
        a = from.getBoundingClientRect(),
        b = to.getBoundingClientRect();
      const x = a.left + a.width / 2 - box.left,
        y = a.top - box.top,
        tx = b.left + b.width / 2 - box.left,
        ty = b.top + b.height / 2 - box.top;
      path.current?.setAttribute('d', `M${x} ${y} Q${x} ${ty} ${tx} ${ty}`);
    };
    const observer = new ResizeObserver(draw);
    observer.observe(root);
    observer.observe(to);
    root.addEventListener('scroll', draw, true);
    root.addEventListener('transitionend', draw);
    draw();
    return () => {
      observer.disconnect();
      root.removeEventListener('scroll', draw, true);
      root.removeEventListener('transitionend', draw);
    };
  }, []);
  return (
    <svg className="aim-line" aria-hidden="true">
      <path ref={path} />
    </svg>
  );
}
function FighterPanel({
  fighter: f,
  side,
  targetable,
  onTarget,
  selectedTarget,
  after,
  incoming,
  projections,
  guard,
  drop,
}: {
  fighter: Fighter;
  side: string;
  targetable: Slot[];
  onTarget: (s: Slot) => void;
  selectedTarget: Slot | null;
  after?: Fighter;
  incoming: Partial<Record<Slot, number>>;
  projections: Partial<Record<Slot, number>>;
  guard?: Slot;
  drop: (side: string, s: Slot) => void;
}) {
  const heat = after?.heat ?? f.heat;
  return (
    <div className={'console-panel ' + side}>
      <div className="identity">
        <strong>{f.name}</strong>
        <span>
          ϟ {f.energy}
          {after && after.energy !== f.energy ? '→' + after.energy : ''}
        </span>
      </div>
      <details className="thermo">
        <summary>
          <PixelArt kind="icon" id="heat" />
          {f.heat}
          {heat !== f.heat ? '→' + heat : ''}
          <span
            className="gauge"
            style={{ '--fill': Math.min(100, heat) + '%' } as React.CSSProperties}
          >
            <i style={{ width: Math.min(100, heat) + '%' }} />
            <em style={{ left: Math.min(99, f.heat) + '%' }} />
          </span>
          <b>
            {heat >= 100
              ? 'Fusión'
              : heat >= 90
                ? '+40% !'
                : heat >= 70
                  ? '+25%'
                  : heat >= 40
                    ? '+10%'
                    : '0%'}
          </b>
        </summary>
        <div>
          Calor → daño
          <br />
          40 → +10% · 70 → +25%
          <br />
          90 → +40% y −5 al cierre
          <br />
          100 → fusión, −12 y apagado
          <br />
          80–99 → Overclock gratis, +15 calor. {f.fuse && 'Fusible listo.'}
        </div>
      </details>
      {SLOT_ORDER.map((k) => {
        const p = f.pieces[k],
          next = after?.pieces[k],
          legal = targetable.includes(k),
          loss = next ? p.hp - next.hp : projections[k];
        return (
          <button
            key={k}
            aria-disabled={!legal}
            tabIndex={legal ? 0 : -1}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              drop(side, k);
            }}
            className={'part ' + (legal ? 'target-btn ' : '') + (guard === k ? 'opening' : '')}
            aria-pressed={k === selectedTarget}
            onClick={() => legal && onTarget(k)}
          >
            <span>
              {SLOT_LABEL[k]}
              {p.marked ? ' ⊙' : ''}
              {p.disabledTtl ? ' ⌁' : ''}
              {p.shield ? ' +' + p.shield : ''}
            </span>
            {!!incoming[k] && <b title="Daño anunciado antes de defensa">↓{incoming[k]}</b>}
            <span
              className="hp"
              style={{
                background:
                  'linear-gradient(90deg,#17665e ' +
                  (100 * (next?.hp ?? p.hp)) / p.maxHp +
                  '%,#b44742 0 ' +
                  (100 * p.hp) / p.maxHp +
                  '%,#111126 0)',
              }}
            >
              {p.broken ? 'Rota' : loss ? p.hp + '→' + (p.hp - loss) : p.hp + '/' + p.maxHp}
            </span>
          </button>
        );
      })}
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
    <div className="plans">
      {intention.steps.map((s, i) => (
        <span key={i} title={origin(s.source)}>
          <PixelArt id={s.cardId} />
          {cardDef(s.cardId).name} →{' '}
          {stepInvalid(duel, s)
            ? 'Cancelado'
            : SLOT_LABEL[s.target ?? 'head'] + ' ' + (s.predictedDamage ?? '')}
        </span>
      ))}
    </div>
  );
}
function Hand({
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

function rewardMessage(reward: string) {
  return reward === 'skip' ? '✓ Carta omitida' : '✓ Recompensa guardada';
}
