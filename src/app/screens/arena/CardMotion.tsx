import { useLayoutEffect, useRef } from 'react';
import type { Sequence } from './Effects';

type Point = {x:number;y:number};
function center(node:Element) {
  const rect = node.getBoundingClientRect();
  return {x:rect.left+rect.width/2,y:rect.top+rect.height/2};
}
function positions(root:ParentNode) {
  const map = new Map<string,Point>();
  for (const card of root.querySelectorAll<HTMLElement>('.drawn [data-uid], .keep-cards [data-uid]'))
    map.set(card.dataset.uid!,center(card));
  return map;
}

export function captureHand() {
  return positions(document);
}

function frame(from:Point,to:Point,scale:number,angle=0) {
  return {transform:'translate('+ (from.x-to.x)+'px,'+(from.y-to.y)+'px) rotate('+angle+'deg) scale('+scale+')'};
}

// The moving backs live outside the clipped hand and the arena. The real buttons
// stay at their final coordinates throughout the deal, including in landscape.
export function CardMotion({cue,previous,fast}:{
  cue:Sequence; previous:Map<string,Point>; fast:boolean;
}) {
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const host = layer.current!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const root = host.closest('.console')!;
    const pile = root.querySelector('.piles summary')!;
    function anchor(selector:string) {
      const label = root.querySelector(selector);
      return center(label?.getBoundingClientRect().width ? label : pile);
    }
    const deck = anchor('.draw-pile');
    const grave = anchor('.grave');
    const start = center(host);
    const rate = fast ? .5 : 1;
    const animations:Animation[] = [];
    function play(node:Element,frames:Keyframe[],ms:number,delay:number) {
      animations.push(node.animate(frames,{duration:ms*rate,delay:delay*rate,fill:node.classList.contains('card-flight') ? 'none' : 'backwards',easing:'ease-in-out'}));
    }
    function back(frames:Keyframe[],ms:number,delay:number) {
      const el = document.createElement('i');
      el.className = 'card-flight';
      host.append(el);
      play(el,frames,ms,delay);
    }
    for(const uid of cue.buried) {
      const p = previous.get(uid);
      if(p) back([{...frame(p,start,1.6),opacity:1},{...frame(grave,start,.6,90),opacity:0}],210,0);
    }
    if(cue.shuffle) {
      for(const dir of [-1,1]) {
        back([{...frame(grave,start,.8),opacity:0},
          {...frame({x:deck.x+dir*28,y:deck.y+60},start,1.2,dir*14),opacity:1},
          {...frame({x:deck.x-dir*14,y:deck.y+42},start,1,-dir*6),opacity:1},
          {...frame(deck,start,.7),opacity:0}],390,cue.mixDelay*1000);
      }
    }
    const slots = root.querySelectorAll<HTMLElement>('.drawn [data-uid]');
    for (const slot of slots) {
      const uid = slot.dataset.uid!;
      const dest = center(slot);
      const art = slot.querySelector('.cart')!;
      const order = cue.dealt.indexOf(uid);
      const from = previous.get(uid);
      if(order >= 0) {
        const delay = cue.dealDelay*1000 + order*55;
        const origin = cue.recovered.includes(uid) ? grave : deck;
        back([{...frame(origin,start,.6,-20),opacity:1},
          {...frame(dest,start,1.5,0),opacity:1,offset:.85},
          {...frame(dest,start,.1),opacity:0}],245,delay);
        play(art,[{opacity:0,transform:'scaleX(.08)'},{opacity:1,transform:'scaleX(1)'}],125,delay+205);
      } else if(from) {
        play(art,[frame(from,dest,1),frame(dest,dest,1)],190,0);
      }
    }
    return ()=>{ animations.forEach(a=>a.cancel()); host.replaceChildren(); };
  },[cue,previous,fast]);
  return <div className="deal-layer" aria-hidden="true" ref={layer}/>;
}
