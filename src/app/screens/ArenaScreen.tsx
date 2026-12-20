import { RewardPick } from './arena/RewardPick';
import { CardMotion, captureHand } from './arena/CardMotion';
import { arenaLine, resultLine } from '../battleMemory';
import { score } from './arena/sounds';
import { Volume } from '../Volume';
import { playTones } from '../synth';
import { feedback, fighterBeat } from './arena/feedback';
import { Effects, type Sequence } from './arena/Effects';
import { inLeague, venues } from '../../duelo/league';
import type { Slot } from '../../shared';
import { reactionPlan } from '../ReactionHint';
import { ActionArt, expression } from '../Cartridge';
import { catalog } from '../../duelo/programs';
import { useRef, useMemo, useState } from 'react';
import { Signal } from '../Signal';
import { guardSource, GUARD_REDUCTION } from '../../duelo/guard';
import {
  applyInput,
  canPlayCard,
  overclockReady as canBoost,
  cardDef,
  currentThreat,
  effectiveCost,
  legalReactions,
  legalTargets,
  playableHand,
  type CardInstance,
  type DuelInput,
  PIECE_MODELS,
  DUEL_SLOTS,
} from '../../duelo';
import { Riko } from '../Riko';
import { useGameActions, useGameStore } from '../GameStore';
import { prizes, primaryNucleo } from '../gameState';
import { SLOT_LABEL } from './arena/labels';
import { AimLine, FighterPanel, IntentionBanner, LogPanel } from './arena/ArenaBoard';
import { ReactionBar, KeepBar, Hand, Reader, availability } from './arena/ArenaCards';
import { previewTurn, damageByTarget, damageSummary, incomingDamage, defensiveOption, directPlay } from './arena/preview';

