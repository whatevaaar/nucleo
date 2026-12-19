import type { DuelState, DuelEvent } from '../../../duelo';

export function actionKind(id = '') {
  if (['corte','emboscar','despiece'].includes(id)) return 'slash';
  if (['aplastar','sujetar','embestir','ariete','piston'].includes(id)) return 'hammer';
  if (['incinerar','combustion','ignicion'].includes(id)) return 'fire';
  if (['esquivar','replegarse'].includes(id)) return 'evade';
  if (['guardia','blindaje-reactivo','desviar','placa','bunker','vigia','fortin','trinchera'].includes(id)) return 'block';
  return 'shot';
}

export function feedback(before: DuelState, after: DuelState) {
  const events = after.log.slice(before.log.length);
  const hits = events.filter(e => e.type === 'hit');
  const breaks = events.filter(e => e.type === 'piece_broken');
  const played = events.find(e => e.side === 'a' && (e.type === 'card_played' || e.type === 'reaction'));
  const old = before.a;
  const next = after.a;
  const hand = new Set(old.hand.map(c => c.uid));
  const discard = new Set(old.discard.map(c => c.uid));
  const drawn = next.hand.filter(c => !hand.has(c.uid));
  const shuffle = [...next.deck,...drawn].some(c => discard.has(c.uid)) ||
    (before.phase === 'endRound' && next.deck.some(c => hand.has(c.uid)));
  return {
    hits, breaks, played, shuffle,
    draw: drawn.length,
    discarded: next.discard.filter(c => hand.has(c.uid)).length,
    exiled: (next.exile?.length ?? 0) - (old.exile?.length ?? 0),
  };
}

export function pose(hit: DuelEvent | undefined, played?: DuelEvent) {
  const kind = actionKind(played?.cardId);
  if (hit) return actionKind(hit.cardId);
  return played && (kind === 'block' || kind === 'evade') ? kind : '';
}
