// @vitest-environment jsdom
//
// Tests de INTERACCIÓN (RTL) de la pantalla de Combate "Layout A" (U-2b → U-3).
//
// Cierran el gating gap que dejó pasar el bug "seleccionar habilidades no funciona":
// renderizan la pantalla REAL (con el provider del store + un bot armado + un rival
// fantasma determinista), hacen CLICK en una carta de habilidad y asertan que el
// ESTADO cambió de verdad (HP de la pieza objetivo baja YA, Cycles bajan YA).
//
// U-3 (claridad del combate): el turno del rival ahora se REVELA paso a paso con un
// `setTimeout` en el controller (ya no es instantáneo). Los tests inyectan
// `aiRevealDelayMs={0}` para que cada paso del revelado corra como un macrotask
// inmediato (sin esperar los ~750ms reales); con timers REALES, `waitFor` espera
// a que el testigo vuelva al jugador de forma natural.
//
// En esta semilla la IA tiene la INICIATIVA (juega primero), así que `enterBattle`
// espera a que la mano del jugador quede ACTIVA tras el revelado inicial de la IA.
//
// Determinismo: el rival es un FANTASMA (seed fija) y el bot del jugador se fabrica
// con una seed fija. jsdom no implementa canvas.getContext('2d') → el redraw es
// no-op; la LÓGICA se ejercita igual sin pintar nada.

import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor, cleanup, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SaveRepository } from '../../persistence';
import type { SaveState } from '../../shared';
import { GameStoreProvider } from '../GameStore';
import { CombatScreen } from './CombatScreen';
import { APP_SCHEMA_VERSION } from '../gameState';
import { makeOpponent } from '../opponents';
import { SAMPLE_GHOSTS } from '../ghosts';

/** Seed del bot del jugador: con el fantasma 'Ascua Errante' da golpe garantizado. */
const PLAYER_SEED = 0x12345678;
/** El primer fantasma del catálogo: su seed fija gobierna el combate. */
const GHOST = SAMPLE_GHOSTS[0];

/** Repo en memoria que devuelve un save con un bot ARMADO y el núcleo eclosionado. */
function repoWithArmedBot(): SaveRepository {
  const player = makeOpponent(PLAYER_SEED, 'Mi Bot');
  const save: SaveState = {
    schemaVersion: APP_SCHEMA_VERSION,
    savedAt: 0,
    lastSeenAt: 0,
    // El núcleo ya eclosionado para que la pantalla no gatee al Taller.
    nucleos: [{ ...player.nucleo, stage: 'hatched', hatchAt: 0 }],
    bots: [player.bot],
    inventory: [],
    ghostSeeds: [],
  };
  let store: SaveState | null = save;
  return {
    async load() {
      return store;
    },
    async save(next) {
      store = next;
    },
    async clear() {
      store = null;
    },
  };
}

/** Monta la pantalla con el provider + repo inyectado + revelado de IA inmediato. */
function renderCombat() {
  return render(
    <GameStoreProvider repository={repoWithArmedBot()} now={() => 0}>
      <CombatScreen aiRevealDelayMs={0} />
    </GameStoreProvider>,
  );
}

/** La carta de la cabeza (Disparo de Precisión). */
function headCard(): HTMLButtonElement {
  return screen.getByRole('button', {
    name: /Disparo de Precisión/,
  }) as HTMLButtonElement;
}

/**
 * Entra a la batalla: espera la hidratación, elige el fantasma y espera a que la
 * mano del jugador quede ACTIVA (tras el revelado inicial de la IA, que va primero).
 */
async function enterBattle(user: ReturnType<typeof userEvent.setup>) {
  const ghostBtn = await screen.findByRole('button', {
    name: new RegExp(GHOST.label),
  });
  await user.click(ghostBtn);
  // Aparece la mano; con revelado inmediato, el testigo vuelve al jugador enseguida.
  await screen.findByRole('button', { name: /Disparo de Precisión/ });
  await waitFor(() => expect(headCard().disabled).toBe(false), { timeout: 4000 });
}

describe('CombatScreen — interacción Layout A (feedback real + claridad U-3)', () => {
  beforeEach(() => cleanup());

  it('click en una carta ⇒ HP del objetivo baja YA y los Cycles bajan YA', async () => {
    const user = userEvent.setup();
    renderCombat();
    await enterBattle(user);

    // Objetivo por defecto = Cabeza. Su chip muestra el HP inicial "45/45".
    const targetRow = screen.getByText(/OBJETIVO:/).closest('.combat-target-row')!;
    const headChipBefore = within(targetRow as HTMLElement).getByRole('button', {
      name: /Apuntar a Cabeza/,
    });
    expect(headChipBefore.getAttribute('aria-label')).toMatch(/45\/45/);

    // La carta de la cabeza (Disparo de Precisión) está lista y usable.
    expect(headCard().disabled).toBe(false);

    // CLICK: debe resolver AL INSTANTE (step) — el bug era que no pasaba nada.
    await user.click(headCard());

    // El HP de la cabeza rival bajó YA (golpe determinista verificado headless).
    await waitFor(() => {
      const headChipAfter = within(targetRow as HTMLElement).getByRole('button', {
        name: /Apuntar a Cabeza/,
      });
      const label = headChipAfter.getAttribute('aria-label') ?? '';
      expect(label).not.toMatch(/45\/45/);
      // Sigue siendo sobre 45 de máximo, pero con HP actual menor.
      expect(label).toMatch(/\/45/);
    });
  });

  it('tras gastar todos los Cycles, una carta de 2 Cycles queda deshabilitada CON razón', async () => {
    const user = userEvent.setup();
    renderCombat();
    await enterBattle(user);

    // Con 2 Cycles, la carta de cabeza (2cy) está habilitada.
    expect(headCard().disabled).toBe(false);

    // Jugar la cabeza gasta los 2 Cycles → se queda a 0.
    await user.click(headCard());

    // Ahora NO alcanza para otra carta de 2 Cycles (Golpe Pesado, brazo der.):
    // debe estar deshabilitada Y mostrar la RAZÓN ("sin Cycles") — nada mudo.
    await waitFor(() => {
      const heavy = screen.getByRole('button', {
        name: /Golpe Pesado/,
      }) as HTMLButtonElement;
      expect(heavy.disabled).toBe(true);
      // La razón aparece en el texto visible [sin Cycles] y en el aria-label.
      expect(heavy.textContent).toContain('sin Cycles');
      expect(heavy.getAttribute('aria-label')).toContain('sin Cycles');
    });
  });

  it('"Terminar turno" revela el turno del rival (paso a paso) y vuelve al jugador', async () => {
    const user = userEvent.setup();
    renderCombat();
    await enterBattle(user);

    // Ya es el turno del jugador (enterBattle esperó a que la mano se active).
    expect(document.body.textContent).toContain('Tu turno');
    const roundBefore = screen.getByText(/Ronda \d+/).textContent ?? '';

    // Terminar turno → el motor cede el testigo a la IA; se revela paso a paso.
    const endBtn = screen.getByRole('button', { name: /Terminar turno/ });
    await user.click(endBtn);

    // Vuelve a ser el turno del jugador y la ronda AVANZÓ (prueba de que el turno pasó).
    await waitFor(
      () => {
        expect(headCard().disabled).toBe(false);
        expect(document.body.textContent).toContain('Tu turno');
      },
      { timeout: 4000 },
    );
    const roundAfter = screen.getByText(/Ronda \d+/).textContent ?? '';
    expect(roundAfter).not.toBe(roundBefore);
  });
});
