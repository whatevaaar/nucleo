import { it, expect } from 'vitest';
import { STARTER_PLAYER, createDuel, fighterSetup, pieceModel } from '.';
import { opening, opponent, type League } from './league';
import { prepareTactic } from './tactics';

function fight(wins: League['wins'], adaptation: League['adaptation'], head: string, legs: string) {
  const r = opponent({...opening,wins,adaptation});
  return createDuel({seed:42,sideA:fighterSetup('player','a','Riko',{
    ...STARTER_PLAYER,head:pieceModel(head),legs:pieceModel(legs)
  }),sideB:fighterSetup(r.id,'b',r.name,r.models),pattern:r.pattern});
}
it('marca el arma adecuada para cada visor',()=>{
  expect(fight(0,undefined,'Mantis-head','Felino-legs').b.pieces.rightArm.marked).toBe(true);
  expect(fight(2,'head','Tanque-head','Felino-legs').b.pieces.leftArm.marked).toBe(true);
});
it('las cadenas necesitan ambos martillos y piernas operativas',()=>{
  const s=fight(1,'head','Mantis-head','Tanque-legs');
  s.round=2;
  const base=s.a.pieces.torso.shield;
  s.a.pieces.legs.disabledTtl=1;
  prepareTactic(s);
  expect(s.a.pieces.torso.shield).toBe(base);
  s.a.pieces.legs.disabledTtl=0;
  prepareTactic(s);
  expect(s.a.pieces.torso.shield).toBe(base+12);
  s.b.pieces.leftArm.broken=true;
  prepareTactic(s);
  expect(s.a.pieces.torso.shield).toBe(base+12);
});
it('enfría antes de comprobar el umbral del rastreo',()=>{
  const s=fight(2,'arms','Mantis-head','Felino-legs');
  s.a.heat=38;
  expect(prepareTactic(s).extraDraw).toBe(0);
  expect(s.a.heat).toBe(28);
  s.a.heat=40;
  expect(prepareTactic(s).extraDraw).toBe(1);
});
