// useBattleController.ts — controlador React de la pantalla de Combate en vivo.
//
// Orquesta la batalla en TIEMPO REAL sobre el motor determinista de combate/:
//   - crea la batalla (createBattle) con el bot del jugador (lado 'a') y el
//     enemigo (lado 'b', marcado como IA),
//   - conduce la sim con requestAnimationFrame + createFixedLoop: cada frame del
//     reloj real avanza TANTOS ticks fijos como quepan en el tiempo transcurrido,
//   - dibuja cada frame con drawBattle sobre un <canvas>,
//   - expone la vista para la UI (medidores propios, overclock, fin de batalla),
//   - al terminar, ensambla el BattleResult y lo entrega al store existente.
//
// Capa app/UI: AQUÍ SÍ se permite Date.now()/performance.now() y rAF (reloj real).
// La sim pura sigue siendo determinista por inputs+seed; el reloj solo decide
// CUÁNTOS ticks correr, no su contenido.
// Comentarios en español; identificadores en inglés.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Bot, Nucleo, Slot } from '../shared';
import { createFixedLoop, createInputQueue } from '../shared';
import type {
  ActionableSlot,
  BattleState,
  CombatInput,
  MeterPhase,
  Side,
} from '../combate';
import { createBattle, enqueueInput, getState, tick } from '../combate';
import { drawBattle } from '../render';
import { attackInputFor, buildBattleResult } from './opponents';

/** El lado del jugador (inputs manuales). El enemigo es el otro (IA). */
const PLAYER_SIDE: Side = 'a';
const ENEMY_SIDE: Side = 'b';

/** Partes accionables en orden estable para la UI. */
const ACTIONABLE_SLOTS: readonly ActionableSlot[] = [
  'head',
  'leftArm',
  'rightArm',
];
/** Las 5 piezas en orden estable (objetivos posibles). */
const ALL_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Overclock máxima (el motor la topa a 100). */
const OVERCLOCK_MAX = 100;

/** Vista por parte accionable del jugador, lista para pintar botones. */
export interface PartView {
  slot: ActionableSlot;
  phase: MeterPhase;
  /** true si la pieza está rota (no puede accionar). */
  broken: boolean;
  /** true si la parte puede accionarse YA (idle, no rota, con acción). */
  ready: boolean;
}

/** Vista completa que la pantalla consume para renderizar la UI (no el canvas). */
export interface BattleView {
  /** Partes accionables del jugador con su estado de medidor. */
  parts: PartView[];
  /** Piezas enemigas vivas (objetivos válidos para apuntar). */
  enemyTargets: Slot[];
  /** Overclock del jugador 0..100. */
  overclock: number;
  /** true cuando la overclock está llena y puede liberarse. */
  overclockReady: boolean;
  /** true si el jugador tiene al menos una parte lista (es "su turno" de actuar). */
  canAct: boolean;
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
  /** Vista reactiva para la UI (se refresca varias veces por segundo). */
  view: BattleView;
  /** Encola una acción del jugador: parte propia → pieza objetivo del enemigo. */
  attack: (part: ActionableSlot, target: Slot) => void;
  /** Libera la overclock del jugador (si está llena). */
  releaseOverclock: () => void;
  /** Rinde la batalla: la marca terminada con la IA como ganadora y finaliza. */
  surrender: () => void;
}

/** Deriva la vista de UI a partir del BattleState (solo lectura). */
function deriveView(battle: BattleState): BattleView {
  const player = battle.fighters[PLAYER_SIDE];
  const enemy = battle.fighters[ENEMY_SIDE];

  const parts: PartView[] = ACTIONABLE_SLOTS.map((slot) => {
    const meter = player.meters[slot];
    const piece = player.pieces[slot];
    const action = player.stats.actions[slot];
    const ready = meter.phase === 'idle' && !piece.broken && !!action;
    return { slot, phase: meter.phase, broken: piece.broken, ready };
  });

  const enemyTargets = ALL_SLOTS.filter((s) => !enemy.pieces[s].broken);
  const overclockReady = player.overclock >= OVERCLOCK_MAX;

  return {
    parts,
    enemyTargets,
    overclock: player.overclock,
    overclockReady,
    canAct: parts.some((p) => p.ready),
    over: battle.over,
    winner: battle.winner,
  };
}

