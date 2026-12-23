import { activeTactic } from '../../../duelo/tactics';
import { signatureStatus } from '../../../duelo/signatures';
import { ActionArt } from '../../Cartridge';
import type { Slot } from '../../../shared';
import { useRef, useLayoutEffect } from 'react';
import { PixelArt } from '../../PixelArt';
import { cardDef, currentThreat, type DuelState, type Fighter, DUEL_SLOTS } from '../../../duelo';
import { stepInvalid } from '../../../duelo/engine';
import { SLOT_LABEL, origin } from './labels';

export function AimLine() {
  const path = useRef<SVGPathElement>(null);
  useLayoutEffect(() => {
    const root = path.current?.closest('.console');
    if (!root) return;
    const from = root.querySelector('.dock');
    const to = root.querySelector('.spot[aria-pressed=true]');
    if (!from || !to) return;
    const draw = () => {
      const box = root.getBoundingClientRect(),
        a = from.getBoundingClientRect(),
        b = to.getBoundingClientRect();
      const horizontal = a.left >= b.right;
      const x = a.left + (horizontal ? 0 : a.width / 2) - box.left,
        y = a.top + (horizontal ? a.height / 2 : 0) - box.top,
        tx = b.left + b.width / 2 - box.left,
        ty = b.top + b.height / 2 - box.top;
      path.current?.setAttribute('d', `M${x} ${y} Q${x} ${ty} ${tx} ${ty}`);
    };
    const observer = new ResizeObserver(draw);
    observer.observe(root);
    observer.observe(to);
    observer.observe(from);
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

export function FighterPanel({
  training = false,
  fighter: f,
  rival,
  side,
  targetable,
  onTarget,
  selectedTarget,
  after,
  incoming,
  projections,
  coverageProjection,
  cancels,
  guard,
  threatSources = [],
  fusionRisk = false,
  drop,
}: {
  training?: boolean;
  fighter: Fighter;
  rival: Fighter;
  side: string;
  targetable: Slot[];
  onTarget: (s: Slot) => void;
  selectedTarget: Slot | null;
  after?: Fighter;
  incoming: Partial<Record<Slot, number>>;
  projections: Partial<Record<Slot, number>>;
  coverageProjection?: { coverage?:number; torsoLoss?:number };
  cancels: Partial<Record<Slot, number>>;
  guard?: Slot;
  threatSources?: Slot[];
  fusionRisk?: boolean;
  drop: (side: string, s: Slot) => void;
}) {
  const heat = after?.heat ?? f.heat;
  const signatures = signatureStatus(f,rival);
  return (
    <div className={'console-panel ' + side}>
      <div className="identity">
        <strong>{f.name}</strong>
        <span className="cells">
          <i aria-hidden="true">
            {Array.from({length:Math.max(3,f.energy,after?.energy ?? 0)}, (_,i)=>i+1).map(n => <i key={n} data-lit={n <= (after?.energy ?? f.energy)} />)}
          </i>
          ϟ {f.energy}
          {after && after.energy !== f.energy ? '→' + after.energy : ''}
        </span>
      </div>
      <details className="thermo" data-hot={heat >= 90 || fusionRisk}>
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
          <b aria-label={fusionRisk ? 'Apagado previsto' : undefined}>
            {heat >= 100 || fusionRisk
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
          80–99 → Selecciona una carta coste ≤2 y pulsa Overclock: gratis, +15 calor (una vez por duelo). {f.fuse && 'Fusible listo.'}
        </div>
      </details>
      {signatures.length > 0 && <details className="hardware-signature">
        <summary>{signatures.map(s=>s.name+(s.status==='ready'?' ✓':s.status==='offline'?' ×':'')).join(' · ')}</summary>
        {signatures.map(s=><div key={s.id} data-ready={s.status==='ready'}>
          <strong>{s.name}</strong> · {s.status==='offline'?'Sin conexión':s.goal}
        </div>)}
      </details>}
      {DUEL_SLOTS.map((k) => {
        const p = f.pieces[k],
          next = after?.pieces[k],
          legal = targetable.includes(k),
          loss = next ? p.hp - next.hp : projections[k];
        const threat = threatSources.includes(k) || !!incoming[k];
        const quiet = k !== 'head' && !threat && !legal && guard !== k && !loss && p.hp === p.maxHp;
        const cover = k==='head' && coverageProjection?.coverage;
        const coverageText = cover ? 'Cobertura '+cover+'% al torso · −'+(coverageProjection?.torsoLoss??0)+' torso' : undefined;
        return (
          <button
            key={k}
            data-slot={k} data-side={side} data-threat={threat} data-quiet={training && quiet}
            data-critical={!!incoming[k] && (incoming[k] ?? 0) >= (next ?? p).hp}
            data-cancels={legal && !!cancels[k]}
            title={coverageText ?? (legal && cancels[k] ? 'Cancela ' + cancels[k] + ' ataque(s)' : training ? SLOT_LABEL[k] : undefined)}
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
              {training && k === 'leftArm' ? 'B. izq.' : training && k === 'rightArm' ? 'B. der.' : SLOT_LABEL[k]}
              {p.marked ? ' ⊙' : ''}
              {cover && <small className="coverage-readout" aria-label={coverageText}>↪ T:{coverageProjection?.torsoLoss??0}</small>}
              {p.disabledTtl ? ' ⌁' : ''}
              {p.shield ? ' +' + p.shield : ''}
              {legal && !!cancels[k] && <b className="cancel-mark" aria-label={'Cancela '+cancels[k]+' ataques'}> ×{cancels[k]}</b>}
            </span>
            {!!incoming[k] && <b title="Integridad que perderás al pasar sin reaccionar">{(incoming[k] ?? 0) >= (next ?? p).hp ? "!" : "↓"}{incoming[k]}</b>}
            <span
              className="hp"
              data-quiet={quiet}
              style={quiet ? undefined : {
                background:
                  'linear-gradient(90deg,#17665e ' +
                  (100 * Math.max(0, p.hp - (loss ?? 0))) / p.maxHp +
                  '%,#b44742bb 0 ' +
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

export function IntentionBanner({duel, threat}: {
  duel: DuelState; threat: ReturnType<typeof currentThreat>;
}) {
  if (duel.phase === 'finished' || duel.phase === 'endRound') return null;
  const steps = threat ? [threat] : duel.intention?.steps ?? [];
  const active = steps.filter(s=>!stepInvalid(duel,s));
  const tactic=activeTactic(duel);
  if (!active.length && !tactic) return null;
  return <div className="intent-tokens" role="group" aria-label={'Plan de '+duel.b.name}>
    {tactic && <span className="tactic-chip" title={tactic.text}>{tactic.text?.split(' · ')[0]}</span>}
    {active.map((s,i) => <span key={i} title={origin(s.source)+' · '+cardDef(s.cardId).text}
      aria-label={cardDef(s.cardId).name+' a '+SLOT_LABEL[s.target ?? 'head']}>
      <ActionArt id={s.cardId}/>
      <b>{cardDef(s.cardId).name}</b>
      <small>{s.source==='core'?'Núcleo':SLOT_LABEL[s.source]} → {SLOT_LABEL[s.target ?? 'head']}</small>
    </span>)}
  </div>;
}

export function LogPanel({ duel }: { duel: DuelState }) {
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
