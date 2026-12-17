// useBattleController.ts — controlador React de la pantalla de Combate POR TURNOS.
//
// Orquesta la batalla por turnos sobre el motor determinista de combate/:
//   - crea la batalla (createBattle) con el bot del jugador (lado 'a') y el
//     enemigo (lado 'b', IA),
//   - en el turno del jugador: encola habilidades (gastan Cycles) / Overclock y,
//     al pulsar "Terminar turno", avanza UN turno (tick) y resuelve la jugada,
//   - cuando le toca a la IA, avanza su turno automáticamente (tick),
//   - redibuja el HUD con drawBattle tras cada cambio,
//   - al terminar, entrega el BattleState al store (buildBattleResult).
//
// Capa app/UI: la sim sigue siendo determinista por inputs+seed. No hay reloj en
// la lógica de combate: el ritmo es "una decisión por turno" (lento y pensado).
// Comentarios en español; identificadores en inglés.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Bot, Nucleo, Slot } from '../shared';
import type { BattleState, Side } from '../combate';
import {
  createBattle,
  currentTurn,
  enqueueInput,
  getState,
  tick,
} from '../combate';
import {
  attackingSlots,
  combatBotBounds,
  drawBattle,
  drawBot,
  withBattleHp,
} from '../render';
import { attackInputFor, buildBattleResult } from './opponents';

/** El lado del jugador (inputs manuales). El enemigo es el otro (IA). */
const PLAYER_SIDE: Side = 'a';
const ENEMY_SIDE: Side = 'b';

/** Las 5 piezas en orden estable (objetivos y habilidades). */
const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Overclock máxima (el motor la topa a 100). */
const OVERCLOCK_MAX = 100;

/** Vista por habilidad del jugador, lista para pintar botones. */
export interface AbilityView {
  slot: Slot;
  /** Nombre legible de la habilidad (de la AbilityDef). */
  name: string;
  /** Costo en Cycles. */
  cost: number;
  /** Turnos de cooldown restantes (0 = lista). */
  cooldown: number;
  /** true si la pieza está rota (sin habilidad). */
  broken: boolean;
  /** true si requiere elegir objetivo (ofensiva). */
  needsTarget: boolean;
  /** true si puede usarse YA (no rota, sin cooldown, con Cycles suficientes). */
  usable: boolean;
}

/** Vista completa que la pantalla consume para renderizar la UI (no el canvas). */
export interface BattleView {
  /** Ronda actual (1-based). */
  round: number;
  /** true si es el turno del jugador. */
  playerTurn: boolean;
  /** Cycles disponibles del jugador en su turno. */
  cycles: number;
  /** Habilidades del jugador con su estado. */
  abilities: AbilityView[];
  /** Piezas enemigas vivas (objetivos válidos para apuntar). */
  enemyTargets: Slot[];
  /** Overclock del jugador 0..100. */
  overclock: number;
  /** true cuando la overclock está llena y puede liberarse. */
  overclockReady: boolean;
  /** true cuando la batalla terminó (victoria/derrota/abandono). */
  over: boolean;
  /** 'a' si ganó el jugador, 'b' si ganó la IA, null si empate/sin desenlace. */
  winner: Side | null;
}

export interface UseBattleControllerArgs {
  playerBot: Bot;
  playerNucleo: Nucleo;
  enemyBot: Bot;
  enemyNucleo: Nucleo;
  seed: number;
  /** Se invoca una sola vez cuando la batalla termina (entrega al store). */
  onFinished: (battle: BattleState) => void;
}

export interface BattleController {
  /** Ref a conectar al <canvas> donde se dibuja el HUD. */
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  /** Vista reactiva para la UI. */
  view: BattleView;
  /** Encola una habilidad del jugador: pieza propia → pieza objetivo del enemigo. */
  useAbility: (slot: Slot, target: Slot) => void;
  /** Encola la liberación de Overclock del jugador (si está llena). */
  releaseOverclock: () => void;
  /** Termina el turno del jugador: resuelve su jugada y deja actuar a la IA. */
  endTurn: () => void;
  /** Rinde la batalla: la marca terminada con la IA como ganadora y finaliza. */
  surrender: () => void;
}

