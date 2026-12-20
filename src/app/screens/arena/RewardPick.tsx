import { useLayoutEffect, useRef, useState } from 'react';
import { activeDeck, count, library, type programs } from '../../../duelo/programs';
import type { SaveState } from '../../../shared';
import { ActionArt } from '../../Cartridge';
import { CardButton, programFit } from '../../ProgramInfo';
import { playerLoadout } from '../../gameState';
import { mountedEquipment } from '../../../duelo/setup';
import './rewards.css';

export function RewardPick({choices,save,onClaim}:{
  choices:typeof programs;
  save:SaveState;
  onClaim:(id:string)=>void;
}) {
  const [selected,select] = useState<typeof programs[number]>();
  const dialog=useRef<HTMLDialogElement>(null);
  const book=library(save.library);
  const owned=(id:string)=>count(book.collection,id);
  useLayoutEffect(()=>{
    if(selected) dialog.current?.showModal();
  },[selected]);
  return (
    <div className="reward-pick">
      <p className="reward-label">Elige una carta</p>
      <div className="reward-cards">
        {choices.map(card => (
          <CardButton key={card.id} className="reward-btn" data-family={card.family}
            onRead={()=>select(card)}>
            <ActionArt id={card.id} />
            <strong>{card.name}</strong>
            <span className="reward-meta">{card.cost} ϟ · {card.rare && '★ '}{card.family} · {owned(card.id) ? 'Tienes '+owned(card.id) : 'Nueva'}</span>
            <span>{card.text}</span>
          </CardButton>
        ))}
      </div>
      <button type="button" className="btn skip-reward" onClick={() => onClaim('skip')}>Omitir carta</button>
      {selected && <dialog ref={dialog} className="claim-reader" aria-labelledby="reward-name" onClose={()=>select(undefined)}>
        <ActionArt id={selected.id}/>
        <strong id="reward-name">{selected.name} · {selected.cost} ϟ</strong>
        <p>{selected.text}</p>
        <p className="fit">{programFit(selected.id,activeDeck(book).cards,mountedEquipment(playerLoadout(save),activeDeck(book).cards.length))}</p>
        <small>{selected.family} · Tienes {owned(selected.id)} · Máximo 2 en mazo</small>
        <button className="btn btn--primary" onClick={()=>{dialog.current?.close();onClaim(selected.id);}}>Reclamar carta</button>
        <button className="btn" onClick={()=>dialog.current?.close()}>Volver a comparar</button>
      </dialog>}
    </div>
  );
}
