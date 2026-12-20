import type { DuelState, DuelEvent } from '../../../duelo';

export function actionKind(id = '') {
  if (['rafaga','metralla'].includes(id)) return 'burst';
  if (['pulso-em','interferencia','arco','frecuencia','sobrecarga'].includes(id)) return 'em';
  if (['enfriar','ventilar','disipador','liquida'].includes(id)) return 'cool';
  if (['corte','emboscar','despiece'].includes(id)) return 'slash';
  if (['aplastar','sujetar','embestir','ariete','piston'].includes(id)) return 'hammer';
  if (['incinerar','combustion','ignicion','inyeccion','latido'].includes(id)) return 'fire';
  if (['esquivar','replegarse'].includes(id)) return 'evade';
  if (['guardia','blindaje-reactivo','desviar','placa','bunker','vigia','fortin','trinchera','muro'].includes(id)) return 'block';
  return 'shot';
}

export function impactTier(hit?:Pick<DuelEvent,'damage'|'redirected'>) {
  const amount=(hit?.damage ?? 0)+(hit?.redirected ?? 0);
  return amount===0 ? 'blocked' : amount<8 ? 'light' : amount<20 ? 'medium' : 'heavy';
}

export function feedback(before: DuelState, after: DuelState, kept:string[] = []) {
  const events = after.log.slice(before.log.length);
  const hits = events.filter(e => e.type === 'hit');
  const breaks = events.filter(e => e.type === 'piece_broken');
  const played = events.find(e => e.side === 'a' && (e.type === 'card_played' || e.type === 'reaction'));
  const old = before.a;
  const next = after.a;
  const hand = new Set(old.hand.map(c => c.uid));
  const reserved = new Set(kept);
  const closing = before.phase === 'endRound' || before.round !== after.round;
  const drawn = next.hand.filter(c => closing ? !reserved.has(c.uid) : !hand.has(c.uid));
  const shuffle = events.some(e => e.side === 'a' && e.type === 'shuffle');
  const recovered = events.flatMap(e => e.type === 'recover' && e.recoveredUid ? [e.recoveredUid] : []);
  const buried = closing ? old.hand.filter(c => !reserved.has(c.uid)) : next.discard.filter(c => hand.has(c.uid));
  const mixDelay = buried.length ? .18 : 0;
  const dealDelay = mixDelay + (shuffle ? .38 : 0);
  return {
    hits, breaks, played, shuffle, recovered,
    passives: events.filter(e=>e.type==='passive'),
    shutdowns: events.filter(e => e.type === 'overheat_shutdown'),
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
  return played && (['block','evade','em','cool'].includes(kind)) ? kind : '';
}


// Event indices, not just the last hit, synchronize each side's animation.
export function fighterBeat(cue: ReturnType<typeof feedback> | undefined, side: 'a' | 'b') {
  const attack = cue?.hits.findIndex(hit => hit.side === side) ?? -1;
  const impact = cue?.hits.findIndex(hit => hit.side !== side) ?? -1;
  const broken = cue?.breaks.findIndex(event => event.side === side) ?? -1;
  const hit = attack >= 0 ? cue?.hits[attack] : undefined;
  return {
    pose: pose(hit, side === 'a' ? cue?.played : undefined),
    arm: hit?.source,
    attack: Math.max(0, attack),
    impact,
    intensity: impact>=0 ? impactTier(cue?.hits[impact]) : undefined,
    broken: broken >= 0 ? cue?.breakBeats[broken] ?? 0 : -1,
    shutdown: cue?.shutdowns.some(e=>e.side===side) ?? false,
  };
}
