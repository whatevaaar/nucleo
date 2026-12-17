// CareScreen — pantalla Crianza.
// Muestra energy/bond/affinities del núcleo y las 4 acciones de cuidado:
//   - Alimentar (feed), Entrenar (elige AttackType → train), Jugar (play),
//   - Reparar (repairBot sobre el bot actual).
// Cada acción despacha al store (que aplica el mutador puro de crianza/) y
// persiste vía el provider.

import { useState } from 'react';
import type { AttackType } from '../../shared';
import { useGameActions, useGameStore } from '../GameStore';
import { currentBot, primaryNucleo } from '../gameState';
import { StatBar } from './IncubatorScreen';

const ATTACKS: readonly AttackType[] = ['shoot', 'aim', 'melee'];

export function CareScreen() {
  const { state } = useGameStore();
  const actions = useGameActions();
  const [attack, setAttack] = useState<AttackType>('shoot');

  const save = state.save;
  const nucleo = save ? primaryNucleo(save) : undefined;
  const bot = save ? currentBot(save) : undefined;

  if (!nucleo) {
    return <p className="screen-note">Sin núcleo todavía.</p>;
  }

  // HP total del bot (para mostrar cuánto hay que reparar).
  const hp = bot
    ? Object.values(bot.parts).reduce((a, p) => a + p.hp, 0)
    : 0;
  const maxHp = bot
    ? Object.values(bot.parts).reduce((a, p) => a + p.maxHp, 0)
    : 0;
  const damaged = bot ? hp < maxHp : false;

  return (
    <section className="screen screen--left">
      <h2 className="screen-title">Crianza</h2>

      <div className="card">
        <div className="card-row">
          <span className="label">Energy</span>
          <StatBar value={nucleo.energy} />
        </div>
        <div className="card-row">
          <span className="label">Bond</span>
          <StatBar value={nucleo.bond} />
        </div>
        {nucleo.energy < 30 && (
          <p className="warn-text">Energía baja: penalización suave en combate.</p>
        )}
      </div>

      <div className="card">
        <h3 className="card-title">Afinidades</h3>
        {(['shoot', 'aim', 'melee', 'defense'] as const).map((key) => (
          <div className="card-row" key={key}>
            <span className="label">{key}</span>
            <StatBar value={nucleo.affinities[key]} />
          </div>
        ))}
      </div>

      <div className="card">
        <h3 className="card-title">Acciones</h3>
        <div className="action-grid">
          <button type="button" className="btn" onClick={() => actions.feed()}>
            Alimentar
          </button>
          <button type="button" className="btn" onClick={() => actions.play()}>
            Jugar
          </button>
        </div>

        <div className="train-row">
          <select
            className="select"
            value={attack}
            onChange={(e) => setAttack(e.target.value as AttackType)}
            aria-label="Tipo de ataque a entrenar"
          >
            {ATTACKS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn"
            onClick={() => actions.train(attack)}
          >
            Entrenar
          </button>
        </div>

        <div className="card-row">
          <span className="label">Bot HP</span>
          <span className="value value--mono">
            {bot ? `${hp} / ${maxHp}` : 'sin bot'}
          </span>
        </div>
        <button
          type="button"
          className="btn"
          disabled={!bot || !damaged}
          onClick={() => actions.repair()}
        >
          Reparar bot
        </button>
      </div>
    </section>
  );
}