/** Deriva la vista de UI a partir del BattleState (solo lectura). */
function deriveView(battle: BattleState): BattleView {
  const player = battle.fighters[PLAYER_SIDE];
  const enemy = battle.fighters[ENEMY_SIDE];
  const turn = currentTurn(battle);
  const playerTurn = !battle.over && turn.side === PLAYER_SIDE;
  const cycles = playerTurn ? turn.cyclesLeft : 0;

  const abilities: AbilityView[] = ALL_SLOTS.flatMap((slot) => {
    const ability = player.abilities[slot];
    if (!ability) return [];
    const piece = player.pieces[slot];
    const cooldown = player.cooldowns[slot];
    const usable =
      playerTurn && !piece.broken && cooldown <= 0 && cycles >= ability.cost;
    return [
      {
        slot,
        name: ability.name,
        cost: ability.cost,
        cooldown,
        broken: piece.broken,
        needsTarget: ability.needsTarget,
        usable,
      },
    ];
  });

  const enemyTargets = ALL_SLOTS.filter((s) => !enemy.pieces[s].broken);
  const overclockReady = playerTurn && player.overclock >= OVERCLOCK_MAX;

  return {
    round: turn.round,
    playerTurn,
    cycles,
    abilities,
    enemyTargets,
    overclock: player.overclock,
    overclockReady,
    over: battle.over,
    winner: battle.winner,
  };
}

/**
 * Controlador de la batalla por turnos. Crea la sim una sola vez (por seed/bots)
 * y la avanza turno a turno; cuando toca a la IA, auto-avanza hasta que el turno
 * vuelva al jugador o termine la batalla. Redibuja el canvas tras cada cambio.
 */
