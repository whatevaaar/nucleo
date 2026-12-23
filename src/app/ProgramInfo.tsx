import { useEffect, useRef, type ReactNode, type ButtonHTMLAttributes } from 'react';
import { catalog, families } from '../duelo/programs';
import type { PieceModel } from '../duelo';
import type { MountedPiece } from '../duelo/setup';

export function synergy(id:string, cards:string[], pieces:MountedPiece[]) {
  const ids = new Set([...pieces.flatMap(p=>p.cards), ...cards]);
  const passive = (name:PieceModel['passive']) => pieces.find(p=>p.passive===name)?.name;
  if (id==='despiece' && passive('shell-salvage')) return passive('shell-salvage')+' · +12 escudo';
  if (id==='despiece' && ids.has('metralla')) return 'Metralla · +3 daño por rotura';
  if (['ariete','asedio','catapulta'].includes(id) && ids.has('guardia')) return 'Combina con Guardia en cabeza';
  if (['bunker','vigia','placa','fortin'].includes(id) && passive('siege')) return passive('siege')+' · +5 daño con escudo';
  if (['piston','frecuencia','arco'].includes(id) && ids.has('inyeccion')) return 'Aprovecha el calor de Inyección';
}

export function programFit(id:string, cards:string[], pieces:MountedPiece[]) {
  const match = synergy(id,cards,pieces);
  if (match) return match;
  const n=cards.filter(c=>catalog[c]?.family===catalog[id].family).length;
  return n ? n+' de esta familia en tu mazo' : 'Otra familia para tu mazo';
}

export function Strategy({cards,pieces,children}:{cards:string[];pieces:MountedPiece[];children?:ReactNode}) {
  const group=families.map(f=>({f,n:cards.filter(id=>catalog[id].family===f).length})).sort((a,b)=>b.n-a.n);
  const lead=group[0].n > group[1].n ? group[0].f : 'Mixto';
  const fit=cards.map(id=>synergy(id,cards,pieces)).find(Boolean);
  return <div className="strategy" role="status">
    <b>{cards.length ? lead : 'Elige al menos cinco programas'}</b>
    <span>{pieces.flatMap(p=>p.cards).length} de equipo + {cards.length} programas</span>
    {fit && <small>{fit}</small>}
    {children}
  </div>;
}

// A committed hold opens the same reader as a tap. Scrolling cancels the hold.
export function CardButton({onRead,...props}:ButtonHTMLAttributes<HTMLButtonElement> & {
  onRead:(button:HTMLButtonElement)=>void;
}) {
  const timer=useRef<number | undefined>(undefined);
  const held=useRef(false);
  const start=useRef({x:0,y:0});
  const stop=()=>window.clearTimeout(timer.current);
  useEffect(()=>stop,[]);
  return <button type="button" {...props} onContextMenu={e=>e.preventDefault()}
    onPointerDown={e=>{
      stop();
      held.current=false;
      if(e.pointerType==='mouse') return;
      start.current={x:e.clientX,y:e.clientY};
      const button=e.currentTarget;
      timer.current=window.setTimeout(()=>{held.current=true;onRead(button);},350);
    }}
    onPointerMove={e=>{if(Math.hypot(e.clientX-start.current.x,e.clientY-start.current.y)>10) stop();}}
    onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop}
    onClick={e=>{if(!held.current || !e.detail) onRead(e.currentTarget);}}/>;
}
