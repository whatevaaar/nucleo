import { cardDef, type PieceModel } from '../../duelo';
import type { Slot } from '../../shared';
import { mountedEquipment } from '../../duelo/setup';
import { matchesSignal, signalFor } from '../../duelo/signal';

type Kit = Record<Slot, PieceModel>;
export function profile(kit: Kit, programs: string[], skill: ReturnType<typeof signalFor>,omit?:Partial<Record<Slot,number>>) {
  const pieces = mountedEquipment(kit,programs.length,omit);
  const hardware = pieces.flatMap(p => p.cards);
  const deck = [...hardware, ...programs].map(cardDef);
  const curve = [0, 1, 2, 3].map(cost => deck.filter(c => c.cost === cost).length);
  const heat = deck.reduce((sum,c) => sum + (c.effect?.selfHeat ?? 0), 0);
  const cool = deck.reduce((sum,c) => sum + (c.effect?.selfCool ?? 0), 0);
  const calls = hardware.filter(id => matchesSignal(id, skill.focus, skill.level)).length;
  const ids = new Set(deck.map(c => c.id));
  const passives = new Set(pieces.map(p => p.passive));
  const combos = [
    passives.has('cat-pounce') && ids.has('replegarse') && 'Replegarse · +4 daño esta ronda',
    passives.has('mantis-hunt') && ids.has('marcar') && 'Consumir marca · roba 1',
    passives.has('shell-salvage') && ids.has('despiece') && 'Despiece de brazo · +12 escudo',
    passives.has('thermal-cycle') && heat > 0 && 'Cruzar a 70–99 · +1 energía por ronda',
    passives.has('siege') && (ids.has('vigia') || ids.has('guardia')) && 'Escudo en cabeza · Obús +5',
    passives.has('blade-evade-bonus') && ids.has('esquivar') && ids.has('corte') && 'Esquivar · siguiente Corte +5',
    passives.has('scout-mark-bonus') && ids.has('marcar') && 'Primer ataque contra marca +4',
  ].filter((x): x is string => typeof x === 'string');
  return { curve, heat, cool, calls, combos, reactions:deck.filter(c=>c.reaction).length };
}

export function change(a:number, b:number) {
  return a === b ? String(b) : a + '→' + b;
}

export function tradeoffs(before:ReturnType<typeof profile>, after:ReturnType<typeof profile>) {
  const lines:string[]=[];
  const delta = after.reactions-before.reactions;
  if(delta) lines.push((delta>0 ? 'Ganas ' : 'Pierdes ')+Math.abs(delta)+(Math.abs(delta)===1?' reacción':' reacciones'));
  const heavy = after.curve.slice(2).reduce((a,b)=>a+b,0) - before.curve.slice(2).reduce((a,b)=>a+b,0);
  if (heavy) lines.push((heavy>0?'+':'−')+Math.abs(heavy)+(Math.abs(heavy)===1?' carta':' cartas')+' de coste ≥2');
  const heat = after.heat - before.heat;
  if (heat) lines.push(heat>0 ? 'Más calor al jugar (+'+heat+' en el mazo)' : 'Menos calor al jugar (−'+Math.abs(heat)+' en el mazo)');
  return lines;
}

/** Compare actual mounted combinations, not the potential of unmounted cards. */
export function comboDelta(before:ReturnType<typeof profile>, after:ReturnType<typeof profile>) {
  return [
    ...after.combos.filter(c=>!before.combos.includes(c)).map(c=>'Ganas: '+c),
    ...before.combos.filter(c=>!after.combos.includes(c)).map(c=>'Pierdes: '+c),
  ];
}
