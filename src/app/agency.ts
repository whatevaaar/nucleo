import type { Nucleo } from '../shared';

export type Answer = 'accept' | 'suggest' | 'later';
export type Activity = 'radio' | 'play' | 'rest';
export type Proposal = { id: string; line: string; accept: string; suggest: string; activity: Activity; alternative: Activity; refusal?: string; reply: string };
export type Decision = { id: string; answer: Answer; line: string; at: number };
export type Agency = { battleCount?: number; last?: Decision; timeline?: Decision[] };

export function proposal(n: Nucleo): Proposal | undefined {
  if (!n.playerName || !n.medal) return;
  const life = n.life;
  const battle = life?.keepsakes?.battle;
  const count = life?.agency?.battleCount ?? 0;
  const id = battle ? 'battle-' + count : 'first';
  if (life?.agency?.last?.id === id || life?.agency?.timeline?.some(d => d.id === id)) return;
  if (battle && !battle.won && !battle.draw) {
    const lines = {
      Oso: ['Hoy me pesan los brazos. ¿Te quedas conmigo?', 'Quiero descansar primero. Después entrenamos.'],
      Gato: ['Perdimos contra ' + battle.rival + '. Dame un minuto.', 'Está bien. Probemos otro ritmo.'],
      Abeja: ['Perdí el compás contra ' + battle.rival + '. ¿Lo buscamos juntos?', '¡Sí! Vamos a buscar un ritmo distinto.'],
    }[n.medal];
    return { id, line: lines[0], accept: n.medal === 'Abeja' ? 'Tocar juntos' : 'Sentarnos juntos',
      suggest: 'Proponer entrenar', activity: n.medal === 'Abeja' ? 'radio' : 'rest', alternative: 'play',
      refusal: n.medal === 'Oso' ? lines[1] : undefined, reply: lines[1] };
  }
  const line = battle ? (battle.draw ? 'No terminó como esperaba. ' : '¡Lo hicimos contra ' + battle.rival + '! ')
    + (n.medal === 'Abeja' ? 'Quiero recordar este compás.' : n.medal === 'Gato' ? 'Quiero probar una señal distinta.' : '¿Nos quedamos un rato aquí?')
    : { Oso: 'Ya sé tu nombre, ' + n.playerName + '. ¿Nos sentamos juntos?',
        Gato: 'Ya sé cómo llamarte. ¿Me enseñas otro ritmo?', Abeja: '¡' + n.playerName + '! ¿Inventamos una melodía?' }[n.medal];
  const activity = { Oso: 'rest', Gato: 'play', Abeja: 'radio' }[n.medal] as Activity;
  return { id, line, accept: { rest: 'Sentarnos juntos', radio: 'Tocar juntos', play: 'Jugar juntos' }[activity],
    suggest: activity === 'play' ? 'Proponer música' : 'Proponer jugar',
    activity, alternative: activity === 'play' ? 'radio' : 'play',
    reply: n.medal === 'Gato' ? 'De acuerdo. Pero yo elijo la próxima vez.' : '¡Vale! Hagamos eso.' };
}

export function decide(n: Nucleo, id: string, answer: Answer, now: number) {
  const p = proposal(n);
  if (!p || p.id !== id || !['accept','suggest','later'].includes(answer)) return;
  const line = answer === 'later' ? 'Está bien. Aquí estaré.' : answer === 'accept'
    ? (p.activity === 'rest' ? 'Así está bien. Gracias por quedarte.' : '¡Vamos!') : p.reply;
  const activity = answer === 'later' ? undefined : answer === 'accept' ? p.activity : p.refusal ? p.activity : p.alternative;
  const last = { id, answer, line, at: now };
  const agency = { ...n.life?.agency, last, timeline: [last, ...(n.life?.agency?.timeline ?? [])].slice(0,12) };
  return { agency, activity, line, refused: answer === 'suggest' && !!p.refusal };
}
