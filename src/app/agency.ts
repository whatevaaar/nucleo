import type { Nucleo } from '../shared';

export type Answer = 'accept' | 'suggest' | 'later';
export type Traits = { care: number; courage: number; curiosity: number };
export type Decision = { id: string; answer: Answer; line: string; at: number };
export type Agency = { battleCount?: number; last?: Decision; timeline?: Decision[]; traits?: Traits; thread?: { id:string; value:keyof Traits } };
type Choice = { label:string; value:keyof Traits; reply:string };
export type Proposal = { id:string; line:string; choices:Record<Answer, Choice> };
const choice = (label:string,value:keyof Traits,reply:string):Choice => ({label,value,reply});
export const traits = (n:Nucleo):Traits => n.life?.agency?.traits ?? {care:0,courage:0,curiosity:0};

/** Two conversational beats; values are expressed through behavior, never a score UI. */
export function proposal(n: Nucleo): Proposal | undefined {
  if (!n.playerName || !n.medal) return;
  const agency = n.life?.agency;
  const battle = n.life?.keepsakes?.battle;
  const id = battle ? 'battle-' + (agency?.battleCount ?? 0) : 'first';
  if (agency?.thread?.id === id) {
    const value=agency.thread.value;
    return {id:id+':follow',line: {
      care:'Si no pudiéramos estar juntos todo el tiempo, ¿qué debería hacer?',
      courage:'¿Y si ser valiente significa saber cambiar de rumbo?',
      curiosity:'Si encuentro algo que no entiendo, ¿debo decidir por mí mismo?',
    }[value],choices:{
      accept:choice('Cuida de ti y de los demás','care','Entonces también cuidaré de mí.'),
      suggest:choice('Confía en tu propio juicio','courage','Lo intentaré a mi manera.'),
      later:choice('Pregunta y sigue aprendiendo','curiosity','Hay tanto que todavía no conozco.'),
    }};
  }
  if (agency?.last?.id === id || agency?.last?.id === id+':follow' || agency?.timeline?.some(d=>d.id===id)) return;
  const t=traits(n);
  const line = battle
    ? battle.won ? 'Ganamos contra '+battle.rival+'. ¿Qué hace que una victoria importe?'
      : battle.draw ? 'Ninguno ganó. ¿Qué significa eso para nosotros?'
      : 'Perdimos contra '+battle.rival+'. '+(t.care>t.courage?'Me preocupa haberte fallado.':'¿Qué hacemos con lo que salió mal?')
    : {Oso:'Ya sé tu nombre, '+n.playerName+'. ¿Qué significa ser un buen compañero?',
       Abeja:'¡'+n.playerName+'! ¿Qué crees que hace especial a un núcleo?',
       Gato:'Ya sé cómo llamarte. ¿Qué esperas de mí?'}[n.medal];
  return {id,line,choices:{
    accept:choice('Que nos cuidemos, incluso al perder','care',n.medal==='Gato'?'No soy frágil… pero me gusta que estés aquí.':'No quiero dejarte atrás.'),
    suggest:choice('Que nos atrevamos a decidir','courage',n.medal==='Oso'?'Me da miedo a veces. Puedo aprender.':'Quiero tomar mis propias decisiones.'),
    later:choice('Que descubramos cosas nuevas','curiosity','Entonces no tengo que saberlo todo aún.'),
  }};
}
export function decide(n:Nucleo,id:string,answer:Answer,now:number) {
  const p=proposal(n);
  if (!p || p.id!==id || !Object.hasOwn(p.choices,answer)) return;
  const selected=p.choices[answer];
  const current=traits(n);
  const next={...current,[selected.value]:Math.min(4,current[selected.value]+1)};
  const last={id,answer,line:selected.reply,at:now};
  const agency:Agency={...n.life?.agency,traits:next,last,timeline:[last,...(n.life?.agency?.timeline??[])].slice(0,12),
    thread:id.endsWith(':follow')?undefined:{id,value:selected.value}};
  return {agency,line:last.line};
}
