import { applyInput, cardDef, createDuel, STARTER_PLAYER, CHATARRA_NOVATA, type CardInstance, type DuelInput, type DuelState } from '../duelo';
import type { Nucleo } from '../shared';

export const PRACTICE_ROUNDS = 3;
export type Lesson = { step: number; focus: 'card' | 'target' | 'play' | 'pass' | 'react' | 'keep'; title: string; detail: string };

/** Real engine with a safe, deliberately weakened sparring partner. No campaign state. */
export function startPractice(n: Pick<Nucleo,'id'|'name'>) {
  const duel = createDuel({
    seed:21,
    sideA:{botId:'practice',nucleoId:n.id,name:n.name,models:STARTER_PLAYER},
    sideB:{botId:'practice-rival',nucleoId:'practice-rival',name:'Chatarra de práctica',models:CHATARRA_NOVATA.models},
    pattern:CHATARRA_NOVATA.pattern,
  });
  // The first announced source can be destroyed with a basic pulse.
  for(const step of duel.intention?.steps ?? []) {
    if(step.source !== 'core') {
      const piece=duel.b.pieces[step.source];
      piece.hp=Math.min(piece.hp,3);
      piece.armor=0;
    }
  }
  return duel;
}

/** Practice ends after at most three rounds. Heat in lesson 2 is explicitly simulated. */
export function practiceMove(duel:DuelState,input:DuelInput) {
  const next=applyInput(duel,input);
  if(next===duel || next.phase==='finished') return next;
  if(next.round > PRACTICE_ROUNDS) return {...next,round:PRACTICE_ROUNDS,phase:'finished' as const,winner:null,draw:false,intention:null};
  if(next.round !== duel.round) {
    // Reset damaged training parts between lessons, without touching the real save.
    // A fresh scenario also prevents a poor first round from blocking lesson two.
    const lesson=startPractice({id:next.a.nucleoId,name:next.a.name});
    return {...lesson,round:next.round,log:next.log,a:{...lesson.a,heat:next.round===2?80:40}};
  }
  return next;
}

/** Round number is the lesson counter. It never moves backwards with card selection. */
export function practiceLesson(duel: DuelState, card: CardInstance | null): Lesson {
  const step=duel.round;
  if (duel.phase === 'reactionWindow') return {
    step, focus: 'react', title: 'Resuelve la amenaza',
    detail: 'Si aparece una reacción compatible, úsala; si no, deja pasar.',
  };
  if (duel.phase === 'endRound') return {
    step, focus: 'keep', title: 'Conserva hasta dos cartas',
    detail: 'Cierra la ronda para pasar a la siguiente lección.',
  };
  if (card) {
    const def = cardDef(card.cardId);
    if (step===2 && !duel.a.overclockUsed && !def.reaction) return {step,focus:'play',title:'Activa Overclock',detail:'Desde 80 calor, una carta de coste ≤2 cuesta 0 y añade 15 calor. Pulsa Overclock antes de jugar.'};
    if (def.needsTarget) return {
      step, focus: 'target', title: 'Apunta a una pieza',
      detail: def.selfTarget ? 'Toca una pieza resaltada de tu robot.' : 'Toca una pieza resaltada. Romper la fuente del ataque lo cancela.',
    };
    return {
      step, focus: 'play', title: def.reaction ? 'Prepara ' + def.name : 'Ejecuta ' + def.name,
      detail: def.reaction ? 'Pulsa Preparar antes de pasar para que reaccione al ataque compatible.' : 'Pulsa Jugar y observa el cambio de energía o calor.',
    };
  }
  const played = duel.log.some(e => e.round === duel.round && e.side === 'a' && e.type === 'card_played');
  if (!played) return {
    step, focus: 'card', title: step===1?'Elige una carta · desarma':step===2?'Elige una carta · Overclock':'Elige una carta · controla el calor',
    detail: step===1?'Prueba Pulso básico contra el brazo que anuncia un ataque.':step===2?'Simulamos 80 calor. Elige una carta y prueba Overclock.':'Usa Enfriar: a 100 de calor te apagas.',
  };
  return {
    step, focus: 'pass', title: 'Ataca otra vez o pasa turno',
    detail: 'Las reacciones se preparan antes de pasar. El daño previsto aparece en cada pieza.',
  };
}
