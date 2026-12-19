import { change, profile } from './kit';
import { ActionArt } from '../Cartridge';
import { cardDef } from '../../duelo';

type Profile = ReturnType<typeof profile>;
type Delta = {id:string; delta:number};

export function KitReport({before, after, changes, signal}: {
  before: Profile; after: Profile; changes: Delta[]; signal: string;
}) {
  const lost = before.combos.filter(c => !after.combos.includes(c));
  return (
    <section className="kit-report" aria-label="Efectos en tu mazo">
      <h3>{changes.length ? 'Así cambia tu mazo' : 'Tu mazo'}</h3>
      {changes.length > 0 && (
        <div className="deck-delta" role="status">
          {[1, -1].map(sign => (
            <div key={sign} className={sign > 0 ? 'gain' : 'loss'}>
              <strong>{sign > 0 ? 'Entran' : 'Salen'}</strong>
              {changes.filter(d => d.delta * sign > 0).map(({id, delta}) => (
                <div className="swap-card" key={id}>
                  <ActionArt id={id} />
                  <div>
                    <b>{Math.abs(delta)}× {cardDef(id).name} · {cardDef(id).cost}ϟ</b>
                    <small>{cardDef(id).text}</small>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      <details className="kit-analysis"><summary>Análisis · energía, calor y señal</summary><small>Cartas por coste de energía</small>
      <div className="kit-curve" aria-label="Cartas por coste base">
        {after.curve.map((count, cost) => (
          <div key={cost}>
            <b>{cost}ϟ</b> {change(before.curve[cost],count)}
            <meter min={0} max={20} value={count} aria-label={'Cartas de coste ' + cost} />
          </div>
        ))}
      </div>
      <p>Calor del mazo {change(before.heat, after.heat)} · Enfriamiento {change(before.cool, after.cool)}</p>
      <small>Suma de todas las copias, sin pasivas ni efectos variables.</small>
      <p>Señal · {signal} · {change(before.calls,after.calls)} copias compatibles</p>
      </details>
      {after.combos.map(c => <p key={c} className="gain">{before.combos.includes(c) ? '◆ ' : 'Activas · '}{c}</p>)}
      {lost.map(c => <p key={c} className="loss">Pierdes · {c}</p>)}
    </section>
  );
}
