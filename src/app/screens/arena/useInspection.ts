import { useEffect, useRef, type PointerEvent } from 'react';
import type { CardInstance } from '../../../duelo';

function identify(node: Element | null) {
  return node?.closest<HTMLElement>('[data-uid]')?.dataset.uid;
}

export function useInspection(cards: CardInstance[], enlarge: (c: CardInstance | null) => void,
  aim: (uid: string, target: Element | null) => void) {
  const timer = useRef<number | undefined>(undefined);
  const finger = useRef<{x:number; y:number; uid:string; id:number} | null>(null);
  const consumed = useRef(false);
  useEffect(() => {
    const cancel = () => {
      window.clearTimeout(timer.current);
      finger.current = null;
      enlarge(null);
    };
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('blur', cancel);
      cancel();
    };
  }, [enlarge]);

  function reveal(uid?: string) {
    const card = cards.find(c => c.uid === uid);
    if (card) {
      consumed.current = true;
      enlarge(card);
    }
  }
  function reset() {
    window.clearTimeout(timer.current);
    enlarge(null);
  }
  function down(e: PointerEvent) {
    reset();
    consumed.current = false;
    const uid = identify(e.target as Element);
    if (!uid || e.pointerType === 'mouse') return;
    finger.current = {uid, x:e.clientX, y:e.clientY, id:e.pointerId};
    timer.current = window.setTimeout(() => reveal(uid), 300);
  }
  function move(e: PointerEvent) {
    const start = finger.current;
    if (!start || start.id !== e.pointerId) return;
    if (Math.hypot(e.clientX-start.x,e.clientY-start.y) < 8 && !consumed.current) return;
    reset();
    consumed.current = true;
    reveal(identify(document.elementFromPoint(e.clientX,e.clientY)));
  }
  function end(e: PointerEvent) {
    reset();
    const start = finger.current;
    finger.current = null;
    if (e.type === 'pointerup' && start?.id === e.pointerId && start.y-e.clientY > 32)
      aim(start.uid, document.elementFromPoint(e.clientX,e.clientY));
  }
  function hover(e: PointerEvent, card: CardInstance) {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    reset();
    timer.current = window.setTimeout(() => enlarge(card), 200);
  }
  return {down,move,end,hover,reset,consumed};
}
