import type { CSSProperties } from 'react';
import { actionKind, impactTier, type feedback } from './feedback';
import { SLOT_LABEL } from './labels';
import { ActionArt } from '../../Cartridge';

export type Sequence = ReturnType<typeof feedback>;
const offset = (i: number) => ({'--beat': i} as CSSProperties);
function Stack({count, direction}: {count:number;direction:string}) {
  return <>{Array.from({length:Math.min(count,5)}, (_,i) =>
    <i key={i} className={'card-flight '+direction} style={offset(i)} />)}</>;
}

export function Effects({cue}: {cue:Sequence}) {
  return <div className="combat-fx" aria-hidden="true">
    {cue.hits.map((hit,i) =>
      <div key={i} className={'strike '+actionKind(hit.cardId)} data-from={hit.side}
        data-target={hit.target} data-intensity={impactTier(hit)} style={offset(i)}>
        <i className="trail" />
        {actionKind(hit.cardId) === 'burst' && <><i className="trail second" /><i className="trail third" /></>}
        <svg className="hit-frames" viewBox="0 0 32 32" shapeRendering="crispEdges">
          <path fill="#fff9dc" d="M14 5h4v7h3v2h8v4h-8v2h-3v8h-4v-8h-3v-2H3v-4h8v-2h3z"/>
          <path fill="#ffe082" d="M9 6h14v3H9zM6 9h3v14H6zM23 9h3v14h-3zM9 23h14v3H9zM3 3h4v4H3zM25 25h4v4h-4zM25 3h4v4h-4zM3 25h4v4H3z"/>
          <path fill="#ff9662" d="M2 1h3v3H2zM27 1h3v3h-3zM28 28h3v3h-3zM1 28h3v3H1zM15 3h2v3h-2zM15 26h2v3h-2zM3 15h3v2H3zM26 15h3v2h-3z"/>
        </svg>
        <b className="hit-label">{impactTier(hit)==='blocked' ? 'BLOQUEO' : '−'+(hit.damage ?? 0)}{!!hit.redirected && ' · Torso −'+hit.redirected}</b>
      </div>)}
    {cue.breaks.map((e,i) => <div className="debris" key={i} data-side={e.side} data-target={e.target} style={offset(cue.breakBeats[i])}>
      <i/><i/><i/><i/>{e.target && <b>{SLOT_LABEL[e.target]} · ROTA</b>}
    </div>)}
    {cue.played && actionKind(cue.played.cardId) === 'cool' &&
      <div className="cool-fx" data-side="a"><i/><i/><i/><i/></div>}
    {(['a','b'] as const).map(side=>{
      const activations = cue.passives.filter(e=>e.side===side);
      return activations.length > 0 && <div className="signature-fx" data-side={side} key={side}>
        {activations.map((e,i)=><b key={i}>{e.text}</b>)}
      </div>;
    })}
    {cue.shutdowns.map(e => <div className="shutdown-fx" data-side={e.side} key={e.side}
      style={offset(Math.max(0,cue.hits.length-1))}><i/><i/><i/><b>FUSIÓN</b></div>)}
    {cue.played?.cardId && <span className="motion launch"><ActionArt id={cue.played.cardId}/></span>}
    <Stack count={cue.exiled} direction="burn"/>

  </div>;
}
