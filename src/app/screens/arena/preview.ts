import type { Slot } from '../../../shared';
import {
  applyInput,
  canPlayCard,
  cardDef,
  legalTargets, playableHand,
  type CardInstance,
  type DuelInput,
  type DuelPiece,
  type DuelState,
  DUEL_SLOTS,
} from '../../../duelo';
import { stepInvalid } from '../../../duelo/engine';
import { SLOT_LABEL } from './labels';

export function previewTurn(duel: DuelState, input: DuelInput) {
  const after = applyInput(duel, input);
  return { ...summarize(duel, after), after };
}

export function projectDamage(duel: DuelState, card: CardInstance | null, boost: boolean) {
  const predictions: Partial<Record<Slot, {direct:number; total:number; spread:string; coverage?:number; torsoLoss?:number}>> = {};
  if (!card) return predictions;
  const def = cardDef(card.cardId);
  if (!def.needsTarget || def.selfTarget || !def.effect?.damage) return predictions;
  const kind = boost || !canPlayCard(duel, card.uid).ok ? 'overclock' : 'play';
  for (const target of legalTargets(duel, card.uid)) {
    const next = applyInput(duel, { kind, uid: card.uid, side: 'a', target });
    const loss = (k:Slot) => duel.b.pieces[k].hp - next.b.pieces[k].hp;
    const extra = DUEL_SLOTS.filter(k=>k!==target && loss(k)>0);
    const covered = next.log.slice(duel.log.length).some(e=>e.type==='coverage' && e.side==='b');
    predictions[target] = {
      coverage: covered ? (duel.b.pieces.head.marked ? 25 : 50) : undefined,
      torsoLoss: covered ? loss('torso') : undefined,
      direct:loss(target),
      total:extra.reduce((sum,k)=>sum+loss(k),loss(target)),
      spread:extra.map(k=>SLOT_LABEL[k]+' '+loss(k)).join(' + '),
    };
  }
  return predictions;
}

/** Count only currently legal enemy steps that the chosen action really invalidates. */
export function canceledByTarget(duel: DuelState, card: CardInstance | null, boost: boolean) {
  const result: Partial<Record<Slot, number>> = {};
  if (!card || !cardDef(card.cardId).needsTarget || cardDef(card.cardId).selfTarget) return result;
  const steps = (duel.intention?.steps ?? []).filter(step => !step.resolved && !stepInvalid(duel, step));
  if (!steps.length) return result;
  const kind = boost || !canPlayCard(duel, card.uid).ok ? 'overclock' : 'play';
  for (const target of legalTargets(duel, card.uid)) {
    const next = applyInput(duel, {kind, uid:card.uid, side:'a', target});
    const count = steps.filter(step => stepInvalid(next,step)).length;
    if (count) result[target] = count;
  }
  return result;
}

export function damageByTarget(...args:Parameters<typeof projectDamage>) {
  const projected = projectDamage(...args);
  return Object.fromEntries(Object.entries(projected).map(([k,v])=>[k,v.direct]));
}

export function damageSummary(...args:Parameters<typeof projectDamage>) {
  const projected = projectDamage(...args);
  return DUEL_SLOTS.flatMap(k=>{
    const v = projected[k];
    if (!v) return [];
    const extra = v.spread ? ' + '+v.spread+' = '+v.total : '';
    return [SLOT_LABEL[k]+' '+v.direct+extra];
  }).join(' · ');
}

export function incomingDamage(duel: DuelState) {
  const incoming: Partial<Record<Slot, number>> = {};
  if (duel.phase !== 'playerAction') return incoming;
  // Simula pasar sin reaccionar. Incluye escudo, armadura, roturas y daño sobrante.
  const pass = { kind: 'pass', side: 'a' } as const;
  let result = applyInput(duel, pass);
  for (let i = 0; i < (duel.intention?.steps.length ?? 0); i++) {
    if (result.phase !== 'reactionWindow') break;
    result = applyInput(result, pass);
  }
  for (const slot of DUEL_SLOTS) {
    const loss = duel.a.pieces[slot].hp - result.a.pieces[slot].hp;
    if (loss > 0) incoming[slot] = loss;
  }
  return incoming;
}

