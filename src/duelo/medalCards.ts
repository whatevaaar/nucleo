import type { Nucleo } from '../shared';
import type { CardDef } from './types';

type Medal = NonNullable<Nucleo['medal']>;
type MedalCard = CardDef & { art: string };

export const medalKits: Record<Medal, { style: string; cards: MedalCard[] }> = {
  Oso: { style: 'Protección y aguante', cards: [
    { id: 'oso-instinto', name: 'Instinto', cost: 1, tags: [], text: '10 escudo a una pieza propia. Roba 1.', needsTarget: true, selfTarget: true, effect: { shield: { amount: 10, target: 'chosen' }, draw: 1 }, art: 'guardia' },
    { id: 'oso-abrazo', name: 'Abrazo de acero', cost: 1, tags: [], text: '8 escudo a cabeza. −15 calor.', effect: { shield: { amount: 8, target: 'head' }, selfCool: 15 }, art: 'placa' },
    { id: 'oso-zarpazo', name: 'Zarpazo', cost: 2, tags: ['melee'], text: '20 daño. −10 calor.', needsTarget: true, effect: { damage: 20, selfCool: 10 }, art: 'aplastar' },
  ] },
  Abeja: { style: 'Precisión y cadenas de cartas', cards: [
    { id: 'abeja-rastro', name: 'Rastro', cost: 1, tags: [], text: 'Marca una pieza rival. Roba 1.', needsTarget: true, effect: { mark: true, draw: 1 }, art: 'marcar' },
    { id: 'abeja-aguijon', name: 'Aguijón', cost: 1, tags: ['guided'], text: '10 daño. Ignora armadura.', needsTarget: true, effect: { damage: 10, ignoreArmor: true }, art: 'perforante' },
    { id: 'abeja-zumbido', name: 'Zumbido', cost: 0, tags: [], exhaust: true, text: 'Roba 2. Exiliar.', effect: { draw: 2 }, art: 'rafaga' },
  ] },
  Gato: { style: 'Movilidad y oportunismo', cards: [
    { id: 'gato-salto', name: 'Salto', cost: 1, tags: ['mobility'], mobility: true, text: 'Movilidad. 8 escudo a cabeza. Roba 1.', effect: { shield: { amount: 8, target: 'head' }, draw: 1 }, art: 'replegarse' },
    { id: 'gato-acecho', name: 'Acecho', cost: 1, tags: ['melee', 'dodgeable'], text: '8 daño; 16 si usaste movilidad esta ronda.', needsTarget: true, effect: {damage: 8, conditional: { when: 'selfMobilityUsed', bonus: {damage:16} } }, art: 'emboscar' },
    { id: 'gato-reflejo', name: 'Reflejo', cost: 1, tags: ['reaction', 'mobility'], mobility: true, text: 'Prepara: cancela el próximo ataque esquivable.', reaction: { cancels: 'dodgeable' }, art: 'esquivar' },
  ] },
};
export const medalCards = Object.values(medalKits).flatMap(kit=>kit.cards);
export function cardsOfMedal(medal?: Medal): MedalCard[] {
  return medal ? medalKits[medal].cards : [];
}
export function ownerOfMedalCard(id: string): Medal | undefined {
  return (Object.keys(medalKits) as Medal[]).find(m=>medalKits[m].cards.some(c=>c.id===id));
}
