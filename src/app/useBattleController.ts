// useBattleController.ts — controlador React de la pantalla de Combate POR TURNOS.
//
// Orquesta la batalla por turnos sobre el motor determinista de combate/ con
// FEEDBACK REAL POR ACCIÓN (Opción B del rebote, COMBAT_UI §3):
//   - crea la batalla (createBattle) con el bot del jugador (lado 'a') y el
//     enemigo (lado 'b', IA),
//   - al tocar una CARTA: enqueueInput + step + sync ⇒ la resolución (daño, HP,
//     Cycles, overclock, estados) ocurre YA, con el turno aún ABIERTO,
//   - al pulsar "Terminar turno": endTurn + tick cierran el turno y la IA actúa,
//   - redibuja la escena (bots grandes + HUD diegético) tras cada cambio,
//   - al terminar, entrega el BattleState al store (buildBattleResult).
//
// Capa app/UI: la sim sigue siendo determinista por inputs+seed. No hay reloj en
// la lógica de combate: el ritmo es "una decisión por turno" (lento y pensado).
// Comentarios en español; identificadores en inglés.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Bot, Nucleo, Slot } from '../shared';
import type { BattleState, Side } from '../combate';
import {
  BASE_CYCLES,
  createBattle,
  currentTurn,
  enqueueInput,
  getState,
  step,
  tick,
} from '../combate';
import {
  attackingSlots,
  battleScene,
  drawBattle,
  drawBot,
  pieceAtPoint,
  withBattleHp,
} from '../render';
import { attackInputFor, buildBattleResult } from './opponents';
import {
  AI_REVEAL_DELAY_MS,
  shouldRevealAiTurn,
  turnPhaseFor,
  type TurnPhase,
} from './turnReveal';
import {
  translateCombatLog,
  COMBAT_LOG_LINES,
  type CombatLogLine,
} from './combatLog';

/** El lado del jugador (inputs manuales). El enemigo es el otro (IA). */
const PLAYER_SIDE: Side = 'a';
const ENEMY_SIDE: Side = 'b';

/** Las 5 piezas en orden estable (objetivos y habilidades). */
const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Overclock máxima (el motor la topa a 100). */
const OVERCLOCK_MAX = 100;

/** Vista por habilidad del jugador, lista para pintar una CARTA. */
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
  /** Texto corto del efecto de la carta (p.ej. "daño alto", "-50% daño"). */
  effect: string;
  /**
   * RAZÓN por la que la carta está deshabilitada (vacío si es usable). Textos:
   * "rota", "enfriando N", "sin Cycles", "no es tu turno". Para que ningún disabled
   * quede mudo (feedback de playtest).
   */
  disabledReason: string;
}

/** HP de una pieza enemiga, para el selector de objetivo del DOM. */
export interface EnemyPieceView {
  slot: Slot;
  hp: number;
  maxHp: number;
  broken: boolean;
}

/** Vista completa que la pantalla consume para renderizar la UI (no el canvas). */
export interface BattleView {
  /** Ronda actual (1-based). */
  round: number;
  /**
   * Fase del turno para el banner: 'player' (puedes actuar), 'enemy' (se está
   * revelando el turno del rival) u 'over' (terminó). Mientras se revela el turno
   * del rival, `playerTurn` es false aunque el motor ya haya pasado el testigo.
   */
  phase: TurnPhase;
  /** true si es el turno del jugador. */
  playerTurn: boolean;
  /** Cycles disponibles del jugador en su turno. */
  cycles: number;
  /** Cycles base del turno (para pintar los pips: llenos vs gastados). */
  cyclesMax: number;
  /** Habilidades del jugador con su estado (cartas). */
  abilities: AbilityView[];
  /** Piezas enemigas vivas (objetivos válidos para apuntar). */
  enemyTargets: Slot[];
  /** HP por pieza enemiga (las 5), para el selector de objetivo. */
  enemyPieces: EnemyPieceView[];
  /** Pieza enemiga actualmente apuntada. */
  target: Slot;
  /** Overclock del jugador 0..100. */
  overclock: number;
  /** true cuando la overclock está llena y puede liberarse. */
  overclockReady: boolean;
  /** true cuando la batalla terminó (victoria/derrota/abandono). */
  over: boolean;
  /** 'a' si ganó el jugador, 'b' si ganó la IA, null si empate/sin desenlace. */
  winner: Side | null;
  /** Log de combate traducido (últimas líneas legibles, más reciente al final). */
  log: CombatLogLine[];
}

