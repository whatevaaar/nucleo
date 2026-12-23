import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveState } from '../../shared';
import { applyInput } from '../../duelo';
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
beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  });
  vi.stubGlobal('matchMedia', () => ({matches:true}));
  Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:function(this: HTMLDialogElement){this.open=true;}});
  Object.defineProperty(HTMLDialogElement.prototype,'close',{configurable:true,value:function(this: HTMLDialogElement){this.open=false;}});
});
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

  it('apuntar no crea comandos redundantes; la carta se deselecciona con su propio botón o Escape', async () => {
    const save = gameReducer(companion(), {type:'start', rival:'puno-de-hierro', now:100}).save!;
    const view = mount(save);
    await expectStage(view.container);
    const actions = view.container.querySelector('.compact-actions')!;
    const commands = () => Array.from(actions.querySelectorAll('button')).map(b=>b.textContent);
    const pulse = screen.getByRole('button',{name:/^Pulso básico,/});
    const cool = screen.getByRole('button',{name:/^Enfriar,/});
    const idle = commands();
    expect(idle).toEqual(['Pasar turno ▸']);
    fireEvent.click(pulse);
    expect(commands()).toEqual(idle);
    expect(pulse.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('button',{name:'Ampliar carta'})).toBeNull();
    expect(screen.queryByRole('button',{name:'Cancelar'})).toBeNull();
    fireEvent.contextMenu(view.container.querySelector('.rack')!);
    expect(view.container.querySelector('dialog.lens')).toBeNull();
    fireEvent.contextMenu(pulse);
    expect(await screen.findByRole('button',{name:'Cerrar carta'})).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Cerrar carta'}));
    expect(pulse.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(cool,{key:'Escape'});
    expect(pulse.getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(pulse,{key:'Escape'});
    expect(pulse.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(cool);
    expect(commands()).toEqual(['Jugar · 1 ϟ']);
    fireEvent.click(cool);
    expect(commands()).toEqual(idle);
    fireEvent.click(pulse);
    fireEvent.click(pulse);
    expect(pulse.getAttribute('aria-pressed')).toBe('false');
  });

  it.each([false,true])('el arrastre respeta la decisión de Overclock (activado: %s)', async boosted => {
    const save = gameReducer(companion(), {type:'start', rival:'puno-de-hierro', now:100}).save!;
    const duel = save.arena!;
    const view = mount({...save,arena:{...duel,a:{...duel.a,heat:90}}});
    await expectStage(view.container);
    const pulse = screen.getByRole('button',{name:/^Pulso básico,/});
    fireEvent.click(pulse);
    const toggle = screen.getByRole('button',{name:'Overclock +15'});
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    if(boosted) {
      fireEvent.click(toggle);
      expect(toggle.getAttribute('aria-pressed')).toBe('true');
      expect(view.container.querySelector('.player .thermo b')?.getAttribute('aria-label')).toBe('Apagado previsto');
    }
    fireEvent.dragStart(pulse,{dataTransfer:{setData:vi.fn()}});
    await act(async()=>{fireEvent.drop(view.container.querySelector('.enemy .part[data-slot=head]')!);});
    expect(view.container.querySelector('.enemy .part[data-slot=head] .hp')?.textContent).toBe('49/52');
    // Both plays hit the same guarded target; only Overclock reaches fusion.
    expect(view.container.querySelector('.player .thermo b')?.textContent).toBe(boosted?'Fusión':'+40% !');
    expect(screen.queryByRole('button',{name:'Overclock +15'})).toBeNull();
  });

  it('no añade un selector Overclock si es la única forma de pagar una carta', async () => {
    const save = gameReducer(companion(), {type:'start', rival:'puno-de-hierro', now:100}).save!;
    const duel = save.arena!;
    const view = mount({...save,arena:{...duel,a:{...duel.a,heat:85,energy:0}}});
    await expectStage(view.container);
    fireEvent.click(screen.getByRole('button',{name:/^Enfriar,/}));
    expect(screen.getByRole('button',{name:'Jugar · 0 ϟ'})).toBeTruthy();
    expect(view.container.querySelectorAll('.compact-actions button')).toHaveLength(1);
    await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Jugar · 0 ϟ'}));});
    expect(screen.queryByRole('button',{name:'Jugar · 0 ϟ'})).toBeNull();
  });

  it('conserva cartas solamente durante el cierre de ronda y anuncia qué carta se eligió', async () => {
    const save = gameReducer(companion(), {type:'start', rival:'puno-de-hierro', now:100}).save!;
    let duel = applyInput(save.arena!,{kind:'pass',side:'a'});
    while(duel.phase==='reactionWindow') duel=applyInput(duel,{kind:'pass',side:'a'});
    expect(duel.phase).toBe('endRound');
    const view = mount({...save,arena:duel});
    await screen.findByRole('button',{name:/Cerrar ronda/});
    expect(view.container.querySelector('.compact-actions')).toBeNull();
    const keep = view.container.querySelector<HTMLButtonElement>('.keep-cards button')!;
    expect(keep.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(keep);
    expect(keep.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(keep);
    expect(keep.getAttribute('aria-pressed')).toBe('false');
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
