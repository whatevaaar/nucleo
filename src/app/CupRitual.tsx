import type { Nucleo } from '../shared';
import type { League } from '../duelo/league';
import { Cup } from './screens/Cup';

const origins = {
  Oso: 'Te envuelve los dedos con sus manoplas. Esta vez están calientes.',
  Abeja: 'Deja caer seis tornillos en la copa. Cada uno suena distinto.',
  Gato: 'De espaldas, silba las tres notas del tejado. Te mira en el reflejo de la copa.',
};

export const rituals = {
  echo: 'Golpean el borde por turnos. Dos toques suyos, uno tuyo.',
  hold: 'Sostienen la copa hasta que deja de temblarle la mano.',
};
export type Ritual = keyof typeof rituals;

export function CupRitual({n,run,choose,close}:{
  n:Nucleo; run:League; choose:(ritual:Ritual)=>void; close:()=>void;
}) {
  const done = run.ritual?.title === run.titles;
  const echo = run.ritual ? run.ritual.kind === 'echo' : n.medal !== 'Oso';
  const prompt = echo ? 'Da dos toques al borde y espera.' : 'Te reserva un asa.';
  return <div className="agency-dialogue cup-ritual">
    <Cup />
    <h2>{n.name} · Copa {run.titles}</h2>
    {done && run.ritual ? <>
      <blockquote>{rituals[run.ritual.kind]}</blockquote>
      <button onClick={close}>Volver juntos</button>
    </> : <>
      <blockquote>{origins[n.medal ?? 'Oso']} {prompt}</blockquote>
      <button onClick={()=>choose(echo?'echo':'hold')}>{echo?'Contestar con un toque':'Tomar el otro lado'}</button>
      <button onClick={()=>choose(echo?'hold':'echo')}>{echo?'Ofrecerle la mano':'Proponer un ritmo'}</button>
    </>}
  </div>;
}
