import type { AttackType, Nucleo } from '../shared';
import type { CardInstance, DuelState } from './types';
import { ownerOfMedalCard } from './medalCards';
import { cardDef } from './cards';

export const styles = { shoot: 'Tiro', aim: 'Puntería', melee: 'Cuerpo a cuerpo' };
export const disciplines = Object.keys(styles) as AttackType[];
export const lessons = [
  'Busca una carta de tu especialidad en el mazo.',
  'También puedes recuperarla del descarte.',
  'También puedes pedir una reacción.',
];
export function signalFor(n: Nucleo): {focus: AttackType; level:number; favorite?:string} {
  const focus =
    n.practice ??
    disciplines.reduce((best, k) => (n.affinities[k] > n.affinities[best] ? k : best), disciplines[0]);
  const level = n.bond >= 34 ? 3 : n.bond >= 26 ? 2 : n.bond >= 18 ? 1 : 0;
  return { focus, level, favorite: n.life?.keepsakes?.battles?.favoriteCard };
}
export function matchesSignal(id: string, focus: AttackType, level: number) {
  const def = cardDef(id);
  if (def.reaction) return level >= 3;
  if (focus === 'aim') return ['marcar', 'analizar', 'perforante', 'pulso-em'].includes(id);
  return !!def.effect?.damage && def.tags.includes('melee') === (focus === 'melee');
}
export function signalChoices(s: DuelState): CardInstance[] {
  const skill = s.signal;
  if (
    !skill ||
    skill.level < 1 ||
    skill.used ||
    s.phase !== 'playerAction' ||
    s.a.overheatedThisRound
  )
    return [];
  const pool = skill.level >= 2 ? [...s.a.deck, ...s.a.discard] : s.a.deck;
  // Never expose draw order. Two copies from opposite arms have different tactical value.
  const seen = new Set<string>();
  return pool
    .filter((c) => {
      const key = c.source + ':' + c.cardId;
      const innate = c.sourceModelId==='medal' && !!ownerOfMedalCard(c.cardId);
      const accessible = c.source === 'core'
        ? innate || (c.sourceModelId === 'program' && c.cardId === skill.favorite)
        : !s.a.pieces[c.source].broken && !s.a.pieces[c.source].disabledTtl;
      if (
        !accessible ||
        seen.has(key) ||
        (!innate && !matchesSignal(c.cardId, skill.focus, skill.level))
      )
        return false;
      seen.add(key);
      return true;
    })
    .sort((a,b)=>Number(b.cardId===skill.favorite)-Number(a.cardId===skill.favorite) || a.uid.localeCompare(b.uid));
}
export function callSignal(s: DuelState, uid: string) {
  const card = signalChoices(s).find((c) => c.uid === uid);
  if (!s.signal || !card) return false;
  if (s.a.discard.some(c => c.uid === uid))
    s.log.push({type:'recover',side:'a',round:s.round,recoveredUid:uid});
  s.a.deck = s.a.deck.filter((c) => c.uid !== uid);
  s.a.discard = s.a.discard.filter((c) => c.uid !== uid);
  s.a.hand.push(card);
  s.signal.used = card.cardId;
  s.signal.uid = card.uid;
  s.log.push({
    type: 'signal',
    round: s.round,
    side: 'a',
    cardId: card.cardId,
    source: card.source,
    text: s.a.name + ' te acerca ' + cardDef(card.cardId).name + '.',
  });
  return true;
}