export function ArenaScreen() {
  const { state, saving } = useGameStore();
  const actions = useGameActions();
  const nucleo = state.save ? primaryNucleo(state.save) : undefined;

  const duel = state.save?.arena;
  const league = inLeague(duel) ? state.save?.league : undefined;
  const rewardClaimed = state.save?.reward;
  const [fast, speed] = useState(false);
  const [direct, setDirect] = useState(false);
  const [boost, setBoost] = useState(false);
  const [inspect, look] = useState('');
  const [magnified, enlarge] = useState<CardInstance | null>(null);
  const [motion, animate] = useState<{n:number;cue?:Sequence;previous?:ReturnType<typeof captureHand>;fast?:boolean}>({ n: 0 });
  const dragged = useRef('');
  const quit = useRef<HTMLDialogElement>(null);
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
    () => (duel && selectedCard && reaction ? reactionPlan(duel, selectedCard) : null),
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
    return previewTurn(duel, previewInput);
  }, [duel, previewInput]);

  const incoming = useMemo(() => duel ? incomingDamage(preview?.after ?? duel) : {}, [duel, preview]);
  const defense = useMemo(()=>duel && !selectedCard ? defensiveOption(duel,incoming) : undefined,[duel,selectedCard,incoming]);
  const rewards = state.save && duel?.winner === 'a' ? prizes(state.save) : undefined;
  const rewardChoices = rewards?.cards ?? [];
  const plan = state.save?.blueprint ?? rewards?.plan;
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

  const guard = guardSource(duel);
  const finished = duel.phase === 'finished';
  const myTurn = duel.phase === 'playerAction';
  const reacting = duel.phase === 'reactionWindow';
  const closing = duel.phase === 'endRound';
  const threat = currentThreat(duel);
  const hasMove = myTurn && playableHand(duel.a).some(c => !availability(duel,c).off);
  const reactions = reacting ? legalReactions(duel) : [];

  const dispatch = (input: DuelInput) => {

    const next = input === previewInput && preview ? preview.after : applyInput(duel, input);
    const cue = feedback(duel,next,input.kind === 'keep' ? input.uids : []);
    const previous = captureHand();
    playTones(score(cue,duel,next,nucleo.medal ?? 'Oso'),fast ? .5 : 1);
    animate(m => ({n:m.n+1,cue,previous,fast}));
    setBoost(false);
    look('');
    enlarge(null);
    actions.dispatch({ type: 'move', input, now: Date.now() });
    setSelectedUid(null);
    setSelectedTarget(null);
  };

  const cue = motion.cue;
  const confirmPlay = () => {
    if (previewInput) dispatch(previewInput);
  };

  const overclockReady = canBoost(duel);

  const choose = (uid: string, target: Slot | null = null) => {
    setBoost(false);
    if (direct && (uid !== selectedUid || target)) {
      const input = directPlay(duel,uid,target ?? undefined);
      if (input) { dispatch(input); return; }
    }
    if (uid !== selectedUid) playTones([[0,640,900,.065,'square',.026]]);
    setSelectedUid(uid === selectedUid && !target ? null : uid);
    setSelectedTarget(target);
  };
  const aimTarget = (target: Slot) => {
    if (direct && !boost && selectedUid) {
      const input = directPlay(duel, selectedUid, target);
      if (input) { dispatch(input); return; }
    }
    setSelectedTarget(target);
  };
  const legal = selectedCard ? legalTargets(duel, selectedCard.uid) : [];
  const forecast = preview?.after;
  const predictions = damageByTarget(duel, selectedCard, boost);
  const damage = magnified && !availability(duel,magnified).off
    ? damageSummary(duel, magnified, magnified.uid === selectedUid && boost) : '';
  const critical = DUEL_SLOTS.filter(k => (incoming[k] ?? 0)>0 &&
    (incoming[k] ?? 0) >= (forecast ?? duel).a.pieces[k].hp);
  const alert =
    duel.a.overheatedThisRound ||
    (forecast?.a.heat ?? duel.a.heat) >= 90 ||
    DUEL_SLOTS.some((k) => (incoming[k] ?? 0) > 0 && (incoming[k] ?? 0) >= (forecast ?? duel).a.pieces[k].hp);
  const combo = selectedCard && catalog[selectedCard.cardId]?.family;
  const line = !finished && !selectedCard && arenaLine(nucleo,duel,cue?.played);
  const resultBeat = Math.max(0,(cue?.hits.length ?? 0)-1)*.23 + .68;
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
      {cue && motion.previous && <CardMotion cue={cue} previous={motion.previous} fast={!!motion.fast}/>}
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
            <span className="draw-pile">Robo {duel.a.deck.length}</span> · <span className="grave">Cementerio {duel.a.discard.length}</span> · Exilio{' '}
            {duel.a.exile?.length ?? 0} ▾
          </summary>
          <Volume />
          Pulsa I sobre una carta enfocada para inspeccionarla. ↓ indica el daño si pasas sin reaccionar. ! indica rotura. El cementerio se baraja al faltar cartas. El exilio dura hasta el final del duelo.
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
        {!finished && <button aria-haspopup="dialog" onClick={() => quit.current?.showModal()}>Salir</button>}
      </div>
      {!finished && (
        <dialog ref={quit} className="quit" aria-labelledby="quit-title">
          <strong id="quit-title">¿Abandonar este duelo?</strong>
          <p>{league ? 'Cuenta como derrota. Conservas tu lugar.' : 'Volverás al taller y se perderá este duelo.'}</p>
          <div>
            <button className="btn--primary" onClick={() => quit.current?.close()}>Seguir</button>
            <button onClick={() => actions.dispatch({ type: 'leave', now: Date.now() })}>
              Abandonar
            </button>
          </div>
        </dialog>
      )}
      <div className={'match' + (guard ? ' guarded' : '')}>
        <div className="hud">
          {(['a', 'b'] as const).map((side) => (
            <FighterPanel
              key={side}
              fighter={duel[side]}
              rival={duel[side==='a'?'b':'a']}
              side={side === 'a' ? 'player' : 'enemy'}
              after={forecast?.[side]}
              incoming={side === 'a' ? incoming : {}}
              projections={side === 'b' ? predictions : {}}
              guard={side === 'b' ? guard : undefined}
              drop={drop}
              targetable={(side === 'a') === selfTarget ? legal : []}
              onTarget={aimTarget}
              selectedTarget={(side === 'a') === selfTarget ? selectedTarget : null}
            />
          ))}
        </div>
        <IntentionBanner duel={forecast ?? duel} threat={threat} critical={critical} defense={defense?.name} />
        <div data-venue={league ? duel.b.botId : undefined} className={alert ? 'ring danger' : 'ring'}>
          {guard && (
            <span className="guard-tip">
              Golpea {SLOT_LABEL[guard]} para abrir la guardia · Cabeza −{GUARD_REDUCTION} al primer
              golpe de coste 2
            </span>
          )}
          {cue && <Effects key={motion.n} cue={cue}/>}
          {[duel.a, duel.b].map((f, i) => {
            const beat = fighterBeat(cue, f.side);
            return (
            <div
              className={
                'fighter ' +
                (legal.length && !!i !== selfTarget ? 'aim ' : '') +
                (beat.pose ? 'swing' : beat.impact >= 0 ? 'recoil' : '')
              }
              data-side={i ? 'enemy' : 'player'}
              data-vent={f.heat >= 90}
              data-broken={beat.broken >= 0}
              data-shutdown={beat.shutdown}
              data-pose={beat.pose}
              data-outcome={finished && cue ? (duel.draw ? 'draw' : duel.winner === f.side ? 'win' : 'loss') : undefined}
              style={{'--attack-beat':beat.attack,'--impact-beat':Math.max(0,beat.impact),
                '--break-beat':Math.max(0,beat.broken),'--ending':resultBeat+'s'} as React.CSSProperties}
              data-drive={f.pieces.legs.modelId.split('-')[0]}
              data-arm={beat.arm}
              key={f.botId + ':' + motion.n}
            >
              {f.heat >= 90 && <span className="steam" aria-hidden="true"><i/><i/><i/></span>}
              {!i && line && <span className="face remark" role="status">{line}</span>}
              {!i && !line && mood && !finished && (
                <span className="face" key={mood + selectedUid}>
                  {expression(nucleo.medal, mood)}
                </span>
              )}
              <Riko
                name={f.name}
                risk={i ? [] : critical}
                targets={!!i !== selfTarget ? legal : undefined}
                focusSlot={!!i !== selfTarget ? selectedTarget : null}
                seed={i ? 0 : nucleo.seed}
                enemy={!!i}
                rivalId={f.botId}
                happy={(finished && duel.winner === f.side) || (!i && mood === 'joy')}
                parts={{
                  head: f.pieces.head.modelId,
                  torso: f.pieces.torso.modelId,
                  legs: f.pieces.legs.modelId,
                  leftArm: f.pieces.leftArm.modelId,
                  rightArm: f.pieces.rightArm.modelId,
                }}
                detach={cue?.breaks.filter(e=>e.side === f.side).map(e=>e.target)}
                damage={DUEL_SLOTS.filter((s) => f.pieces[s].broken)}
              />
              {legal.length > 0 &&
                !!i !== selfTarget &&
                legal.map((k) => (
                  <button
                    key={k}
                    data-slot={k}
                    className={'spot ' + k}
                    aria-label={'Apuntar a ' + SLOT_LABEL[k]}
                    aria-pressed={k === selectedTarget}
                    onClick={() => aimTarget(k)}
                  />
                ))}
            </div>
          );})}
        </div>
      </div>
      {myTurn && (
        <div className="dock" aria-live="polite">
          {magnified && (
            <Reader card={magnified} duel={duel} onBrowse={enlarge}
              onClose={() => enlarge(null)} onChoose={() => {
                if (magnified.uid !== selectedUid) choose(magnified.uid);
                enlarge(null);
              }}>
              {damage && <b>Daño previsto<br/><span>{damage}</span></b>}
            </Reader>
          )}
          {selectedCard ? (
            <>
              <div className="brief">
                <button className="read-card" aria-label="Ampliar carta" onClick={()=>enlarge(selectedCard)}>
                  <ActionArt id={selectedCard.cardId} />
                </button>
                <div>
                  <strong>{cardDef(selectedCard.cardId).name}</strong>
                  {(!preview || !cardDef(selectedCard.cardId).effect?.damage) && ' · ' + cardDef(selectedCard.cardId).text}
                  {needsTarget && !selectedTarget && (
                    <b> Elige pieza {selfTarget ? 'propia' : 'rival'}.{direct && !selfTarget && ' Las jugadas seguras se ejecutan al tocar.'}</b>
                  )}
                  {advice && <div className="reaction-advice">{typeof advice === 'string' ? advice : advice.text}</div>}
                  {preview && (
                    <div className="preview-list">
                      {preview.fusion && <strong role="alert">Fusión · Sin reacciones</strong>}
                      {preview.lines.join(' · ')}
                    </div>
                  )}
                </div>
              </div>
              <div className="decision">
                <button onClick={() => choose(selectedCard.uid)}>Cancelar</button>
                {reaction && selectedCard && typeof advice === 'object' && advice && (
                  <button type="button" className="reserve-response"
                    onClick={() => dispatch({kind:'reserve',side:'a',uid:selectedCard.uid})}>
                    Pasar y usar {cardDef(selectedCard.cardId).name}
                  </button>
                )}
                {reaction && typeof advice !== 'string' && (
                  <button
                    className="pass-response"
                    onClick={() => dispatch({ kind: 'pass', side: 'a' })}
                  >
                    Decidir al pasar
                  </button>
                )}
                {!reaction && canPlayCard(duel,selectedCard.uid,true).ok && (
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
            <>
            <span className="hint">
              {inspect
                ? cardDef(inspect).text
                : !hasMove ? 'Sin jugadas · Pasa para resolver el turno'
                : (direct ? 'Toca para jugar o apuntar · Mantén para ver' : 'Toca para elegir · Mantén para ver') + (overclockReady ? ' · Overclock disponible' : '')}
            </span>
            <button className="direct-mode" aria-pressed={direct}
              title="Ejecutar jugadas seguras sin confirmación; las de riesgo conservan la vista previa."
              onClick={()=>setDirect(!direct)}>Directo {direct ? 'sí' : 'no'}</button>
            </>
          )}
        </div>
      )}
      {/* --- Resultado + recompensa (§7: elegir 1 de 3) --- */}
      {finished && (
        <div className="arena-result card" role="status" data-ending={duel.draw ? 'draw' : duel.winner}
          style={{'--ending':resultBeat+'s'} as React.CSSProperties}>
          <div className="last-word"><strong>{nucleo.name}</strong> {resultLine(nucleo,duel)}</div>
          <h3 className="card-title">
            {duel.draw
              ? 'Empate'
              : duel.winner === 'a'
                ? `¡${nucleo.name} gana!`
                : `${duel.b.name} gana`}
          </h3>
          {league && <p className="league-score">
            Liga del Barrio · {league.wins === 3 ? '¡Copa ganada!' : league.wins + '/3 victorias'}
            {' · '}{league.losses} {league.losses === 1 ? 'derrota' : 'derrotas'}
          </p>}
          <p className="screen-note">
            Ronda {duel.round} · {DUEL_SLOTS.some(s=>duel.a.pieces[s].broken) && 'Roturas · '}
            {DUEL_SLOTS.filter((s) => duel.a.pieces[s].broken)
              .map((s) => duel.a.pieces[s].name)
              .join(', ') || 'Sin roturas'}{' '}
            {duel.signal?.used && (
              <span className="signal-report">
                {duel.a.name} respondió a tu señal con {cardDef(duel.signal.used).name}.
              </span>
            )}
            {duel.winner === 'b' && 'Repara gratis y vuelve a intentarlo.'}
          </p>

          {plan && <p className="plan-tip">
            {rewardClaimed ? 'Disponible en el taller' : 'Plano ganado'} · {PIECE_MODELS.find(m => m.id === plan)?.name}
          </p>}
          {duel.winner === 'a' && !rewardClaimed && rewardChoices.length > 0 && (
            <RewardPick save={state.save!} choices={rewardChoices} onClaim={model =>
              actions.dispatch({ type: 'claim', model, now: Date.now() })} />
          )}
          {rewardClaimed && (
            <p className="reward-done">
              {saving ? 'Guardando…' : rewardMessage(rewardClaimed)}{' '}
              {state.save?.bonusPart &&
                ' · Pieza extra: ' + PIECE_MODELS.find((m) => m.id === state.save?.bonusPart)?.name}
            </p>
          )}

          <div className="arena-actions">
            {league && (rewardClaimed || duel.winner !== 'a') && (
              <button className="btn btn--primary" onClick={() => actions.navigate('liga')}>
                {league.wins === 3 ? 'Ver copa' : 'Liga · ' + venues[league.wins]}
              </button>
            )}
            {!league && (!rewardChoices.length || rewardClaimed || duel.winner !== 'a') && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  animate({n:0});
                  setKeepUids([]);
                  actions.dispatch({ type: 'mend', now: Date.now() });
                  actions.dispatch({ type: 'start', rival: duel.b.botId, now: Date.now() });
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
          recommended={defense?.uid}
          selectedUid={magnified ? null : selectedUid}
          onSelect={choose}
          aim={(uid,node) => {
            const side = node?.closest<HTMLElement>('[data-side]')?.dataset.side;
            const slot = node?.closest<HTMLElement>('.part,.spot')?.dataset.slot as Slot | undefined;
            const card = playableHand(duel.a).find(c => c.uid === uid);
            if (!side || !card || availability(duel,card).off) return;
            dragged.current = uid;
            if (slot) drop(side,slot);
            else if (side === 'enemy') choose(uid);
          }}
          enlarge={enlarge}
          onInspect={look}
          onDrag={(uid) => {
            dragged.current = uid;
          }}
          family={magnified ? undefined : combo || undefined}
        />
      )}
      {/* --- Controles --- */}
      {myTurn && (
        <div className="arena-controls">
          {!selectedCard && (
            <button
              type="button"
              className={hasMove ? 'btn pass-quiet' : 'btn btn--primary'}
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

function rewardMessage(reward: string) {
  return reward === 'skip' ? '✓ Carta omitida' : '✓ Recompensa guardada';
}
