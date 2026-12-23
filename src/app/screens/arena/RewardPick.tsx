import { useLayoutEffect, useRef, useState } from 'react';
import { activeDeck, count, library, LIMIT, type programs } from '../../../duelo/programs';
import type { SaveState } from '../../../shared';
import { ActionArt, Cartridge } from '../../Cartridge';
import { CardButton } from '../../ProgramInfo';
import './rewards.css';

export function RewardPick({choices,save,onClaim}:{
  choices:typeof programs;
  save:SaveState;
  onClaim:(id:string,equip?:boolean)=>void;
}) {
  const [selected,select] = useState<typeof programs[number]>();
  const dialog=useRef<HTMLDialogElement>(null);
  const book=library(save.library);
  const owned=(id:string)=>count(book.collection,id);
  const deck=activeDeck(book);
  const equip=selected && deck.cards.length<LIMIT && count(deck.cards,selected.id)<2;
  useLayoutEffect(()=>{
    if(selected) dialog.current?.showModal();
  },[selected]);
  return (
    <div className="reward-pick">
      <p className="reward-label">Elige una carta{save.arena?.rewardDiscovery && choices.some(c=>c.rare && !owned(c.id)) && " · Hallazgo"}</p>
      <div className="reward-cards">
        {choices.map(card => (
          <CardButton key={card.id} className="reward-btn" data-family={card.family} data-new={!owned(card.id)}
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
        <div id="reward-name" className="reader-face"><Cartridge id={selected.id} expanded /></div>
        <div className="claim-actions">
          <small>{owned(selected.id) ? 'Tienes '+owned(selected.id) : 'Nueva'} · Máximo 2 en mazo</small>
          {equip && <button className="btn btn--primary" onClick={()=>{dialog.current?.close();onClaim(selected.id,true);}}>Equipar · mano inicial del próximo duelo</button>}
          <button className={equip?'btn':'btn btn--primary'} onClick={()=>{dialog.current?.close();onClaim(selected.id);}}>Reclamar carta · colección</button>
          <button className="btn" onClick={()=>dialog.current?.close()}>Volver a comparar</button>
        </div>
      </dialog>}
    </div>
  );
}
