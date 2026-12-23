import { useRef } from 'react';
import { cardDef, effectiveCost, type DuelState } from '../duelo';
import { signalChoices, styles } from '../duelo/signal';
import { ActionArt } from './Cartridge';

export function Signal({
  duel,
  onCall,
  remembered,
}: {
  remembered?: string;
  duel: DuelState;
  onCall: (uid: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const signal = duel.signal;
  if (!signal?.level || signal.used || duel.phase !== 'playerAction') return null;
  const choices = signalChoices(duel);
  return (
    <>
      <button className="call" onClick={() => dialog.current?.showModal()}>
        Señal · {choices.length}
      </button>
      <dialog className="signal-sheet" aria-label="Señal del núcleo" ref={dialog}>
        <header>
          <strong>
            {duel.a.name} · {styles[signal.focus]}
          </strong>
          <button onClick={() => dialog.current?.close()}>Volver</button>
        </header>
        <p>Una vez por duelo, pide una carta de su medalla o especialidad sin gastar energía. Jugarla cuesta lo habitual.</p>
        {!choices.length && (
          <p>
            {duel.a.overheatedThisRound
              ? 'Núcleo apagado. Espera a la próxima ronda.'
              : 'Sin cartas compatibles disponibles. Puedes guardar la señal para después.'}
          </p>
        )}
        {choices.map((c) => {
          const def = cardDef(c.cardId),
            cost = effectiveCost(duel.a, c.cardId);
          return (
            <button
              key={c.uid}
              className="offer"
              onClick={() => {
                dialog.current?.close();
                onCall(c.uid);
              }}
            >
              <ActionArt id={c.cardId} />
              <span>
                <strong>
                  {def.name} · {cost} de energía
                </strong>
                <small>
                  {signal.favorite===def.id ? '★ Favorita de '+duel.a.name+' · ' : remembered === def.name && '★ Nuestra última señal · '}
                  {c.source === 'leftArm' ? 'Izq. · ' : c.source === 'rightArm' ? 'Der. · ' : ''}
                  {duel.a.deck.includes(c) ? 'Del mazo' : 'Del descarte'}
                  {cost > duel.a.energy ? ' · Energía insuficiente ahora' : ''}
                </small>
                {def.text}
              </span>
            </button>
          );
        })}
      </dialog>
    </>
  );
}
