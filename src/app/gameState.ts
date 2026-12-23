import { practiceMove, startPractice } from './practice';
import { workshopLocked } from './firstSession';
import { applyCalibration, inspect, session, turn, type Calibration } from './calibration';
import { photograph } from './photos';
import {currentSchema} from '../persistence/types';
import { historyOf, rememberBattle } from './battleMemory';
import { earned } from '../duelo/blueprints';
import { modules } from "../duelo/frames";
import { enterLeague, finishLeague, inLeague, opening, opponent, titleLine } from '../duelo/league';
import { advance, choose } from './ritual';
import { initialLife } from './companion';
import { experience, sharedExperience, type Experience } from './companion';
import { library, validDeck, activeDeck, loot, count, LIMIT, type Deck } from '../duelo/programs';
import { signalFor } from '../duelo/signal';
import { cardDef } from '../duelo/cards';
// gameState.ts — núcleo PURO del store de la app (sin React, sin IO).
//
// Mantiene el SaveState como fuente única de verdad y expone:
//   - el reducer puro (transiciones testeables),
//   - la lógica de bootstrap de partida nueva,
//   - la lógica de carga con decaimiento de energía + avance de hatching.
//
// Nada aquí toca el DOM, IndexedDB ni Date.now(): el instante `now` y la `seed`
// entran como parámetros. La capa React (GameStore.tsx) inyecta el reloj real.
// Comentarios en español; identificadores en inglés.

import type { AttackType, Bot, Nucleo, Part, SaveState, Slot } from '../shared';
import {
  needsNaming,
  advanceHatching,
  createNucleo,
  HATCH_DURATION_MS,
  sanitizeName,
  skipHatch,
  withName,
  withStage,
} from '../nucleo';
import { buildBot, seedStarterInventory } from '../taller';
import { applyEnergyDecay, feed, play, repairBot, train } from '../crianza';
import {
  applyInput,
  createDuel,
  rivalById,
  PIECE_MODELS,
  type DuelInput,
  type DuelState,
  DUEL_SLOTS,
  PIECE_BY_ID,
  STARTER_PLAYER,
  type Loadout,
} from '../duelo';
import type { ScreenId } from './screens';

/**
 * Versión de esquema que escribe esta capa de app.
 *
 * v5: progreso opcional de la Liga del Barrio.
 * v2: el modelo de bot pasó de 4 a 5 slots (se añadió `torso`) + `tinpet`.
 * v4: duelo reanudable, recuerdos, progreso de ritmos y roturas.
 * v3: combate por CARTAS (`duelo/`): el save guarda `loadout` (armado de duelo por
 * id de modelo) + `ownedModels` (piezas desbloqueadas). Additivo, pero subimos la
 * versión por la regla del proyecto (todo cambio de SaveState sube schemaVersion).
 */
export const APP_SCHEMA_VERSION = currentSchema;

/**
 * Armado de duelo inicial por slot (ids de modelo del catálogo `duelo/`).
 * Deriva de STARTER_PLAYER para no duplicar la decisión de diseño.
 */
export const DEFAULT_LOADOUT: Record<Slot, string> = Object.fromEntries(
  DUEL_SLOTS.map((slot) => [slot, STARTER_PLAYER[slot].id]),
) as Record<Slot, string>;

/**
 * Pool inicial de modelos poseídos: variedad suficiente para experimentar (≥1 por
 * slot, con alternativas de brazo/cabeza/piernas). El resto se desbloquea como
 * recompensa de victoria (§7).
 */
export const DEFAULT_OWNED_MODELS: readonly string[] = [
  'optica-scout',
  'visor-guerra',
  'torso-fortaleza',
  'blaster-mki',
  'hoja',
  'martillo-hidraulico',
  'piernas-zancudas',
  'piernas-orugas',
];

/**
 * Cuánto se adelanta `hatchAt` al crear una partida nueva para que la cuenta
 * regresiva de la incubadora sea observable (si fuese 0 el huevo nacería al
 * instante). Corto a propósito: es un prototipo.
 */
export const NEW_GAME_HATCH_DELAY_MS = 30_000;

