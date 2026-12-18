import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { GameStoreProvider, useGameStore } from './GameStore';
import { bootstrapNewGame } from './gameState';
import type { SaveRepository } from '../persistence';

const initial = bootstrapNewGame(17, 100);
function Probe() {
  const { state, saving, dispatch } = useGameStore();
  if (!state.save) return null;
  return (
    <button onClick={() => dispatch({ type: 'skipHatch', now: 200 })}>
      {saving ? 'Pendiente' : 'Listo'}
    </button>
  );
}

function mount(overrides: Partial<SaveRepository>) {
  const repo = {
    load: async () => initial,
    save: vi.fn().mockResolvedValue(undefined),
    clear: vi.fn(),
    ...overrides,
  };
  render(<GameStoreProvider repository={repo} now={() => 100}><Probe /></GameStoreProvider>);
  return repo;
}

it('un error de lectura nunca escribe una partida nueva y permite recuperar el original', async () => {
  const load = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue(initial);
  const repo = mount({ load });
  await screen.findByRole('alert');
  expect(repo.save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Reintentar'));
  await screen.findByText('Listo');
  expect(repo.save).toHaveBeenCalledWith(initial);
});

it('una versión futura queda intacta', async () => {
  const repo = mount({ load: async () => ({ ...initial, schemaVersion: 99 }) });
  expect((await screen.findByRole('alert')).textContent).toContain('intacta');
  expect(repo.save).not.toHaveBeenCalled();
  expect(repo.clear).not.toHaveBeenCalled();
});

it('reintenta exactamente el cambio fallido sin volver a cargar', async () => {
  const load = vi.fn().mockResolvedValue(initial);
  const save = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error())
    .mockResolvedValue(undefined);
  mount({ load, save });
  fireEvent.click(await screen.findByText('Listo'));
  await screen.findByRole('alert');
  expect(screen.getByText('Pendiente')).toBeTruthy();
  fireEvent.click(screen.getByText('Reintentar'));
  await screen.findByText('Listo');
  expect(save.mock.calls[2][0]).toBe(save.mock.calls[1][0]);
  expect(load).toHaveBeenCalledTimes(1);
});

it('serializa escrituras y mantiene el aviso de salida hasta confirmar la última', async () => {
  let finish!: () => void;
  const first = new Promise<void>(resolve => { finish = resolve; });
  const save = vi.fn().mockReturnValueOnce(first).mockResolvedValue(undefined);
  mount({ save });
  fireEvent.click(await screen.findByText('Pendiente'));
  expect(save).toHaveBeenCalledTimes(1);
  const unload = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  expect(unload()).toBe(false);
  finish();
  await screen.findByText('Listo');
  expect(save).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(unload()).toBe(true));
});