export function useBattleController(
  args: UseBattleControllerArgs,
): BattleController {
  const { playerBot, playerNucleo, enemyBot, enemyNucleo, seed, onFinished } = args;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const battleRef = useRef<BattleState | null>(null);
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  const deliveredRef = useRef(false);
  // Bots en refs: el dibujo de los bots los necesita sin re-crear el callback.
  const playerBotRef = useRef(playerBot);
  playerBotRef.current = playerBot;
  const enemyBotRef = useRef(enemyBot);
  enemyBotRef.current = enemyBot;

  const [view, setView] = useState<BattleView>(() => emptyView());

  /**
   * Redibuja el campo: PRIMERO los dos bots prominentes (jugador a la izquierda,
   * enemigo a la derecha con flip) sobre el campo, DESPUÉS el HUD de turnos encima.
   * Las poses salen del HP vivo de cada pieza (withBattleHp ⇒ damaged/broken) y la
   * pose `attack` del último evento del log (el bot que acaba de accionar). No
   * altera el flujo por turnos: solo LEE el BattleState y dibuja.
   */
  const redraw = useCallback(() => {
    const battle = battleRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!battle || !ctx) return;
    const state = getState(battle);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    // Bots sobre el campo (mitad inferior; el HUD vive en la mitad superior).
    const bounds = combatBotBounds(ctx.canvas.width, ctx.canvas.height, 0.5);
    const playerAttacking = attackingSlots(state.log, PLAYER_SIDE);
    const enemyAttacking = attackingSlots(state.log, ENEMY_SIDE);
    drawBot(ctx, withBattleHp(playerBotRef.current, state.fighters[PLAYER_SIDE].pieces), {
      bounds: bounds.a,
      attacking: playerAttacking,
    });
    drawBot(ctx, withBattleHp(enemyBotRef.current, state.fighters[ENEMY_SIDE].pieces), {
      bounds: bounds.b,
      flip: true, // el enemigo mira hacia el jugador.
      attacking: enemyAttacking,
    });

    // Flash de golpe: el lado que ataca este turno tiñe brevemente su zona.
    drawHitFlash(ctx, bounds.a, playerAttacking.length > 0);
    drawHitFlash(ctx, bounds.b, enemyAttacking.length > 0);

    // HUD de turnos (barras de HP/habilidades/overclock) por encima de los bots.
    drawBattle(ctx, state);
  }, []);

  /** Publica la vista + redibuja + entrega el resultado si terminó. */
  const sync = useCallback(() => {
    const battle = battleRef.current;
    if (!battle) return;
    setView(deriveView(battle));
    redraw();
    if (battle.over && !deliveredRef.current) {
      deliveredRef.current = true;
      onFinishedRef.current(battle);
    }
  }, [redraw]);

  /** Avanza turnos de IA hasta que vuelva al jugador o termine. */
  const advanceAiTurns = useCallback((battle: BattleState) => {
    let guard = 0;
    while (!battle.over && battle.activeSide === ENEMY_SIDE && guard < 64) {
      tick(battle);
      guard += 1;
    }
  }, []);

  // --- Arranque de la batalla ------------------------------------------------
  useEffect(() => {
    const battle = createBattle(
      {
        botA: playerBot,
        nucleoA: playerNucleo,
        botB: enemyBot,
        nucleoB: enemyNucleo,
        seed: seed >>> 0,
      },
      { aiSides: { a: false, b: true } },
    );
    battleRef.current = battle;
    deliveredRef.current = false;
    // Si por iniciativa arranca la IA, que juegue hasta cederle el turno al jugador.
    advanceAiTurns(battle);
    sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerBot, playerNucleo, enemyBot, enemyNucleo, seed]);

  // --- Inputs del jugador ----------------------------------------------------
  const useAbility = useCallback(
    (slot: Slot, target: Slot) => {
      const battle = battleRef.current;
      if (!battle || battle.over || battle.activeSide !== PLAYER_SIDE) return;
      enqueueInput(battle, attackInputFor(slot, target, PLAYER_SIDE));
      sync();
    },
    [sync],
  );

  const releaseOverclock = useCallback(() => {
    const battle = battleRef.current;
    if (!battle || battle.over || battle.activeSide !== PLAYER_SIDE) return;
    enqueueInput(battle, { kind: 'overclock', side: PLAYER_SIDE });
    sync();
  }, [sync]);

  const endTurn = useCallback(() => {
    const battle = battleRef.current;
    if (!battle || battle.over || battle.activeSide !== PLAYER_SIDE) return;
    // Cierra el turno del jugador (resuelve su cola) y deja jugar a la IA.
    enqueueInput(battle, { kind: 'endTurn', side: PLAYER_SIDE });
    tick(battle);
    advanceAiTurns(battle);
    sync();
  }, [sync, advanceAiTurns]);

  const surrender = useCallback(() => {
    const battle = battleRef.current;
    if (!battle || battle.over) return;
    battle.over = true;
    battle.winner = ENEMY_SIDE;
    battle.loser = PLAYER_SIDE;
    sync();
  }, [sync]);

  return { canvasRef, view, useAbility, releaseOverclock, endTurn, surrender };
}

/**
 * Feedback de golpe SIMPLE: un flash translúcido sobre la caja del bot que ataca
 * este turno. Puro dibujo de capa UI (no toca el estado del motor). Se desvanece
 * naturalmente porque el próximo redraw (siguiente turno) ya no lo pinta.
 */
function drawHitFlash(
  ctx: CanvasRenderingContext2D,
  bounds: { x: number; y: number; width: number; height: number },
  active: boolean,
): void {
  if (!active) return;
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = '#ffd740';
  ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
  ctx.restore();
}

/** Vista inicial vacía (antes de que el primer sync derive la real). */
function emptyView(): BattleView {
  return {
    round: 1,
    playerTurn: false,
    cycles: 0,
    abilities: [],
    enemyTargets: [...ALL_SLOTS],
    overclock: 0,
    overclockReady: false,
    over: false,
    winner: null,
  };
}

export { buildBattleResult };