/**
 * Estado completo del store. El SaveState es la fuente de verdad del juego;
 * La pantalla activa es estado efímero de navegación.
 */
export interface GameState {
  /** null mientras aún no se ha cargado/booteado el save. */
  save: SaveState | null;
  /** Pantalla activa (routing en memoria). */
  screen: ScreenId;
  fromLeague?: boolean;
  practice?: DuelState;
}

/** Estado inicial antes de cargar/bootear (la UI muestra "cargando"). */
export const INITIAL_STATE: GameState = {
  save: null,
  screen: 'incubadora',
};

/**
 * Acciones del reducer. Cada una produce un GameState nuevo (puro, inmutable).
 * `now` entra como dato en las acciones que dependen del reloj real.
 */
export type GameAction =
  | { type: 'route'; route:import('../duelo/routes').Route; now:number }
  | { type: 'celebrate'; title:number; kind:'echo'|'hold'; now:number }
  | { type: 'leagueStart'; now: number }
  | { type: 'practice' }
  | { type: 'start'; rival: string; now: number }
  | { type: 'move'; input: DuelInput; now: number }
  | { type: 'leave'; now: number }
  | { type: 'saveDeck'; deck: Deck; now: number }
  | { type: 'claim'; model: string; now: number; equip?:boolean }
  | { type: 'mend'; now: number }
  | { type: 'repairRotate'; index:number; now:number }
  | { type: 'repairCheck'; now:number }
  | { type: 'hydrate'; save: SaveState } // carga/bootstrap ya resueltos
  | { type: 'navigate'; screen: ScreenId }
  | { type: 'skipHatch'; now: number }
  | { type: 'insertMedal'; medal: NonNullable<Nucleo['medal']>; now: number }
  | { type: 'introduce'; name: string; now: number }
  | { type: 'rename'; name: string; now: number } // nombre elegido (primer contacto)
  | { type: 'resetHatch'; now: number } // debug (dev-only): reinicia la eclosión
  | { type: 'advanceHatching'; now: number }
  | { type: 'buildBot'; parts: Record<Slot, Part>; now: number }
  | { type: 'feed'; now: number }
  | { type: 'train'; attack: AttackType; now: number }
  | { type: 'observed'; pose?: ReturnType<typeof choose>['pose']; count: number; now: number }
  | { type: 'experience'; event: Experience; now: number }
  | { type: 'play'; now: number; level?: number }
  | { type: 'repair'; now: number }
  | { type: 'setLoadout'; loadout: Record<Slot, string>; now: number } // equipar duelo
  | { type: 'unlockModel'; modelId: string; now: number }; // recompensa: desbloquea pieza

/** El núcleo primario de la partida es el primero del save (v1 = un solo perfil). */
export function primaryNucleo(save: SaveState): Nucleo | undefined {
  return save.nucleos[0];
}

/** El bot armado actual es el primero del save (v1 = un solo bot activo). */
export function currentBot(save: SaveState): Bot | undefined {
  return save.bots[0];
}

/** Los 5 slots en orden estable (para comparar armados pieza por pieza). */
const BOT_SLOTS: readonly Slot[] = ['head', 'torso', 'leftArm', 'rightArm', 'legs'];

/** Familia de ranura que acepta cada slot (los brazos aceptan modelos 'arm'). */
function kindForSlot(slot: Slot): 'head' | 'torso' | 'arm' | 'legs' {
  if (slot === 'leftArm' || slot === 'rightArm') return 'arm';
  return slot;
}

/**
 * Resuelve el armado de duelo del jugador (Loadout de PieceModels) desde el save.
 * Un id ausente/incompatible cae al modelo STARTER de ese slot (armado siempre válido).
 */
export function playerLoadout(save: SaveState): Loadout {
  const ids = save.loadout;
  const out = {} as Loadout;
  for (const slot of DUEL_SLOTS) {
    const id = ids?.[slot];
    const model = id ? PIECE_BY_ID[id] : undefined;
    out[slot] = model && model.kind === kindForSlot(slot) ? model : STARTER_PLAYER[slot];
  }
  return out;
}

