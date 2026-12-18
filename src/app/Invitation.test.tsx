import { it, expect, vi, afterEach } from 'vitest';
import { render, fireEvent, act, cleanup } from '@testing-library/react';
import { Invitation } from './Invitation';
import { bootstrapNewGame } from './gameState';
import { experience } from './companion';
const dispatch = vi.fn();
vi.mock('./GameStore', () => ({ useGameStore: () => ({ dispatch }) }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});
for (const medal of ['Oso', 'Gato', 'Abeja'] as const) {
  const n = { ...bootstrapNewGame(123, 100).nucleos[0], medal };
  it(medal + ' completes its own gesture when left alone', () => {
    vi.useFakeTimers();
    const view = render(<Invitation n={n} />);
    act(() => vi.advanceTimersByTime(6900));
    expect(view.container.querySelector('.alone')).toBeTruthy();
    expect(dispatch).not.toHaveBeenCalled();
  });
  it(medal + ' remembers one reply per invitation', () => {
    vi.useFakeTimers();
    const view = render(<Invitation n={n} />);
    act(() => vi.advanceTimersByTime(1600));
    const btn = view.getByRole('button');
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(dispatch).toHaveBeenCalledTimes(1);
    const event = dispatch.mock.calls[0][0].event;
    const result = experience(n, event, 1);
    expect(result.life?.memories.length).toBeGreaterThan(0);
    expect(experience(result, event, 2).life?.memories).toEqual(result.life?.memories);
    if (medal === 'Gato') expect(result.life?.sides.center).toBe(1);
    if (medal === 'Abeja') expect(result.life?.keepsakes?.tune).toEqual([0, 1, 0, 2]);
    if (medal === 'Oso') expect(result.life?.memories.some((m) => m.kind === 'palm')).toBe(true);
  });
}
it('cancels an interrupted offer and its pending timers', () => {
  vi.useFakeTimers();
  const n = { ...bootstrapNewGame(9, 8).nucleos[0], medal: 'Abeja' as const };
  const view = render(<Invitation n={n} />);
  view.unmount();
  expect(vi.getTimerCount()).toBe(0);
});
