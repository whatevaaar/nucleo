import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { GameStoreProvider } from '../GameStore';
import { bootstrapNewGame } from '../gameState';
import { IncubatorScreen } from './IncubatorScreen';
import { medalKits } from '../../duelo/medalCards';

it('explica la meta y muestra las tres cartas exclusivas de cada medalla antes de elegir',async()=>{
  const save=bootstrapNewGame(17,100);
  const repository={load:async()=>save,save:vi.fn().mockResolvedValue(undefined),clear:vi.fn().mockResolvedValue(undefined)};
  render(<GameStoreProvider repository={repository} now={()=>100}><IncubatorScreen /></GameStoreProvider>);
  expect(await screen.findByText(/gana juntos la Liga del Barrio/)).toBeTruthy();
  expect(screen.queryByText(/Siempre en tu mazo/)).toBeNull();
  for(const medal of ['Oso','Abeja','Gato'] as const){
    fireEvent.click(screen.getByRole('button',{name:medal}));
    const section=screen.getByText('Cartas de '+medal).parentElement!;
    for(const card of medalKits[medal].cards){
      expect(within(section).getByText(card.name,{exact:false})).toBeTruthy();
      expect(within(section).getByText(card.text,{exact:false})).toBeTruthy();
    }
    expect(section.querySelectorAll('p')).toHaveLength(3);
    expect(screen.getByRole('button',{name:medal}).getAttribute('aria-pressed')).toBe('true');
  }
  fireEvent.click(screen.getByRole('button',{name:'Escuchar su recuerdo'}));
  fireEvent.click(screen.getByRole('button',{name:/Elegir a Gato/}));
  expect(await screen.findByLabelText('Nombre del núcleo')).toBeTruthy();
  expect(screen.queryByText('Cartas de Gato')).toBeNull();
});
