import type { DuelState, DuelEvent } from '../../../duelo';

export function actionKind(id = '') {
  if (['corte','emboscar','despiece'].includes(id)) return 'slash';
  if (['aplastar','sujetar','embestir','ariete','piston'].includes(id)) return 'hammer';
  if (['incinerar','combustion','ignicion'].includes(id)) return 'fire';
  if (['esquivar','replegarse'].includes(id)) return 'evade';
  if (['guardia','blindaje-reactivo','desviar','placa','bunker','vigia','fortin','trinchera'].includes(id)) return 'block';
  return 'shot';
}

export function feedback(before: DuelState, after: DuelState, kept:string[] = []) {
  const events = after.log.slice(before.log.length);
  const hits = events.filter(e => e.type === 'hit');
  const breaks = events.filter(e => e.type === 'piece_broken');
  const played = events.find(e => e.side === 'a' && (e.type === 'card_played' || e.type === 'reaction'));
  const old = before.a;
  const next = after.a;
  const hand = new Set(old.hand.map(c => c.uid));
  const discard = new Set(old.discard.map(c => c.uid));
  const reserved = new Set(kept);
  const closing = before.phase === 'endRound';
  const drawn = next.hand.filter(c => closing ? !reserved.has(c.uid) : !hand.has(c.uid));
  const shuffle = [...next.deck,...drawn].some(c => discard.has(c.uid)) ||
    (closing && [...next.deck,...drawn].some(c => hand.has(c.uid)));
  const buried = closing ? old.hand.filter(c => !reserved.has(c.uid)) : next.discard.filter(c => hand.has(c.uid));
  const mixDelay = buried.length ? .18 : 0;
  const dealDelay = mixDelay + (shuffle ? .38 : 0);
  return {
    hits, breaks, played, shuffle,
    breakBeats: breaks.map(e=>Math.max(0,events.slice(0,events.indexOf(e)).filter(x=>x.type==='hit').length-1)),
    draw: drawn.length,
    discarded: buried.length,
    buried: buried.map(c=>c.uid), dealt: drawn.map(c=>c.uid), mixDelay, dealDelay,
    exiled: (next.exile?.length ?? 0) - (old.exile?.length ?? 0),
  };
}

export function pose(hit: DuelEvent | undefined, played?: DuelEvent) {
  const kind = actionKind(played?.cardId);
  if (hit) return actionKind(hit.cardId);
  return played && (kind === 'block' || kind === 'evade') ? kind : '';
}