/** Ids de modelos poseídos (con default si el save es previo a v3). */
export function ownedModels(save: SaveState): string[] {
  return [...new Set([...(save.ownedModels ?? DEFAULT_OWNED_MODELS), ...modules.map(m => m.id)])];
}

/**
 * ¿La selección del Taller (slot → id de pieza) es IGUAL al bot ya guardado?
 * Compara las 5 piezas por id contra las piezas del `bot`. Pura y determinista:
 * la UI la usa para deshabilitar "Ensamblar" cuando no hay cambios que guardar.
 *
 * Devuelve false si falta el bot o si falta elegir alguna pieza (no hay "igualdad"
 * posible si la selección está incompleta).
 */
export function isSameAsBuiltBot(
  bot: Bot | undefined,
  selected: Partial<Record<Slot, string>>,
): boolean {
  if (!bot) return false;
  return BOT_SLOTS.every((slot) => {
    const picked = selected[slot];
    return picked !== undefined && bot.parts[slot]?.id === picked;
  });
}

/**
 * Reemplaza el núcleo primario por `next` y marca el save (savedAt/lastSeenAt).
 * Helper interno para las transiciones de crianza/hatching.
 */
function withPrimaryNucleo(save: SaveState, next: Nucleo, now: number): SaveState {
  const nucleos = save.nucleos.length > 0 ? [next, ...save.nucleos.slice(1)] : [next];
  return { ...save, nucleos, savedAt: now, lastSeenAt: now };
}

/**
 * Reemplaza (o inserta) el bot activo y marca el save.
 */
function withCurrentBot(save: SaveState, bot: Bot, now: number): SaveState {
  const bots = save.bots.length > 0 ? [bot, ...save.bots.slice(1)] : [bot];
  return { ...save, bots, savedAt: now, lastSeenAt: now };
}

/** Damage episode determines one stable circuit; closing or reloading cannot reset mistakes. */
export function repairSeed(save:SaveState){return ((save.nucleos[0]?.seed??0)^Math.imul((save.matches??0)+1,0x9e3779b1))>>>0}
function completeRepair(save:SaveState,now:number,calibration?:Calibration):SaveState{
  const nucleo=primaryNucleo(save);
  const pieces=(save.damage??[]).map(slot=>PIECE_BY_ID[playerLoadout(save)[slot].id].name);
  return photograph({...save,
    nucleos:nucleo?[experience(nucleo,{kind:'mended',pieces,rival:nucleo.life?.keepsakes?.battle?.rival},now),...save.nucleos.slice(1)]:save.nucleos,
    damage:[],repairSession:undefined,nextCalibration:calibration,savedAt:now,
  },'mend-'+(save.matches??0),'bench','Volvimos a estar listos',now);
}

/**
 * Reducer PURO del store. No hace IO: la persistencia se observa fuera (en el
 * provider) a partir del `save` resultante. Toda acción que cambie el juego
 * refresca `savedAt`/`lastSeenAt` para que el decaimiento futuro parta de ahora.
 */