/**
 * Controlador de la batalla en vivo. Crea la sim una sola vez (por seed/bots),
 * la conduce con rAF + loop fijo, pinta el canvas y publica la vista para la UI.
 */
export function useBattleController(
  args: UseBattleControllerArgs,
): BattleController {
  const {
    playerBot,
    playerNucleo,
    enemyBot,
    enemyNucleo,
    seed,
    onFinished,
  } = args;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // La sim es mutable y vive fuera del ciclo de render de React (en refs): el
  // motor avanza por ticks y solo volcamos una VISTA al estado de React.
  const battleRef = useRef<BattleState | null>(null);
  // Cola de inputs que el loop drena en el PRÓXIMO tick (orden FIFO estable).
  const queueRef = useRef(createInputQueue<CombatInput>());
  // Guarda onFinished en una ref para no reiniciar el efecto si cambia la identidad.
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  // Evita entregar el resultado más de una vez.
  const deliveredRef = useRef(false);

  const [view, setView] = useState<BattleView>(() => emptyView());

  // --- Arranque de la batalla + loop en tiempo real ----------------------
  useEffect(() => {
    // 1) Crear la batalla: jugador = lado 'a' (manual), enemigo = lado 'b' (IA).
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

    // 2) Loop de timestep fijo: en cada paso, drena la cola de inputs del jugador
    //    hacia el motor y avanza EXACTAMENTE un tick determinista.
    const queue = queueRef.current;
    const loop = createFixedLoop<CombatInput>({
      step: (inputs) => {
        for (const input of inputs) enqueueInput(battle, input);
        tick(battle);
      },
      queue,
    });

    let raf = 0;
    let last = performance.now();

    const finishIfOver = (): void => {
      if (battle.over && !deliveredRef.current) {
        deliveredRef.current = true;
        onFinishedRef.current(battle);
      }
    };

    const frame = (nowMs: number): void => {
      const elapsed = nowMs - last;
      last = nowMs;
      // Avanza tantos ticks fijos como quepan en el tiempo real transcurrido.
      // El loop topa el excedente para evitar la "espiral de la muerte".
      if (!battle.over) loop.advance(elapsed);

      // Dibuja el HUD del estado actual.
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        drawBattle(ctx, getState(battle));
      }

      // Publica la vista para la UI (barata: objeto plano derivado del estado).
      setView(deriveView(battle));
      finishIfOver();

      // Sigue animando hasta que termine (un frame extra tras over para pintar fin).
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // 3) Limpieza: cancela el rAF al desmontar (sin fugas).
    return () => {
      cancelAnimationFrame(raf);
    };
    // Reinicia SOLO si cambian los bots/seed (una batalla por combate).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerBot, playerNucleo, enemyBot, enemyNucleo, seed]);

  // --- Inputs del jugador -------------------------------------------------
  const attack = useCallback((part: ActionableSlot, target: Slot) => {
    const battle = battleRef.current;
    if (!battle || battle.over) return;
    queueRef.current.push(attackInputFor(part, target, PLAYER_SIDE));
  }, []);

  const releaseOverclock = useCallback(() => {
    const battle = battleRef.current;
    if (!battle || battle.over) return;
    queueRef.current.push({ kind: 'overclock', side: PLAYER_SIDE });
  }, []);

  // --- Rendición: fuerza fin con la IA como ganadora y entrega el resultado -
  const surrender = useCallback(() => {
    const battle = battleRef.current;
    if (!battle || battle.over) return;
    // Marca la batalla terminada: el jugador abandona ⇒ gana la IA ('b').
    battle.over = true;
    battle.winner = ENEMY_SIDE;
    battle.loser = PLAYER_SIDE;
    setView(deriveView(battle));
    if (!deliveredRef.current) {
      deliveredRef.current = true;
      onFinishedRef.current(battle);
    }
  }, []);

  return { canvasRef, view, attack, releaseOverclock, surrender };
}

/** Vista inicial vacía (antes de que el primer frame derive la real). */
function emptyView(): BattleView {
  return {
    parts: ACTIONABLE_SLOTS.map((slot) => ({
      slot,
      phase: 'idle' as MeterPhase,
      broken: false,
      ready: false,
    })),
    enemyTargets: [...ALL_SLOTS],
    overclock: 0,
    overclockReady: false,
    canAct: false,
    over: false,
    winner: null,
  };
}

export { buildBattleResult };
