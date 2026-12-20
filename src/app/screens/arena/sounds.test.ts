import { expect, it } from 'vitest';
import { createDuel, fighterSetup, STARTER_PLAYER } from '../../../duelo';
import { feedback } from './feedback';
import { score } from './sounds';

it('cambia el timbre por arma y la voz de rotura por medalla',()=>{
  const side = fighterSetup('a','n','Riel',STARTER_PLAYER);
  const s = createDuel({seed:45,sideA:side,sideB:side});
  const cue = feedback(s,s);
  cue.hits.push({side:'a',round:1,type:'hit',cardId:'corte'});
  const cut = score(cue,s,s,'Gato');
  cue.hits[0].cardId = 'aplastar';
  expect(score(cue,s,s,'Gato')).not.toEqual(cut);
  cue.breaks.push({type:'piece_broken',side:'a',round:1});
  expect(score(cue,s,s,'Gato')).not.toEqual(score(cue,s,s,'Oso'));
});

it('uses distinct burst, electromagnetic and thermal shutdown cues',()=> {
  const side = fighterSetup('a','n','Riel',STARTER_PLAYER);
  const before = createDuel({seed:45,sideA:side,sideB:side});
  const cue = feedback(before,before);
  cue.hits.push({side:'a',round:1,type:'hit',cardId:'rafaga'});
  const burst = score(cue,before,before,'Oso');
  cue.hits[0].cardId = 'pulso-em';
  const em = score(cue,before,before,'Oso');
  expect(em).not.toEqual(burst);
  cue.shutdowns.push({side:'a',round:1,type:'overheat_shutdown'});
  expect(score(cue,before,before,'Oso').length).toBeGreaterThan(em.length);
});