export interface UseBattleControllerArgs {
  playerBot: Bot;
  playerNucleo: Nucleo;
  enemyBot: Bot;
  enemyNucleo: Nucleo;
  seed: number;
  /** Se invoca una sola vez cuando la batalla termina (entrega al store). */
  onFinished: (battle: BattleState) => void;
  /**
   * Delay (ms) entre revelaciones de turnos de la IA. Por defecto
   * AI_REVEAL_DELAY_MS (~750ms). Inyectable para tests (p.ej. 0, revelado inmediato
   * pero aún asíncrono, para asertar con timers reales sin esperar de verdad).
   */
  aiRevealDelayMs?: number;
}

export interface BattleController {
  /** Ref a conectar al <canvas> donde se dibuja la escena + HUD diegético. */
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  /** Vista reactiva para la UI. */
  view: BattleView;
  /**
   * Juega una habilidad del jugador AL INSTANTE (feedback real): encola el input,
   * resuelve con step (daño/HP/Cycles ocurren YA) y redibuja. El turno sigue
   * ABIERTO. El objetivo se toma del apuntado actual (o el pasado si se da).
   */
  useAbility: (slot: Slot, target?: Slot) => void;
  /** Libera la Overclock del jugador AL INSTANTE (si está llena): step + redraw. */
  releaseOverclock: () => void;
  /** Termina el turno del jugador: cierra (endTurn+tick) y deja actuar a la IA. */
  endTurn: () => void;
  /** Rinde la batalla: la marca terminada con la IA como ganadora y finaliza. */
  surrender: () => void;
  /** Fija la pieza enemiga apuntada (selector de objetivo). */
  setTarget: (slot: Slot) => void;
  /** Apunta a la pieza enemiga bajo un punto del canvas (tap en el escenario). */
  aimAtPoint: (canvasX: number, canvasY: number) => void;
}

/** Texto corto de efecto por slot, para la cara de la carta. */
function effectTextFor(slot: Slot): string {
  switch (slot) {
    case 'head':
      return 'daño alto · preciso';
    case 'leftArm':
      return 'daño · esquivable';
    case 'rightArm':
      return 'daño pesado';
    case 'torso':
      return '-50% daño recibido';
    case 'legs':
      return 'evade + 1 Cycle';
    default:
      return '';
  }
}

/**
 * Deriva la vista de UI a partir del BattleState (solo lectura).
 * @param aimed     Pieza enemiga apuntada actualmente (se mantiene en el controller).
 * @param revealing true si la UI está revelando el turno del rival (timer en vuelo):
 *                  bloquea las cartas y marca la fase 'enemy' aunque el testigo del
 *                  motor ya haya vuelto al jugador entre pasos.
 */
