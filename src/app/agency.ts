import type { Nucleo } from '../shared';
import type { BattleStory } from './ritual';

export type Answer = 'accept' | 'suggest' | 'later';
export type Activity = 'radio' | 'play' | 'rest' | 'repair';
export type Proposal = { id: string; line: string; accept: string; suggest: string; activity: Activity; alternative: Activity; refusal?: string; reply: string };
export type Decision = { id: string; answer: Answer; line: string; at: number };
export type Agency = { battleCount?: number; last?: Decision; timeline?: Decision[] };

function returnProposal(n: Nucleo, battle: BattleStory, id: string, medal: NonNullable<Nucleo['medal']>): Proposal | undefined {
  // A damaged win is a shared moment, not another generic invitation to play.
  // Before learning the player's name, communicate through gestures instead of speech.
  if (battle.damage?.length && battle.won && !battle.repaired) {
    const piece = battle.damage[0];
    const line = !n.playerName
      ? n.name + ' señala ' + piece + ' y te acerca una herramienta. (o.o)?'
      : { Oso: 'Faltó ' + piece + ' al final, pero volviste conmigo. ¿Me ayudas?',
        Abeja: piece + ' dejó de responder contra ' + battle.rival + '. ¿Lo ajustamos juntos?',
        Gato: 'No fue elegante perder ' + piece + '. Ven, ayúdame a arreglarlo.' }[medal];
    return { id, line, accept: 'Reparar juntos', suggest: 'Sentarnos primero', activity: 'repair',
      alternative: 'rest', reply: n.playerName ? 'Un momento juntos. Luego al banco.' : '(˘.˘)' };
  }
  if (battle.won && battle.fused) {
    const line = n.playerName
      ? { Oso:'Me asustó quedarme sin energía por el calor. Quédate un rato.',
        Abeja:'Perdí el compás cuando el reactor se apagó. ¿Recuperamos el nuestro?',
        Gato:'Ese apagón no me gustó nada. Necesito un minuto.' }[medal]
      : n.name + ' toca el reactor y se sienta a tu lado. (>.<)';
    return { id, line, accept: 'Sentarnos juntos', suggest:'Proponer música', activity:'rest',
      alternative:'radio', reply: n.playerName ? 'Sí, algo tranquilo.' : '♪' };
  }
  if (battle.won && battle.headHp !== undefined && battle.headHp <= 12) {
    const line = n.playerName ? 'Casi no salimos de la pelea con ' + battle.rival + '. ¿Me acompañas un momento?'
      : n.name + ' se acerca despacio. Le tiemblan las manos. (ó.ò)';
    return {id,line,accept:'Sentarnos juntos',suggest:'Proponer música',activity:'rest',
      alternative:'radio',reply:n.playerName?'Un compás tranquilo nos vendría bien.':'♪'};
  }
  if (battle.won && battle.assist) {
    const line = n.playerName ? 'Escuché tu señal para ' + battle.assist + '. Quiero volver a practicarla.'
      : n.name + ' repite el gesto de ' + battle.assist + ' y busca tu mirada. (^.^)!';
    return {id,line,accept:'Practicar juntos',suggest:'Proponer música',activity:'play',
      alternative:'radio',reply:n.playerName?'¡Al mismo ritmo!':'♪'};
  }
  if (battle.surrendered && battle.won) {
    const line = n.playerName ? 'Ya no podía seguir. Hicimos bien en parar.' : n.name+' baja las armas y te mira. (•ᴗ•)';
    return {id,line,accept:'Sentarnos juntos',suggest:'Proponer música',activity:'rest',
      alternative:'radio',reply:n.playerName?'Gracias por quedarte.':'♪'};
  }
  if (!n.playerName) {
    const line = battle.won ? n.name+' te busca para celebrar. (^.^)!'
      : n.name+' se sienta cerca de ti, en silencio. (ó.ò)';
    return {id,line,accept:'Sentarnos juntos',suggest:'Proponer música',activity:'rest',
      alternative:'radio',reply:'♪'};
  }
}

export function proposal(n: Nucleo): Proposal | undefined {
  if (!n.medal) return;
  const life = n.life;
  const battle = life?.keepsakes?.battle;
  if (!n.playerName && !battle) return;
  const count = life?.agency?.battleCount ?? 0;
  const id = battle ? 'battle-' + count : 'first';
  if (life?.agency?.last?.id === id || life?.agency?.timeline?.some(d => d.id === id)) return;
  const specific = battle && returnProposal(n, battle, id, n.medal);
  if (specific) return specific;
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
  const activity = ({ Oso: 'rest', Gato: 'play', Abeja: 'radio' } as const)[n.medal];
  return { id, line, accept: { rest: 'Sentarnos juntos', radio: 'Tocar juntos', play: 'Jugar juntos' }[activity],
    suggest: activity === 'play' ? 'Proponer música' : 'Proponer jugar',
    activity, alternative: activity === 'play' ? 'radio' : 'play',
    reply: n.medal === 'Gato' ? 'De acuerdo. Pero yo elijo la próxima vez.' : '¡Vale! Hagamos eso.' };
}

export function decide(n: Nucleo, id: string, answer: Answer, now: number) {
  const p = proposal(n);
  if (!p || p.id !== id || !['accept','suggest','later'].includes(answer)) return;
  const line = answer === 'later' ? (n.playerName ? 'Está bien. Aquí estaré.' : '(·.·)') : answer === 'accept'
    ? (p.activity === 'rest' ? (n.playerName ? 'Así está bien. Gracias por quedarte.' : '(˘.˘)') : p.activity === 'repair' ? (n.playerName ? 'Te alcanzo la herramienta.' : '(^.^)/') : (n.playerName ? '¡Vamos!' : '(^.^)!')) : p.reply;
  const activity = answer === 'later' ? undefined : answer === 'accept' ? p.activity : p.refusal ? p.activity : p.alternative;
  const last = { id, answer, line, at: now };
  const agency = { ...n.life?.agency, last, timeline: [last, ...(n.life?.agency?.timeline ?? [])].slice(0,12) };
  return { agency, activity, line, refused: answer === 'suggest' && !!p.refusal };
}
