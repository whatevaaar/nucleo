import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RewardPick } from './RewardPick';
import { bootstrapNewGame } from '../../gameState';
import { activeDeck, library, LIMIT, programs } from '../../../duelo/programs';

const choice=programs.find(c=>c.rare)!;
beforeEach(()=>{
  Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:function(this:HTMLDialogElement){this.open=true;}});
  Object.defineProperty(HTMLDialogElement.prototype,'close',{configurable:true,value:function(this:HTMLDialogElement){this.open=false;this.dispatchEvent(new Event('close'));}});
});
afterEach(cleanup);

it.each([true,false])('reclama o equipa una recompensa elegible (equipar=%s)',equip=>{
  const onClaim=vi.fn();
  render(<RewardPick choices={[choice]} save={bootstrapNewGame(17,100)} onClaim={onClaim}/>);
  fireEvent.click(screen.getByRole('button',{name:new RegExp(choice.name)}));
  fireEvent.click(screen.getByRole('button',{name:equip?/Equipar · mano inicial/:/Reclamar carta/}));
  expect(onClaim).toHaveBeenCalledWith(...(equip?[choice.id,true]:[choice.id]));
});

it('con mazo lleno conserva la recompensa pero no permite equiparla',()=>{
  const save=bootstrapNewGame(17,100);
  const book=library(save.library);
  const deck=activeDeck(book);
  const full={...deck,cards:Array.from({length:LIMIT},(_,i)=>deck.cards[i%deck.cards.length])};
  const onClaim=vi.fn();
  render(<RewardPick choices={[choice]} save={{...save,library:{...book,decks:book.decks.map(d=>d.name===deck.name?full:d)}}} onClaim={onClaim}/>);
  fireEvent.click(screen.getByRole('button',{name:new RegExp(choice.name)}));
  expect(screen.queryByRole('button',{name:/Equipar · mano inicial/})).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:/Volver a comparar/}));
  expect(onClaim).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'Omitir carta'}));
  expect(onClaim).toHaveBeenCalledWith('skip');
});