function deriveView(
  battle: BattleState,
  aimed: Slot,
  revealing: boolean,
): BattleView {
  const player = battle.fighters[PLAYER_SIDE];
  const enemy = battle.fighters[ENEMY_SIDE];
  const turn = currentTurn(battle);
  const phase = turnPhaseFor(
    { over: battle.over, activeSide: battle.activeSide },
    PLAYER_SIDE,
    revealing,
  );
  // Es "mi turno jugable" solo si la fase es 'player' (ni revelando ni IA ni fin).
  const playerTurn = phase === 'player';
  const cycles = playerTurn ? turn.cyclesLeft : 0;

  const abilities: AbilityView[] = ALL_SLOTS.flatMap((slot) => {
    const ability = player.abilities[slot];
    if (!ability) return [];
    const piece = player.pieces[slot];
    const cooldown = player.cooldowns[slot];
    const usable =
      playerTurn && !piece.broken && cooldown <= 0 && cycles >= ability.cost;
    // Razón del disabled (prioridad: no-turno → rota → enfriando → sin Cycles).
    // El orden refleja "lo más bloqueante primero": ni siquiera es tu turno, etc.
    let disabledReason = '';
    if (!usable) {
      if (!playerTurn) disabledReason = 'turno del rival';
      else if (piece.broken) disabledReason = 'rota';
      else if (cooldown > 0) disabledReason = `enfriando ${cooldown}`;
      else disabledReason = 'sin Cycles';
    }
    return [
      {
        slot,
        name: ability.name,
        cost: ability.cost,
        cooldown,
        broken: piece.broken,
        needsTarget: ability.needsTarget,
        usable,
        effect: effectTextFor(slot),
        disabledReason,
      },
    ];
  });

  const enemyTargets = ALL_SLOTS.filter((s) => !enemy.pieces[s].broken);
  const enemyPieces: EnemyPieceView[] = ALL_SLOTS.map((slot) => {
    const piece = enemy.pieces[slot];
    return { slot, hp: piece.hp, maxHp: piece.maxHp, broken: piece.broken };
  });
  // El apuntado efectivo cae al primer objetivo vivo si el guardado ya murió.
  const target = enemyTargets.includes(aimed)
    ? aimed
    : (enemyTargets[0] ?? aimed);
  const overclockReady = playerTurn && player.overclock >= OVERCLOCK_MAX;

  return {
    round: turn.round,
    phase,
    playerTurn,
    cycles,
    cyclesMax: BASE_CYCLES,
    abilities,
    enemyTargets,
    enemyPieces,
    target,
    overclock: player.overclock,
    overclockReady,
    over: battle.over,
    winner: battle.winner,
    log: translateCombatLog(battle.log, PLAYER_SIDE, COMBAT_LOG_LINES),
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
  // Delay del revelado en un ref (lo leen los setTimeout sin re-crear callbacks).
  const revealDelayRef = useRef(args.aiRevealDelayMs ?? AI_REVEAL_DELAY_MS);
  revealDelayRef.current = args.aiRevealDelayMs ?? AI_REVEAL_DELAY_MS;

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
  // Pieza enemiga apuntada. Vive en un ref (lo lee redraw sin re-crear callbacks)
  // y se refleja en la vista (deriveView) para la UI. Por defecto, la cabeza.
  const targetRef = useRef<Slot>('head');
  // Revelado paso a paso del turno del rival: `revealingRef` = hay un timer en vuelo
  // mostrando acciones enemigas; `aiTimerRef` guarda el handle para limpiarlo al
  // desmontar / terminar. Mientras revela, las cartas quedan bloqueadas (fase 'enemy').
  const revealingRef = useRef(false);
  const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /**
   * Redibuja la ESCENA (Layout A): PRIMERO los dos bots GRANDES (jugador izq,
   * enemigo der con flip), DESPUÉS el HUD DIEGÉTICO encima (HP de cabeza + pieza
   * apuntada + estados sobre cada bot). Las poses salen del HP vivo (withBattleHp
   * ⇒ damaged/broken) y de la pose `attack` del último evento del log. Solo LEE el
   * BattleState: no altera el flujo por turnos.
   */
  const redraw = useCallback(() => {
    const battle = battleRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!battle || !ctx) return;
    const state = getState(battle);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    // Escena: los bots ocupan casi todo el canvas (son el protagonista, §2).
    const scene = battleScene(ctx.canvas.width, ctx.canvas.height);
    const playerAttacking = attackingSlots(state.log, PLAYER_SIDE);
    const enemyAttacking = attackingSlots(state.log, ENEMY_SIDE);
    drawBot(ctx, withBattleHp(playerBotRef.current, state.fighters[PLAYER_SIDE].pieces), {
      bounds: scene.a,
      attacking: playerAttacking,
    });
    drawBot(ctx, withBattleHp(enemyBotRef.current, state.fighters[ENEMY_SIDE].pieces), {
      bounds: scene.b,
      flip: true, // el enemigo mira hacia el jugador.
      attacking: enemyAttacking,
    });

    // Flash de golpe: el lado que ataca este turno tiñe brevemente su zona.
    drawHitFlash(ctx, scene.a, playerAttacking.length > 0);
    drawHitFlash(ctx, scene.b, enemyAttacking.length > 0);

    // HUD diegético (HP de cabeza + pieza apuntada + estados) sobre los bots.
    drawBattle(ctx, state, { scene, aimedTarget: targetRef.current });
  }, []);

  /** Publica la vista + redibuja + entrega el resultado si terminó. */
  const sync = useCallback(() => {
    const battle = battleRef.current;
    if (!battle) return;
    setView(deriveView(battle, targetRef.current, revealingRef.current));
    redraw();
    if (battle.over && !deliveredRef.current) {
      deliveredRef.current = true;
      onFinishedRef.current(battle);
    }
  }, [redraw]);

  /** Cancela cualquier revelado de IA en vuelo (desmontaje / fin / rendición). */
  const clearAiTimer = useCallback(() => {
    if (aiTimerRef.current !== null) {
      clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    revealingRef.current = false;
  }, []);

  /**
   * REVELA el turno del rival PASO A PASO (en vez de instantáneo): ejecuta UN `tick()`
   * de IA, hace `sync()` (redibuja ⇒ pose de ataque + flash + efecto) y, si el testigo
   * sigue en el enemigo, agenda el siguiente con un delay. El motor es el mismo (solo
   * cambia CUÁNDO se corre cada tick); al volver al jugador, apaga `revealing` y
   * sincroniza para reabrir la mano. Limpia el timer previo antes de agendar.
   */
  const revealNextAiTurn = useCallback(() => {
    const battle = battleRef.current;
    if (!battle) return;
    aiTimerRef.current = null;
    tick(battle);
    const snap = { over: battle.over, activeSide: battle.activeSide };
    if (shouldRevealAiTurn(snap, ENEMY_SIDE)) {
      // Aún queda rival por revelar: mantenemos `revealing` y agendamos el próximo paso.
      revealingRef.current = true;
      sync();
      aiTimerRef.current = setTimeout(revealNextAiTurn, revealDelayRef.current);
    } else {
      // Volvió al jugador (o terminó): cerramos el revelado y reabrimos la mano.
      revealingRef.current = false;
      sync();
    }
  }, [sync]);

  /**
   * Arranca el revelado del turno del rival: si el testigo está en el enemigo, agenda
   * el primer paso tras un delay (para que el jugador vea el corte "tu turno → rival").
   * Si no hay nada que revelar, no hace nada.
   */
  const startAiReveal = useCallback(() => {
    const battle = battleRef.current;
    if (!battle) return;
    const snap = { over: battle.over, activeSide: battle.activeSide };
    if (!shouldRevealAiTurn(snap, ENEMY_SIDE)) return;
    revealingRef.current = true;
    sync();
    clearAiTimer();
    revealingRef.current = true;
    aiTimerRef.current = setTimeout(revealNextAiTurn, revealDelayRef.current);
  }, [sync, clearAiTimer, revealNextAiTurn]);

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
    clearAiTimer();
    sync();
    // Si por iniciativa arranca la IA, revélalo paso a paso (no instantáneo).
    startAiReveal();
    // Al desmontar (o re-crear la batalla), corta cualquier revelado en vuelo.
    return () => clearAiTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerBot, playerNucleo, enemyBot, enemyNucleo, seed]);

  // --- Selección de objetivo -------------------------------------------------
  const setTarget = useCallback(
    (slot: Slot) => {
      const battle = battleRef.current;
      // Solo apunta a piezas enemigas vivas; ignora las rotas.
      if (battle && battle.fighters[ENEMY_SIDE].pieces[slot].broken) return;
      targetRef.current = slot;
      sync();
    },
    [sync],
  );

  const aimAtPoint = useCallback(
    (canvasX: number, canvasY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const scene = battleScene(canvas.width, canvas.height);
      const slot = pieceAtPoint(scene.b, canvasX, canvasY);
      if (slot) setTarget(slot);
    },
    [setTarget],
  );

  // --- Inputs del jugador (FEEDBACK REAL vía step) ---------------------------
  const useAbility = useCallback(
    (slot: Slot, target?: Slot) => {
      const battle = battleRef.current;
      // Bloquea inputs mientras se revela el turno del rival (timer en vuelo).
      if (
        !battle ||
        battle.over ||
        revealingRef.current ||
        battle.activeSide !== PLAYER_SIDE
      )
        return;
      // El objetivo efectivo: el pasado, o el apuntado actual. El motor cae al
      // primer enemigo vivo si la pieza está rota/ausente (habilidades de ataque),
      // y lo ignora en las de utilidad (Guardia/Reposición).
      const aimed = target ?? targetRef.current;
      enqueueInput(battle, attackInputFor(slot, aimed, PLAYER_SIDE));
      // step: RESUELVE la acción YA (daño/HP/Cycles/overclock), turno ABIERTO.
      step(battle);
      sync();
    },
    [sync],
  );

  const releaseOverclock = useCallback(() => {
    const battle = battleRef.current;
    if (
      !battle ||
      battle.over ||
      revealingRef.current ||
      battle.activeSide !== PLAYER_SIDE
    )
      return;
    enqueueInput(battle, { kind: 'overclock', side: PLAYER_SIDE });
    // step: aplica el stun+escudo al instante, sin cerrar el turno.
    step(battle);
    sync();
  }, [sync]);

  const endTurn = useCallback(() => {
    const battle = battleRef.current;
    if (
      !battle ||
      battle.over ||
      revealingRef.current ||
      battle.activeSide !== PLAYER_SIDE
    )
      return;
    // Cierra el turno del jugador (endTurn + tick): pasa el testigo a la IA SIN
    // resolverla todavía. El redibujo muestra "Turno del rival…"; luego el revelado
    // paso a paso (startAiReveal) corre los ticks de IA uno a uno con delay.
    enqueueInput(battle, { kind: 'endTurn', side: PLAYER_SIDE });
    tick(battle);
    startAiReveal();
    // Si el testigo volvió al jugador de inmediato (sin turno de IA), sync lo refleja.
    if (!revealingRef.current) sync();
  }, [sync, startAiReveal]);

  const surrender = useCallback(() => {
    const battle = battleRef.current;
    if (!battle || battle.over) return;
    clearAiTimer();
    battle.over = true;
    battle.winner = ENEMY_SIDE;
    battle.loser = PLAYER_SIDE;
    sync();
  }, [sync, clearAiTimer]);

  return {
    canvasRef,
    view,
    useAbility,
    releaseOverclock,
    endTurn,
    surrender,
    setTarget,
    aimAtPoint,
  };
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
    phase: 'player',
    playerTurn: false,
    cycles: 0,
    cyclesMax: BASE_CYCLES,
    abilities: [],
    enemyTargets: [...ALL_SLOTS],
    enemyPieces: ALL_SLOTS.map((slot) => ({ slot, hp: 0, maxHp: 0, broken: false })),
    target: 'head',
    overclock: 0,
    overclockReady: false,
    over: false,
    winner: null,
    log: [],
  };
}

export { buildBattleResult };
