import type { League } from '../duelo/league';

function challenge(run: League) {
  if (run.wins === 0) return run.titles
    ? '¿Otra copa? No creas que olvidé cómo peleas. Te espero en el tianguis.'
    : 'Remache era puro descarte cuando lo encontré. Hoy quiero que llegue a la azotea. ¿Nos das una pelea de verdad?';
  if (run.wins === 1) return 'Lía me pasó tu pelea. Mientras reconstruye a Remache, Yunque y yo vamos a probar tu defensa.';
  return run.adaptation === 'arms'
    ? 'Recuperé a Remache del banco. Le quitamos el lanzador que rompiste: ahora persigue tu calor y ataca con precisión.'
    : 'Después del tianguis, soldé una coraza frontal al nuevo visor. Si quieres repetir aquel golpe, tendrás que abrirla primero.';
}
function rematch(run: League) {
  if (run.setback === 'quit') return 'Te guardé el lugar. ¿Volvemos a empezar?';
  if (run.setback === 'draw') return 'Ni tú ni yo dimos el último golpe. Terminemos esto.';
  if (run.setback === 'loss') return run.wins === 1
    ? 'Yunque no perdona dos veces el mismo fallo. Cambia tu ritmo y vuelve.'
    : 'No importa que hayas caído. Trae una idea distinta, no solo piezas nuevas.';
}
export function leagueStory(run: League, name: string) {
  if (run.wins === 3) return {
    speaker: 'Lía', line: 'Lía pone la copa en el suelo. Remache empuja un asa hacia ' + name + ' y los dos la levantan.',
    clue: undefined, stakes: undefined,
  };
  const speaker = run.wins === 1 ? 'Bruno' : 'Lía';
  const line = rematch(run) ?? challenge(run);
  const clue = run.wins === 0
    ? { title:'Lanzador', detail:'El primer duelo decide cómo Lía reconstruye a Remache para la final.' }
    : run.wins === 1
      ? { title:'Doble martillo', detail:'Bruno montó dos martillos y una cabeza Escarabajo.' }
      : run.adaptation === 'arms'
        ? { title:'Respuesta a tu desarme', detail:'Lía montó una hoja y piernas arácnidas. Apunta a la cabeza. Con 30+ de calor rastrea el torso y gana 1 energía y 1 carta. Rompe las piernas para cortar el rastreo.' }
        : { title:'Respuesta a tu ataque frontal', detail:'Remache conserva el misil y lleva un visor reforzado.' };
  const stakes = run.wins === 2 ? 'Una victoria para la copa.' : run.wins === 1
    ? 'Si ganas, vuelves a encontrarte con Remache.' : 'Si ganas, avanzas al viaducto.';
  return {speaker,line,clue,stakes};
}
