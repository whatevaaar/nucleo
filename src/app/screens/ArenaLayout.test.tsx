import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveState } from '../../shared';
import type { SaveRepository } from '../../persistence';
import { GameStoreProvider, useGameStore } from '../GameStore';
import { bootstrapNewGame, gameReducer, INITIAL_STATE } from '../gameState';
import { ArenaScreen } from './ArenaScreen';
import { CareScreen } from './CareScreen';

function companion() {
  let state = gameReducer(INITIAL_STATE, {type:'hydrate', save:bootstrapNewGame(21,100)});
  state = gameReducer(state, {type:'insertMedal', medal:'Oso', now:100});
  return gameReducer(state, {type:'rename', name:'Tacho', now:100});
}

function CurrentScreen() {
  const {state} = useGameStore();
  return state.practice || state.save?.arena ? <ArenaScreen /> : <CareScreen />;
}

function mount(save: SaveState) {
  const repository: SaveRepository = {
    load: async () => save,
    save: vi.fn().mockResolvedValue(undefined),
    clear: vi.fn().mockResolvedValue(undefined),
  };
  return render(<GameStoreProvider repository={repository} now={()=>100}><CurrentScreen /></GameStoreProvider>);
}

async function expectStage(container: HTMLElement) {
  await waitFor(()=>expect(container.querySelector('.ring-stage')).not.toBeNull());
  const ring = container.querySelector('.ring')!;
  const stage = ring.querySelector('.ring-stage')!;
  const forecast = ring.querySelector('.ring-forecast')!;
  const actions = ring.querySelector('.compact-actions')!;
  expect(Array.from(ring.children)).toEqual([forecast,stage,actions]);
  expect(stage.querySelectorAll('.fighter')).toHaveLength(2);
  expect(stage.querySelector('[data-side=player] .riko')).not.toBeNull();
  expect(stage.querySelector('[data-side=enemy] .riko')).not.toBeNull();
  expect(actions.textContent).toContain('Pasar turno');
  return forecast;
}

// jsdom has no layout observer; actual resize/geometry is covered in Playwright.
beforeEach(() => vi.stubGlobal('ResizeObserver', class {
  observe() {}
  disconnect() {}
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Contrato DOM de Arena', () => {
  it('mantiene el cierre y título fuera del contenido desplazable, y permite entrar al tutorial', async () => {
    const view = mount(companion().save!);
    fireEvent.click(await screen.findByRole('button',{name:/Arena/}));
    const tray = view.container.querySelector('.tray[data-panel=league]')!;
    const content = tray.querySelector('.tray-scroll')!;
    expect(tray.querySelector(':scope > h2')?.textContent).toBe('Arena');
    expect(tray.querySelector(':scope > .exit')).not.toBeNull();
    expect(content.querySelector('.exit')).toBeNull();
    expect(content.querySelector('.league-ticket')).not.toBeNull();
    expect(content.querySelectorAll('.rival')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button',{name:'Volver al banco'}));
    expect(view.container.querySelector('.tray')).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:/Arena/}));
    fireEvent.click(screen.getByRole('button',{name:/Tutorial de combate/}));
    await expectStage(view.container);
    expect(screen.getByText('Práctica de combate')).toBeTruthy();
  }, 10000);

  it.each(['boost','unstable'] as const)('separa el aviso de calibración %s de los robots y los comandos', async calibration => {
    const state = companion();
    const started = gameReducer({...state, save:{...state.save!,nextCalibration:calibration}},
      {type:'start', rival:'puno-de-hierro', now:100});
    const view = mount(started.save!);
    const forecast = await expectStage(view.container);
    expect(forecast.querySelector('.calibration-badge')?.textContent).toContain(calibration==='boost' ? '+6 escudo' : '+12 calor');
    fireEvent.click(screen.getByRole('button',{name:/^Enfriar,/}));
    expect(screen.getByRole('button',{name:/Jugar ·/})).toBeTruthy();
    expect(forecast.querySelector('.intent-tokens')).not.toBeNull();
  });

  it('en ronda par, la guardia permanece en el pronóstico y nunca dentro de la escena', async () => {
    const started = gameReducer(companion(), {type:'start', rival:'puno-de-hierro', now:100});
    const save = started.save!;
    const view = mount({...save, arena:{...save.arena!, round:2}});
    const forecast = await expectStage(view.container);
    expect(forecast.querySelector('.guard-tip')?.textContent).toContain('Guardia');
    expect(forecast.querySelector('.calibration-badge')).toBeNull();
  });
});