export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'hydrate': {
      const n = primaryNucleo(action.save);
      const ready = n?.stage === 'hatched' && !needsNaming(n.name, n.id);
      const screen = !ready
        ? 'incubadora'
        : action.save.arena && action.save.arena.phase !== 'finished'
          ? 'arena'
          : 'crianza';
      return { ...state, save: action.save, screen, practice: undefined };
    }

    case 'navigate':
      if (action.screen==='taller' && state.save && workshopLocked(state.save)) return state;
      return { ...state, screen: action.screen, practice: action.screen === 'arena' ? state.practice : undefined, fromLeague: action.screen === 'taller' && state.screen === 'liga' };

    default:
      break;
  }

  // El resto de acciones requieren un save ya hidratado; si no, no-op seguro.
  if (!state.save) return state;
  const save = state.save;
  const nucleo = primaryNucleo(save);

  if (state.practice) {
    if (action.type === 'move') {
      const practice=practiceMove(state.practice,action.input);
      return {...state,practice,save:practice.phase==='finished' ? {...save,tutorialCompleted:true,savedAt:action.now} : save};
    }
    if (action.type === 'leave') return {...state, practice: undefined, screen:'crianza'};
    return state;
  }
  switch (action.type) {
    case 'practice': {
      if (!nucleo || nucleo.stage !== 'hatched' || needsNaming(nucleo.name,nucleo.id)) return state;
      return {...state, screen:'arena', practice:startPractice(nucleo)};
    }
    case 'route': {
      const run = save.league;
      if (run?.wins !== 1 || run.setback || (save.arena && save.arena.phase !== 'finished')) return state;
      return {...state,save:{...save,savedAt:action.now,league:{...run,route:action.route}}};
    }
    case 'celebrate': {
      const run = save.league;
      if (!run?.titles || action.title !== run.titles || run.ritual?.title === run.titles) return state;
      const ritual = {title: run.titles, kind: action.kind};
      return {...state, save:photograph({...save, savedAt:action.now, league:{...run,ritual}},'cup-'+run.titles,'cup','Nuestra copa '+run.titles,action.now)};
    }
    case 'leagueStart':
    case 'start': {
      if (save.arena?.winner === 'a' && !save.reward) return state;
      const league = save.league ?? opening;
      const rival = action.type === 'leagueStart' ? opponent(league.wins === 3 ? opening : league)
        : rivalById(action.rival);
      if (
        !rival ||
        !nucleo ||
        nucleo.stage !== 'hatched' ||
        needsNaming(nucleo.name, nucleo.id) ||
        save.damage?.length ||
        (save.arena && save.arena.phase !== 'finished')
      )
        return state;
      const matches = (save.matches ?? 0) + 1;
      const arena = createDuel({
        seed: (nucleo.seed ^ Math.imul(matches, 0x9e3779b1)) >>> 0,
        featuredCard: save.reward,
        sideA: {
          botId: 'player',
          nucleoId: nucleo.id,
          name: nucleo.name,
          models: playerLoadout(save),
          medal: nucleo.medal,
          programs: activeDeck(library(save.library)).cards,
          hardwareOmit: activeDeck(library(save.library)).hardwareOmit,
        },
        sideB: { botId: rival.id, nucleoId: rival.id, name: rival.name, models: rival.models },
        pattern: action.type === 'leagueStart' && league.route && (league.wins === 1 || league.wins === 2)
          ? {...rival.pattern,route:league.route} : rival.pattern,
      });
      return {
        ...state,
        screen: 'arena',
        save: {
          ...save,
          ...(action.type === 'leagueStart' ? { league: enterLeague(league, arena) } : {}),
          matches,
          nextCalibration: undefined,
          arena: { ...applyCalibration(arena,save.nextCalibration), signal: signalFor(nucleo), rewardDiscovery: !Object.values(historyOf(nucleo)?.rivals ?? {}).some(r=>r.wins>0) },
          reward: undefined,
          bonusPart: undefined,
          blueprint: undefined,
          savedAt: action.now,
        },
      };
    }
    case 'move': {
      if (!save.arena || save.arena.phase === 'finished') return state;
      const arena = applyInput(save.arena, action.input);
      let next = { ...save, arena, savedAt: action.now };
      if (arena.phase === 'finished') {
        if (save.league && inLeague(arena)) next.league = finishLeague(save.league, arena);
        next.repairSession = undefined;
        next.damage = DUEL_SLOTS.filter((s) => arena.a.pieces[s].broken);
        const last = [...arena.log]
          .reverse()
          .find((e) => e.side === 'a' && e.cardId && e.type === 'card_played');
        const piece =
          last?.source && last.source !== 'core' ? arena.a.pieces[last.source].modelId : '';
        const ending = arena.draw ? 'Empate' : arena.winner === 'a' ? 'Victoria' : 'Derrota';
        const memory =
          ending +
          ' ante ' +
          arena.b.name +
          ' · ' +
          arena.round +
          ' rondas' +
          (piece
            ? ' · Última pieza usada: ' + PIECE_BY_ID[piece].name
            : last?.source === 'core'
              ? ' · Último movimiento del núcleo'
              : '') +
          (next.damage.length
            ? ' · Perdimos ' +
              next.damage.map((s) => PIECE_BY_ID[arena.a.pieces[s].modelId].name).join(', ')
            : ' · Sin roturas');
        const assisted = arena.signal?.used;
        const finalHit = [...arena.log].reverse().find((e) => e.type === 'hit');
        const coda =
          arena.winner === 'a' &&
          finalHit?.round === arena.round &&
          finalHit.side === 'a' &&
          finalHit.target === 'head' &&
          finalHit.cardId === 'pulso-basico' &&
          next.damage.includes('leftArm') &&
          next.damage.includes('rightArm')
            ? ' · Sin brazos, ' + arena.a.name + ' ganó con Pulso básico.'
            : '';
        if (nucleo) {
          const after =
            arena.winner === 'b' && !arena.draw
              ? experience(nucleo, { kind: 'loss' }, action.now)
              : nucleo;
          const battle = {
            history: rememberBattle(historyOf(nucleo),arena),
            rival: arena.b.name,
            won: arena.winner === 'a',
            draw: !!arena.draw,
            card: last?.cardId ? cardDef(last.cardId).name : undefined,
            piece: piece ? PIECE_BY_ID[piece].name : undefined,
            assist: assisted ? cardDef(assisted).name : undefined,
          };
          next.nucleos = [
            experience(after, { kind: 'battle', battle }, action.now),
            ...save.nucleos.slice(1),
          ];
        }
        const champion = next.league?.wins === 3 && inLeague(arena);
        next.memories = [
          ...(champion && next.league ? [titleLine(next.league, arena.a.name)] : []),
          memory +
            coda +
            (assisted
              ? ' · ' + arena.a.name + ' respondió a tu señal con ' + cardDef(assisted).name + '.'
              : ''),
          ...(save.memories ?? []),
        ];
        next = photograph(next,'battle-'+(save.matches??0),'battle',ending+' ante '+arena.b.name,action.now,arena.winner==='a');
      }
      return { ...state, save: next };
    }
    case 'leave': {
      if (!save.arena || save.arena.phase === 'finished') return state;
      if (save.league && inLeague(save.arena)) {
        const league = { ...save.league, losses: save.league.losses + 1, setback: 'quit' as const };
        return { ...state, screen: 'liga', save: { ...save, league, arena: undefined, savedAt: action.now } };
      }
      return {
        ...state,
        screen: 'crianza',
        save: { ...save, arena: undefined, savedAt: action.now },
      };
    }
    case 'saveDeck': {
      const l = library(save.library);
      const kit = action.deck.loadout ?? save.loadout ?? DEFAULT_LOADOUT;
      if (!validDeck(l, action.deck) || !validKit(save,kit)) return state;
      if (lockedKit(save) && differentKit(save,kit)) return state;
      const d = {...action.deck, loadout: {...kit}};
      const decks = l.decks.some((x) => x.name === d.name)
        ? l.decks.map((x) => (x.name === d.name ? d : x))
        : [...l.decks, d];
      return {
        ...state,
        save: { ...save, firstChange: changeAt(save,kit), loadout: {...kit}, savedAt: action.now, library: { ...l, decks, active: d.name } },
      };
    }
    case 'claim': {
      if (save.arena?.phase !== 'finished' || save.arena.winner !== 'a' || save.reward)
        return state;
      const { cards, part, plan } = prizes(save);
      if (action.model !== 'skip' && !cards.some((c) => c.id === action.model)) return state;
      const l = library(save.library);
      const acquired = action.model==='skip' ? l : {...l, collection:[...l.collection,action.model]};
      const active=activeDeck(l);
      const equip=action.equip && action.model!=='skip' && active.cards.length<LIMIT && count(active.cards,action.model)<2;
      const nextLibrary=equip ? {...acquired,decks:acquired.decks.map(d=>d.name===active.name?{...d,cards:[...d.cards,action.model]}:d)} : acquired;
      return {
        ...state,
        save: {
          ...save,
          savedAt: action.now,
          reward: action.model,
          bonusPart: part,
          blueprint: plan,
          ownedModels: [...ownedModels(save), ...[part,plan].filter((id): id is string => !!id)],
          library:nextLibrary,
        },
      };
    }
    case 'repairRotate': {
      if(!nucleo||!save.damage?.length||save.arena&&save.arena.phase!=='finished')return state;
      const current=save.repairSession??session();
      const updated=turn(repairSeed(save),current,action.index);
      return updated===current?state:{...state,save:{...save,repairSession:updated,savedAt:action.now}};
    }
    case 'repairCheck': {
      if(!nucleo||!save.damage?.length||save.arena&&save.arena.phase!=='finished')return state;
      const report=inspect(repairSeed(save),save.repairSession??session());
      if(!report.done)return {...state,save:{...save,repairSession:report.session,savedAt:action.now}};
      return {...state,save:completeRepair(save,action.now,report.result)};
    }
    case 'mend':
      if (!save.damage?.length || save.arena&&save.arena.phase!=='finished') return state;
      return {...state,save:completeRepair(save,action.now)};
    case 'insertMedal': {
      if (!nucleo || nucleo.medal || !needsNaming(nucleo.name, nucleo.id)) return state;
      const temperament = { Oso: 'defensive', Abeja: 'balanced', Gato: 'erratic' } as const;
      const awake: Nucleo = {
        ...skipHatch(nucleo),
        hatchAt: action.now - HATCH_DURATION_MS * 2,
        medal: action.medal,
        temperament: temperament[action.medal],
      };
      return { ...state, save: withPrimaryNucleo(save, awake, action.now) };
    }
    case 'introduce': {
      const playerName = sanitizeName(action.name);
      if (!playerName || !nucleo?.medal || nucleo.playerName || !save.rhythms?.includes(1))
        return state;
      return { ...state, save: photograph(withPrimaryNucleo(save, { ...nucleo, playerName }, action.now),'introduce','home','Aprendió a llamarme '+playerName,action.now) };
    }
    case 'rename': {
      if (!nucleo) return state;
      const name = sanitizeName(action.name);
      if (!name || needsNaming(name, nucleo.id)) return state; // nombre vacío: no-op (conserva el actual)
      return {
        ...state,
        screen: 'crianza',
        save: photograph(withPrimaryNucleo(save, withName(nucleo, name), action.now),'first','home','El día que nos conocimos',action.now),
      };
    }

    case 'skipHatch': {
      if (!nucleo) return state;
      // Saltar: además de forzar el stage, retrocede `hatchAt` para que
      // getStage(now) también calcule 'hatched'. Sin esto, el efecto de la
      // Incubadora que sincroniza stage↔reloj revertía el salto al instante.
      // Margen amplio (2× duración) para que incluso un reloj local algo atrasado
      // (el tick de 1s de la Incubadora) calcule 'hatched' y no revierta el salto.
      const hatched: Nucleo = {
        ...skipHatch(nucleo),
        hatchAt: action.now - HATCH_DURATION_MS * 2,
      };
      return { ...state, save: withPrimaryNucleo(save, hatched, action.now) };
    }

    case 'resetHatch': {
      // Debug (dev-only): devuelve el núcleo a 'egg' con el temporizador reiniciado
      // (hatchAt = now + HATCH_DURATION_MS) para volver a observar la eclosión.
      // Puro/determinista: el `now` entra como dato; reutiliza el mutador withStage.
      if (!nucleo) return state;
      const reset: Nucleo = {
        ...withStage(nucleo, 'egg'),
        hatchAt: action.now + HATCH_DURATION_MS,
      };
      return { ...state, save: withPrimaryNucleo(save, reset, action.now) };
    }

    case 'advanceHatching': {
      if (!nucleo) return state;
      const next = advanceHatching(nucleo, action.now);
      // advanceHatching devuelve el MISMO objeto si no hubo cambio de stage:
      // en ese caso evitamos reescribir el save (sin persistencia innecesaria).
      if (next === nucleo) return state;
      return { ...state, save: withPrimaryNucleo(save, next, action.now) };
    }

    case 'feed': {
      if (!nucleo) return state;
      return {
        ...state,
        save: withPrimaryNucleo(
          save,
          experience(feed(nucleo), { kind: 'charge' }, action.now),
          action.now,
        ),
      };
    }

    case 'train': {
      if (!nucleo || nucleo.energy < 10) return state;
      return {
        ...state,
        save: withPrimaryNucleo(
          save,
          { ...train(nucleo, action.attack), practice: action.attack },
          action.now,
        ),
      };
    }

    case 'observed': {
      if (
        !nucleo ||
        nucleo.stage !== 'hatched' ||
        (nucleo.life?.history?.count ?? 0) !== action.count
      )
        return state;
      const life = nucleo.life ?? initialLife;
      const history = advance(life.history, action.pose ?? choose(nucleo, save.damage ?? []).pose);
      return {
        ...state,
        save: {
          ...save,
          savedAt: action.now,
          nucleos: [{ ...nucleo, life: { ...life, history } }, ...save.nucleos.slice(1)],
        },
      };
    }
    case 'experience': {
      if (!nucleo || nucleo.stage !== 'hatched') return state;
      const updated = sharedExperience(nucleo, experience(nucleo, action.event, action.now));
      if(updated === nucleo) return state;
      let next=withPrimaryNucleo(save,updated,action.now);
      for(const moment of updated.life?.memories??[]) {
        if(nucleo.life?.memories.some(m=>m.kind===moment.kind)) continue;
        if(moment.kind==='catch'||moment.kind==='rally'||moment.kind==='greeting'||moment.kind==='tune')
          next=photograph(next,'moment-'+moment.kind,'home',({catch:'Nuestro primer pase',rally:'Tres pases sin caer',greeting:'Inventamos un saludo',tune:'Nuestra melodía'})[moment.kind],action.now);
      }
      return {...state,save:next};
    }
    case 'play': {
      const level = action.level;
      if (
        !nucleo ||
        nucleo.stage !== 'hatched' ||
        !level ||
        ![1, 2, 3].includes(level) ||
        level !== (save.rhythms?.length ?? 0) + 1 ||
        save.rhythms?.includes(level)
      )
        return state;
      return {
        ...state,
        save: {
          ...withPrimaryNucleo(save, play(nucleo), action.now),
          rhythms: [...(save.rhythms ?? []), level],
          memories: ['Aprendimos el ritmo ' + level + ' juntos.', ...(save.memories ?? [])],
        },
      };
    }

    case 'repair': {
      const bot = currentBot(save);
      if (!bot) return state;
      return { ...state, save: withCurrentBot(save, repairBot(bot), action.now) };
    }

    case 'buildBot': {
      if (!nucleo) return state;
      // buildBot valida y lanza BuildBotError; el caller lo captura.
      const bot = buildBot(nucleo, action.parts);
      return { ...state, save: withCurrentBot(save, bot, action.now) };
    }

    case 'setLoadout': {
      if (!validKit(save,action.loadout) || lockedKit(save)) return state;
      const l = library(save.library);
      const next: SaveState = {
        ...save,
        firstChange: changeAt(save,action.loadout),
        loadout: { ...action.loadout },
        library: { ...l, decks: l.decks.map(d => d.name === l.active
          ? {...d, loadout:{...action.loadout}} : d) },
        savedAt: action.now,
        lastSeenAt: action.now,
      };
      return { ...state, save: next };
    }

    case 'unlockModel': {
      const owned = ownedModels(save);
      if (owned.includes(action.modelId)) return state; // ya poseído: no-op
      const next: SaveState = {
        ...save,
        ownedModels: [...owned, action.modelId],
        savedAt: action.now,
        lastSeenAt: action.now,
      };
      return { ...state, save: next };
    }

    default:
      return state;
  }
}

