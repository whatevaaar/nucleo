import { expect, it } from 'vitest';
import { leagueStory } from './leagueStory';
import { opening, opponent } from '../duelo/league';
it('expone la consecuencia concreta de los dos armados de la final', () => {
  const head = { ...opening, wins:2 as const, adaptation:'head' as const };
  const arms = { ...head, adaptation:'arms' as const };
  expect(leagueStory(head,'Tuerca').clue?.detail).toMatch(/misil.*visor reforzado/);
  expect(leagueStory(arms,'Tuerca').clue?.detail).toMatch(/hoja.*piernas arácnidas/);
  expect(opponent(head).models.rightArm.id).toBe('lanzador');
  expect(opponent(arms).models.rightArm.id).toBe('hoja');
});
it('cambia el diálogo por retirada, empate, derrota y nueva temporada', () => {
  const base = leagueStory(opening,'Tuerca');
  for(const setback of ['quit','draw','loss'] as const) {
    const retry = leagueStory({...opening,setback},'Tuerca');
    expect(retry.line).not.toBe(base.line);
    expect(retry.clue).toEqual(base.clue);
  }
  expect(leagueStory({...opening,titles:1},'Tuerca').line).toMatch(/Otra copa/);
  expect(leagueStory({...opening,wins:1},'Tuerca').speaker).toBe('Bruno');
  expect(leagueStory({...opening,wins:3},'Tuerca').line).toMatch(/Tuerca/);
});
