import { routes, type Route } from '../../duelo/routes';
import type { League } from '../../duelo/league';

const options = Object.keys(routes) as Route[];
const scenes: Record<Route,string> = {
  street:'Se van a pie por el tianguis; llegan con los motores como estaban.',
  foundry:'Cruzan los hornos. El motor llega encendido, pero ya caliente.',
  bunker:'Se detienen bajo el puente para reforzar la coraza; arrancan con menos energía.',
};
export function RouteChoice({run,select}:{run:League;select:(route:Route)=>void}) {
  if (run.wins !== 1 && run.wins !== 2) return null;
  const route = run.route ?? 'street';
  const locked = run.wins === 2 || !!run.setback;
  const current = routes[route];
  if (locked) return <p className="route-summary">{current.name} · Ronda 1 · {current.effect}</p>;
  return <div className="route-choice">
    <strong>Ruta hasta la final</strong>
    <div role="group" aria-label="Ruta hasta la final">
      {options.map(id=><button key={id} aria-pressed={route===id} onClick={()=>select(id)}>{routes[id].name}</button>)}
    </div>
    <div aria-live="polite"><span className="route-scene">{scenes[route]}</span><strong>Ronda 1 · {current.effect}</strong></div>
    <small>Se fija al pelear contra Yunque.</small>
    {route === "foundry" && run.adaptation === "arms" && <div className="route-risk">Con 30 de calor, Remache activa el rastreo en la final. Corvejones lo evita al inicio.</div>}
  </div>;
}
