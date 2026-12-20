import { medals, type Medal } from '../../medals';
import { type Tone } from '../../synth';
import { actionKind, impactTier, type feedback } from './feedback';
import type { DuelState } from '../../../duelo';

const timbres:Record<ReturnType<typeof actionKind>,Tone[]> = {
  shot:[[0,1100,135,.18]],
  burst:[[0,1024,200,.09,'square'],[.055,900,140,.09,'square'],[.11,780,100,.11,'square']],
  em:[[0,1550,220,.16,'triangle'],[.035,770,330,.13,'sawtooth',.055],[.12,1,1,.12,'noise']],
  cool:[[0,260,490,.2,'triangle'],[.09,1,1,.19,'noise',.035],[.18,580,830,.17,'triangle']],
  fire:[[0,290,70,.23,'sawtooth'],[.04,1,1,.24,'noise']],
  slash:[[0,350,1850,.13,'triangle',.11],[.07,1,1,.12,'noise']],
  hammer:[[0,175,65,.14,'triangle',.14],[.18,97,32,.31,'square',.08]],
  block:[[0,524,524,.2],[.045,786,786,.19,'triangle',.08]],
  evade:[[0,880,1640,.09,'triangle'],[.07,1200,345,.12,'triangle']],
};
export function score(cue:ReturnType<typeof feedback>, before:DuelState, after:DuelState, animal:Medal) {
  const tones:Tone[] = [];
  const notes = medals[animal].notes;
  const id = cue.played?.cardId;
  const kind = actionKind(id);
  if (!cue.hits.length && ['block','evade','em','cool'].includes(kind)) tones.push(...timbres[kind]);
  else if (id && !cue.hits.length) tones.push([0,330,660,.11]);
  cue.hits.forEach((hit,i) => {
    const time = i * .23;
    for (const [t,...rest] of timbres[actionKind(hit.cardId)]) tones.push([time+t,...rest]);
    const tier=impactTier(hit);
    if(tier==='blocked') tones.push([time+.23,610,290,.09,'triangle',.07]);
    else if(tier==='heavy') tones.push([time+.23,1,1,.17,'noise',.14],[time+.23,132,42,.18,'triangle',.13]);
    else tones.push([time+.23,1,1,tier==='light'?.065:.105,'noise',tier==='light'?.045:.09]);
  });
  if (cue.breaks.length) {
    for (const beat of new Set(cue.breakBeats)) {
      const time = beat * .23;
      tones.push([time+.27,1,1,.26,'noise',.13],[time+.31,445,49,.38,'sawtooth']);
    }
    if (cue.breaks.some(e => e.side === 'a')) tones.push([.42,notes[1],notes[0]/2,.25]);
  }
  if (cue.shuffle) for (let i=0;i<6;i++) tones.push([cue.mixDelay+i*.055,1,1,.04,'noise',.06]);
  if (cue.discarded) tones.push([0,420,190,.065]);
  if (cue.exiled) tones.push([.06,860,55,.2,'triangle']);
  for (let i=0;i<cue.draw;i++) tones.push([cue.dealDelay+.205+i*.055,535+i*80,700+i*80,.05,'square',.026]);
  if (before.a.heat < 90 && after.a.heat >= 90) tones.push([.3,880,880,.11],[.47,880,880,.11]);
  if (cue.shutdowns.length) {
    const time = .26 + Math.max(0, cue.hits.length-1)*.23;
    tones.push([time,180,39,.36,'sawtooth',.12],[time+.08,1,1,.3,'noise',.08],
      [time+.37,170,90,.21,'triangle',.05]);
  }
  if (after.phase === 'finished') notes.forEach((hz,i) => {
    const pitch = after.winner === 'a' ? hz * 2 : hz / 2;
    tones.push([.68+Math.max(0,cue.hits.length-1)*.23+i*.12,pitch,pitch,.21]);
  });
  return tones;
}