function pieceChanges(before: DuelPiece, after: DuelPiece, label: string, showMark: boolean) {
  const lines: string[] = [];
  const slot = SLOT_LABEL[before.slot];
  const damage = before.hp - after.hp;
  const shield = after.shield - before.shield;
  const broken = after.broken && !before.broken;
  if (damage > 0) lines.push(`${slot} ${label} ${before.hp}→${after.hp}${broken ? ' · ROTA' : ''}`);
  if (shield < 0) lines.push(`Escudo −${-shield} en ${slot}`);
  if (after.disabledTtl > before.disabledTtl) lines.push(slot + ' sin conexión');
  if (shield > 0) lines.push(`Escudo +${shield} en ${slot} de ${label}`);
  if (showMark && !before.marked && after.marked) lines.push(`Marca en ${slot} de ${label}`);
  return lines;
}

function summarize(before: DuelState, after: DuelState) {
  const lines: string[] = [];
  const events = after.log.slice(before.log.length);
  const guarded = events.some(e => e.type === 'guard' && e.side === 'a');
  for (const side of ['b', 'a'] as const) {
    const label = side === 'b' ? 'rival' : 'tu bot';
    const showMark = side === 'a' || !guarded;
    for (const slot of DUEL_SLOTS) {
      const from = before[side].pieces[slot];
      const to = after[side].pieces[slot];
      lines.push(...pieceChanges(from, to, label, showMark));
    }
  }
  for (const step of before.intention?.steps ?? []) {
    if (!stepInvalid(before, step) && stepInvalid(after, step))
      lines.unshift('Cancela ' + cardDef(step.cardId).name);
  }
  for (const event of events)
    if ((event.type === 'guard' || event.type === 'passive') && event.text) lines.push(event.text);
    else if(event.type==='coverage') lines.push('Cobertura: '+(event.redirected??0)+' de daño real al torso.');
  if (after.b.heat !== before.b.heat)
    lines.push('Calor rival ' + before.b.heat + ' → ' + after.b.heat);
  if (after.b.overheatedThisRound && !before.b.overheatedThisRound) lines.push('Apagado rival');
  const dh = after.a.heat - before.a.heat;
  const fusion = after.a.overheatedThisRound && !before.a.overheatedThisRound;
  if (dh !== 0) lines.push(`Calor ${before.a.heat}→${after.a.heat}`);
  const de = after.a.energy - before.a.energy;
  if (de !== 0) lines.push(`Energía ${de > 0 ? '+' : ''}${de}`);
  return { lines, fusion };
}

// Offer an example only if it prevents every predicted break, even after later hits.
export function defensiveOption(duel:DuelState, incoming:Partial<Record<Slot,number>>) {
  if (duel.phase !== 'playerAction') return;
  const danger = DUEL_SLOTS.filter(k => (incoming[k] ?? 0)>0 && (incoming[k] ?? 0)>=duel.a.pieces[k].hp);
  if (!danger.length) return;
  for (const card of duel.a.hand) {
    const d = cardDef(card.cardId);
    if (!d.effect?.shield || !canPlayCard(duel,card.uid).ok) continue;
    const target = d.selfTarget ? danger[0] : undefined;
    if (d.needsTarget && (!target || !legalTargets(duel,card.uid).includes(target))) continue;
    const next = applyInput(duel,{kind:'play',side:'a',uid:card.uid,target});
    const loss = incomingDamage(next);
    if (DUEL_SLOTS.every(k=>duel.a.pieces[k].broken || next.a.pieces[k].hp>(loss[k] ?? 0)))
      return {uid:card.uid, name:d.name};
  }
}

// Direct mode never spends an Overclock, targets oneself, or executes a
// newly dangerous forecast without the normal preview and confirmation.
export function directPlay(duel: DuelState, uid: string, target?: Slot): DuelInput | undefined {
  const card = playableHand(duel.a).find(c=>c.uid===uid);
  if (!card || !canPlayCard(duel,uid).ok) return;
  const def = cardDef(card.cardId);
  if (def.reaction || def.selfTarget || (def.needsTarget && (!target || !legalTargets(duel,uid).includes(target)))) return;
  const input = {kind:'play',side:'a',uid,target} as const;
  const forecast = previewTurn(duel,input);
  const after = forecast.after;
  if (forecast.fusion || (after.a.heat > duel.a.heat && after.a.heat >= 80) ||
    after.a.defeated || DUEL_SLOTS.some(k=>after.a.pieces[k].hp < duel.a.pieces[k].hp)) return;
  const beforeThreat = incomingDamage(duel);
  const afterThreat = incomingDamage(after);
  if (DUEL_SLOTS.some(k=>after.a.pieces[k].hp > 0 &&
    (afterThreat[k] ?? 0)>=after.a.pieces[k].hp &&
    ((beforeThreat[k] ?? 0)<duel.a.pieces[k].hp || after.a.energy === 0))) return;
  return input;
}
