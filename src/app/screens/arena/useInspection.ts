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
  const rack = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = rack.current;
    // A vertical fling can swallow the next tap on Confirmar. Keep horizontal scrolling.
    function preventFling(event: TouchEvent) {
      const start = finger.current;
      if (!start || !event.cancelable || event.touches.length !== 1) return;
      const {clientX, clientY} = event.touches[0];
      const distance = Math.abs(clientY - start.y);
      if (distance >= 8 && distance > Math.abs(clientX - start.x)) event.preventDefault();
    }
    node?.addEventListener('touchmove', preventFling, { passive: false });
    return () => node?.removeEventListener('touchmove', preventFling);
  }, []);
  useEffect(() => {
    const cancel = () => {
      window.clearTimeout(timer.current);
      finger.current = null;
      consumed.current = false;
    };
    window.addEventListener('blur', cancel);
    return () => {
      window.removeEventListener('blur', cancel);
      cancel();
    };
  }, []);

  function reset() {
    window.clearTimeout(timer.current);
    finger.current = null;
  }
  function read(node: Element) {
    const card = cards.find(c => c.uid === identify(node));
    if (!card) return;
    reset();
    consumed.current = true;
    enlarge(card);
  }
  function down(e: PointerEvent) {
    reset();
    consumed.current = false;
    const uid = identify(e.target as Element);
    const card = cards.find(c => c.uid === uid);
    if (!card || e.pointerType === 'mouse') return;
    finger.current = {uid:card.uid, x:e.clientX, y:e.clientY, id:e.pointerId};
    timer.current = window.setTimeout(() => {
      reset(); // A committed hold can never turn into a drop.
      consumed.current = true;
      enlarge(card);
    }, 350);
  }
  function move(e: PointerEvent) {
    const start = finger.current;
    if (!start || start.id !== e.pointerId) return;
    if (Math.hypot(e.clientX-start.x,e.clientY-start.y) < 12) return;
    window.clearTimeout(timer.current);
    consumed.current = true;
  }
  function end(e: PointerEvent) {
    const start = finger.current;
    reset();
    if (e.type === 'pointerup' && start?.id === e.pointerId && start.y-e.clientY > 32) {
      consumed.current = true;
      aim(start.uid, document.elementFromPoint(e.clientX,e.clientY));
    }
  }
  return {rack,down,move,end,reset,read,consumed};
}
