import { blueprints, available } from '../duelo/blueprints';
import { pieceModel } from '../duelo';
import { ownedModels } from './gameState';
import { PixelArt } from './PixelArt';
import type { SaveState } from '../shared';

export function Goal({save,rival}:{save:SaveState;rival:string}) {
  const plan = available(rival,ownedModels(save));
  if (!plan) return null;
  return <div className="plan-tip plan-preview"><PixelArt kind="part" id={plan.model}/><span><b>Plano de {pieceModel(plan.model).name}</b><br/>{plan.instruction}</span></div>;
}

export function Plans({save}:{save:SaveState}) {
  const owned = ownedModels(save);
  const total = blueprints.filter(p => owned.includes(p.model)).length;
  return <details className="blueprints">
    <summary>Planos del barrio · {total}/{blueprints.length}</summary>
    {blueprints.map(p => <div key={p.model}>
      <PixelArt kind="part" id={p.model}/>
      <span><b>{pieceModel(p.model).name}</b><br/>
        {owned.includes(p.model) ? '✓ Disponible para equipar' : p.place+' · '+p.instruction}
      </span>
    </div>)}
    {save.firstChange !== undefined && <p>Primer cambio de equipo · {save.firstChange === 0 ? 'Antes de pelear' : 'Tras ' + save.firstChange + (save.firstChange === 1 ? ' duelo' : ' duelos')}.</p>}
  </details>;
}
