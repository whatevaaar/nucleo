import { CartridgeReadError, RevisionConflict } from '../persistence/types';
import { Memory, MemoryButton } from './Memory';
// GameStore.tsx — provider de React (Context + useReducer) y wiring de persistencia.
//
// Capa de app/UI: AQUÍ SÍ se permite Date.now() (reloj real) y el acceso al
// SaveRepository. La lógica de transición vive en gameState.ts (pura). Este
// módulo solo orquesta: carga/bootstrap al montar, persiste en cada cambio
// relevante del save, y expone el estado + un dispatch envuelto a los consumers.
//
// CERO dependencias nuevas: React Context + useReducer de la propia React.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AttackType, SaveState, Slot } from '../shared';
import type { SaveRepository } from '../persistence';
import { createIndexedDbRepository } from '../persistence';
import {
  gameReducer,
  INITIAL_STATE,
  resolveInitialSave,
  UnsupportedSaveError,
  type GameAction,
  type GameState,
} from './gameState';

/** Valor expuesto por el contexto: estado + dispatch + flags útiles. */
export interface GameStoreValue {
  state: GameState;
  dispatch: (action: GameAction) => void;
  /** true hasta que termina la carga/bootstrap inicial. */
  loading: boolean;
  saving: boolean;
}

const GameStoreContext = createContext<GameStoreValue | null>(null);

/** Props del provider; el repo es inyectable para tests (default = IndexedDB). */
export interface GameStoreProviderProps {
  children: ReactNode;
  /** Repositorio de persistencia; por defecto el de IndexedDB. */
  repository?: SaveRepository;
  /**
   * Reloj inyectable (para tests). Por defecto Date.now (permitido en capa app).
   */
  now?: () => number;
}

/** Deriva una seed de partida nueva del reloj real (permitido en capa app). */
function deriveSeedFromClock(now: () => number): number {
  // Normaliza a entero de 32 bits sin signo, como espera el RNG seedeado.
  return now() >>> 0;
}

export function GameStoreProvider({ children, repository, now = Date.now }: GameStoreProviderProps) {
  // El repo se crea una sola vez (IndexedDB) salvo que se inyecte uno.
  const repoRef = useRef<SaveRepository | null>(null);
  if (repoRef.current === null) {
    repoRef.current = repository ?? createIndexedDbRepository();
  }
  const repo = repoRef.current;

  const [state, dispatch] = useReducer(gameReducer, INITIAL_STATE);

  const [attempt, retry] = useReducer((n: number) => n + 1, 0);
  const [problem, setProblem] = useState('');
  const [committed, setCommitted] = useState<SaveState | null>(null);
  const pending = useRef(Promise.resolve());
  const save = state.save;
  const saving = save !== committed;

  useEffect(() => {
    if (save) return;
    let cancelled = false;
    async function load() {
      try {
        const existing = await repo.load();
        if (cancelled) return;
        const initial = resolveInitialSave(existing, deriveSeedFromClock(now), now());
        dispatch({ type: 'hydrate', save: initial });
      } catch (error) {
        if (cancelled) return;
        setProblem(
          error instanceof CartridgeReadError
            ? error.message
            : error instanceof UnsupportedSaveError
              ? 'Esta versión del juego no puede abrir tu partida. Se conservó intacta.'
              : 'No se pudo leer tu partida. Revisa el acceso al almacenamiento.',
        );
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [repo, now, save, attempt]);

  useLayoutEffect(() => {
    if (!save) return;
    let current = true;
    // Las escrituras se completan en orden. Solo la última puede confirmar o mostrar un error.
    pending.current = pending.current
      .then(() => repo.save(save))
      .then(
        () => {
          if (current) {
            setCommitted(save);
            setProblem('');
          }
        },
        (error) => {
          if (current)
            setProblem(
              error instanceof RevisionConflict
                ? error.message
                : 'Cambios sin guardar. Mantén el juego abierto y revisa el espacio disponible.',
            );
        },
      );
    return () => {
      current = false;
    };
  }, [repo, save, attempt]);

  useEffect(() => {
    if (!saving) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saving]);

  const loading = state.save === null;

  const value = useMemo<GameStoreValue>(
    () => ({ state, dispatch, loading, saving }),
    [state, loading, saving],
  );

  return (
    <GameStoreContext.Provider value={value}>
      <Memory bank={repo.cartridges} saving={saving}>
        {problem && (
          <div
            role="alert"
            style={{
              position: 'fixed',
              inset: '0 0 auto',
              zIndex: 9999,
              background: '#211c37',
              color: '#fff',
              padding: '1rem',
            }}
          >
            {!save && <MemoryButton />}
            {problem}{' '}
            <button
              onClick={() => {
                setProblem('');
                retry();
              }}
            >
              Reintentar
            </button>
          </div>
        )}
        {(save || !problem) && children}
      </Memory>
    </GameStoreContext.Provider>
  );
}

/** Hook de acceso al store. Lanza si se usa fuera del provider (error de montaje). */
export function useGameStore(): GameStoreValue {
  const ctx = useContext(GameStoreContext);
  if (!ctx) {
    throw new Error('useGameStore debe usarse dentro de <GameStoreProvider>');
  }
  return ctx;
}

/**
 * Hook de conveniencia: expone un dispatch envuelto que inyecta `now` (reloj
 * real) en las acciones que lo requieren, para no repetir Date.now() en cada
 * pantalla. Las pantallas llaman p.ej. `actions.feed()`.
 */
export function useGameActions() {
  const { dispatch } = useGameStore();
  const now = useCallback(() => Date.now(), []);
  return useMemo(
    () => ({
      navigate: (screen: GameState['screen']) => dispatch({ type: 'navigate', screen }),
      skipHatch: () => dispatch({ type: 'skipHatch', now: now() }),
      rename: (name: string) => dispatch({ type: 'rename', name, now: now() }),
      resetHatch: () => dispatch({ type: 'resetHatch', now: now() }),
      advanceHatching: () => dispatch({ type: 'advanceHatching', now: now() }),
      feed: () => dispatch({ type: 'feed', now: now() }),
      train: (attack: AttackType) => dispatch({ type: 'train', attack, now: now() }),
      play: () => dispatch({ type: 'play', now: now() }),
      repair: () => dispatch({ type: 'repair', now: now() }),
      setLoadout: (loadout: Record<Slot, string>) => dispatch({ type: 'setLoadout', loadout, now: now() }),
      unlockModel: (modelId: string) => dispatch({ type: 'unlockModel', modelId, now: now() }),
      dispatch,
    }),
    [dispatch, now],
  );
}
