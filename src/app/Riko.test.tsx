import { it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PIECE_MODELS } from '../duelo';
import { Riko } from './Riko';
import { DEFAULT_LOADOUT } from './gameState';
it.each(['leftArm', 'rightArm'] as const)('cada arma cambia la silueta en %s', (slot) => {
  const arms = PIECE_MODELS.filter((m) => m.kind === 'arm');
  function render(id: string, broken: boolean) {
    return renderToStaticMarkup(
      <Riko
        parts={{ ...DEFAULT_LOADOUT, [slot]: id }}
        seed={1}
        name="Riko"
        damage={broken ? [slot] : []}
      />,
    );
  }
  expect(new Set(arms.map((m) => render(m.id, false))).size).toBe(arms.length);
  expect(new Set(arms.map((m) => render(m.id, true))).size).toBe(1);
});
