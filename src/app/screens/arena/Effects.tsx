import type { CSSProperties } from 'react';
import { actionKind, type feedback } from './feedback';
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
        data-target={hit.target} style={offset(i)}>
        <i className="trail" /><i className="spark" />
      </div>)}
    {cue.breaks.map((e,i) => <div className="debris" key={i} data-side={e.side}>
      <i/><i/><i/><i/>
    </div>)}
    {cue.played?.cardId && <span className="motion launch"><ActionArt id={cue.played.cardId}/></span>}
    {cue.shuffle && <span className="recycle">↻ Barajar<Stack count={3} direction="mix"/></span>}
    <Stack count={cue.discarded} direction="bury"/>
    <Stack count={cue.exiled} direction="burn"/>
    <Stack count={cue.draw} direction="draw"/>
  </div>;
}