/**
 * Crea un SaveState de partida nueva de forma determinista a partir de una
 * `seed` y del instante `now`.
 *
 * - `createNucleo(seed)` nace en stage 'egg' con hatchAt=0; aquí adelantamos
 *   `hatchAt` a `now + NEW_GAME_HATCH_DELAY_MS` para que la cuenta regresiva de
 *   la incubadora sea observable, y sincronizamos el stage a ese instante.
 * - `seedStarterInventory(seed)` siembra >=1 pieza por slot (bot completo).
 * - `lastSeenAt = now` para que el decaimiento futuro parta de aquí.
 *
 * El seed puede derivarse de Date.now() en la capa app (permitido); esta función
 * no lee el reloj: todo entra por parámetro, así es testeable y determinista.
 */
export function bootstrapNewGame(seed: number, now: number): SaveState {
  const born = createNucleo(seed);
  const withTimer: Nucleo = { ...born, hatchAt: now + NEW_GAME_HATCH_DELAY_MS };
  const nucleo = advanceHatching(withTimer, now); // stage coherente con el timer
  const inventory = seedStarterInventory(seed);

  return {
    schemaVersion: APP_SCHEMA_VERSION,
    savedAt: now,
    lastSeenAt: now,
    nucleos: [nucleo],
    bots: [],
    inventory: [...inventory],
    ghostSeeds: [],
    loadout: { ...DEFAULT_LOADOUT },
    ownedModels: [...DEFAULT_OWNED_MODELS],
  };
}

