import { describe, expect, it } from 'vitest';
import { firstDuel } from './firstSession';
import type { SaveState } from '../shared';
describe('first duel guidance', () => {
  const fresh = { nucleos: [] } as unknown as SaveState;
  it('appears only before a first fight', () => {
    expect(firstDuel(fresh)).toBe(true);
    expect(firstDuel({...fresh, matches:1})).toBe(false);
    expect(firstDuel({...fresh, arena:{} as SaveState['arena']})).toBe(false);
  });
});
