// @vitest-environment jsdom
//
// Tests de INTERACCIÓN (RTL) de la pantalla de Combate "Layout A" (U-2b).
//
// Cierran el gating gap que dejó pasar el bug "seleccionar habilidades no funciona":
// renderizan la pantalla REAL (con el provider del store + un bot armado + un rival
// fantasma determinista), hacen CLICK en una carta de habilidad y asertan que el
// ESTADO cambió de verdad (HP de la pieza objetivo baja YA, Cycles bajan YA). Si el
// cableado de `step` se rompiera (volviéramos al "encolar a ciegas"), estos tests
// fallarían: justo lo que faltaba.
//
// Determinismo: el rival es un FANTASMA (seed fija) y el bot del jugador se fabrica
// con una seed fija; la combinación produce un primer turno del jugador con un
// golpe de cabeza que SIEMPRE conecta (verificado headless). jsdom no implementa
// canvas.getContext('2d') → devuelve null; el controller lo tolera (redraw no-op),
// así que la LÓGICA se ejercita igual sin pintar nada.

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

/** Monta la pantalla con el provider del store + el repo inyectado. */
function renderCombat() {
  return render(
    <GameStoreProvider repository={repoWithArmedBot()} now={() => 0}>
      <CombatScreen />
    </GameStoreProvider>,
  );
}

/** Entra a la batalla: espera la hidratación, elige el fantasma y espera la mano. */
async function enterBattle(user: ReturnType<typeof userEvent.setup>) {
  // Tras la hidratación, la pantalla de selección de rival muestra el fantasma.
  const ghostBtn = await screen.findByRole('button', { name: new RegExp(GHOST.label) });
  await user.click(ghostBtn);
  // La batalla arranca: aparece la mano de cartas (la carta de la cabeza).
  await screen.findByRole('button', { name: /Disparo de Precisión/ });
}

describe('CombatScreen — interacción Layout A (feedback real por acción)', () => {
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
    const headCard = screen.getByRole('button', {
      name: /Disparo de Precisión/,
    }) as HTMLButtonElement;
    expect(headCard.disabled).toBe(false);

    // CLICK: debe resolver AL INSTANTE (step) — el bug era que no pasaba nada.
    await user.click(headCard);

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

  it('tras gastar todos los Cycles, una carta de 2 Cycles queda deshabilitada', async () => {
    const user = userEvent.setup();
    renderCombat();
    await enterBattle(user);

    // Con 2 Cycles, la carta de cabeza (2cy) está habilitada.
    const headCard = screen.getByRole('button', {
      name: /Disparo de Precisión/,
    }) as HTMLButtonElement;
    expect(headCard.disabled).toBe(false);

    // Jugar la cabeza gasta los 2 Cycles → se queda a 0.
    await user.click(headCard);

    // Ahora NO alcanza para otra carta de 2 Cycles (Golpe Pesado, brazo der.):
    // debe estar deshabilitada (sin Cycles). Esto cubre "carta no usable".
    await waitFor(() => {
      const heavy = screen.getByRole('button', {
        name: /Golpe Pesado/,
      }) as HTMLButtonElement;
      expect(heavy.disabled).toBe(true);
    });
  });

  it('"Terminar turno" cierra el turno del jugador y pasa a la IA', async () => {
    const user = userEvent.setup();
    renderCombat();
    await enterBattle(user);

    // Al inicio es el turno del jugador y la ronda es la 1.
    expect(document.body.textContent).toContain('Tu turno');
    expect(document.body.textContent).toContain('Ronda 1');

    // Terminar turno → el motor cierra y deja actuar a la IA; vuelve al jugador en
    // una ronda nueva (la IA no mata en un turno). La ronda avanza de 1 a 2.
    const endBtn = screen.getByRole('button', { name: /Terminar turno/ });
    await user.click(endBtn);

    await waitFor(() => {
      // Tras cerrar + IA + reabrir, la ronda avanzó (prueba de que el turno pasó).
      expect(document.body.textContent).toContain('Ronda 2');
    });
    // Y vuelve a ser el turno del jugador (la mano está disponible otra vez).
    expect(document.body.textContent).toContain('Tu turno');
  });
});
