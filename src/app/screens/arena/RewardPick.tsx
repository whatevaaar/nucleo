import type { programs } from '../../../duelo/programs';
import { ActionArt } from '../../Cartridge';
import './rewards.css';

export function RewardPick({choices,onClaim}:{
  choices:typeof programs;
  onClaim:(id:string)=>void;
}) {
  return (
    <div className="reward-pick">
      <p className="reward-label">Elige una carta</p>
      <div className="reward-cards">
        {choices.map(card => (
          <button key={card.id} type="button" className="reward-btn"
            data-family={card.family} onClick={() => onClaim(card.id)}>
            <ActionArt id={card.id} />
            <strong>{card.name}</strong>
            <span className="reward-meta">{card.cost} ϟ · {card.rare && '★ '}{card.family}</span>
            <span>{card.text}</span>
          </button>
        ))}
      </div>
      <button type="button" className="btn skip-reward" onClick={() => onClaim('skip')}>Omitir carta</button>
    </div>
  );
}