/**
 * Normaliza un SaveState recién cargado al instante `now`:
 *   - aplica el decaimiento de energía desde `lastSeenAt` a cada núcleo,
 *   - avanza la máquina de hatching de cada núcleo,
 *   - actualiza `lastSeenAt` a `now` (consumimos el tiempo transcurrido).
 *
 * Puro: devuelve un SaveState nuevo. El `now` entra por parámetro (capa app).
 * Normaliza `schemaVersion` al actual (el caller ya garantizó compatibilidad).
 */
export function loadWithDecayAndHatching(save: SaveState, now: number): SaveState {
  const nucleos = save.nucleos.map((n) => {
    const decayed = applyEnergyDecay(n, save.lastSeenAt, now);
    return advanceHatching(decayed, now);
  });
  return {
    ...save,
    schemaVersion: APP_SCHEMA_VERSION,
    nucleos,
    lastSeenAt: now,
    savedAt: now,
  };
}

export class UnsupportedSaveError extends Error {}

/** v5 conserva los duelos v4 y normaliza los bots v3. */
export function resolveInitialSave(
  existing: SaveState | null,
  seed: number,
  now: number,
): SaveState {
  if (existing?.schemaVersion === 3) {
    const bots = existing.bots.filter((b) => b.parts.torso);
    return loadWithDecayAndHatching({ ...existing, bots }, now);
  }
  if (existing === null) return bootstrapNewGame(seed, now);
  if (![4,5,APP_SCHEMA_VERSION].includes(existing.schemaVersion)) {
    throw new UnsupportedSaveError('Versión de partida incompatible');
  }
  return loadWithDecayAndHatching(existing, now);
}

