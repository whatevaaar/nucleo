import { expect, it } from 'vitest';
import { applyInput, createDuel, fighterSetup, STARTER_PLAYER } from './index';

const side = fighterSetup('p','n','Riel',STARTER_PLAYER);

for (const kind of ['play','overclock'] as const) {
  it.each(['guardia','pulso-basico','despiece'] as const)('%s rechaza objetivos rotos y ausentes antes de pagar ('+kind+')', cardId => {
    const duel = createDuel({seed:45,sideA:side,sideB:side});
    duel.a.heat = 80;
    const card = duel.a.hand[0];
    card.cardId = cardId;
    const target = cardId === 'pulso-basico' ? duel.b : duel.a;
    Object.assign(target.pieces.rightArm,{broken:true,hp:0});
    const input = {kind,side:'a' as const,uid:card.uid};
    const snapshot = structuredClone(duel);
    expect(applyInput(duel,input)).toBe(duel);
    expect(applyInput(duel,{...input,target:'rightArm'})).toBe(duel);
    expect(duel).toEqual(snapshot);
    expect(applyInput(duel,{...input,target:'leftArm'}).a.hand).not.toContainEqual(card);
  });
}