/** Tiempo restante (ms) para que el huevo pase a 'hatched', o 0 si ya nació. */
export function hatchRemainingMs(nucleo: Nucleo, now: number): number {
  const hatchedAt = nucleo.hatchAt + HATCH_DURATION_MS;
  const remaining = hatchedAt - now;
  return remaining > 0 ? remaining : 0;
}

export function prizes(save: SaveState) {
  const owned = ownedModels(save);
  const plan = earned(save.arena,owned);
  const drop = loot(
    save.arena?.seed ?? 0,
    PIECE_MODELS.filter(m => !owned.includes(m.id) && m.id !== plan && m.id !== 'lanzador-barrio').map((m) => m.id),
    library(save.library).collection,
    save.arena?.rewardPrograms,
    save.arena?.rewardDiscovery,
  );
  return {...drop,plan};
}

function validKit(save: SaveState, kit: Record<Slot,string>) {
  const owned = ownedModels(save);
  return BOT_SLOTS.every(slot => owned.includes(kit[slot]) &&
    PIECE_BY_ID[kit[slot]]?.kind === kindForSlot(slot));
}
export function lockedKit(save: SaveState) {
  return !!save.damage?.length || (!!save.arena && save.arena.phase !== 'finished');
}
export function differentKit(save: SaveState, kit: Record<Slot,string>) {
  return BOT_SLOTS.some(k => kit[k] !== (save.loadout ?? DEFAULT_LOADOUT)[k]);
}

function changeAt(save:SaveState, kit:Record<Slot,string>) {
  return save.firstChange ?? (differentKit(save,kit) ? save.matches ?? 0 : undefined);
}
