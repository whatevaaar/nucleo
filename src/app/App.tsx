import { SCREENS, type ScreenId } from './screens';
import { GameStoreProvider, useGameStore } from './GameStore';
import { IncubatorScreen } from './screens/IncubatorScreen';
import { TallerScreen } from './screens/TallerScreen';
import { CareScreen } from './screens/CareScreen';
import { ArenaScreen } from './screens/ArenaScreen';
import { CombatScreen } from './screens/CombatScreen';
import { ResultScreen } from './screens/ResultScreen';

// Shell de UI: provee el store y enruta entre las 5 pantallas del slice.
// El estado real (SaveState) vive en el store (Context + useReducer); las
// pantallas lo leen/mutan vía hooks. El routing es en memoria (sin librería).
export function App() {
  return (
    <GameStoreProvider>
      <AppShell />
    </GameStoreProvider>
  );
}

function AppShell() {
  const { state, dispatch, loading } = useGameStore();
  const screen = state.screen;

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1 className="app-title">NÚCLEO</h1>
        <nav className="app-nav">
          {SCREENS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={s.id === screen ? 'nav-btn nav-btn--active' : 'nav-btn'}
              onClick={() => dispatch({ type: 'navigate', screen: s.id })}
            >
              {s.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="app-main">
        {loading ? (
          <p className="screen-note">Cargando partida…</p>
        ) : (
          <ScreenRouter screen={screen} />
        )}
      </main>
    </div>
  );
}

/** Enruta el ScreenId activo a su componente de pantalla. */
function ScreenRouter({ screen }: { screen: ScreenId }) {
  switch (screen) {
    case 'incubadora':
      return <IncubatorScreen />;
    case 'taller':
      return <TallerScreen />;
    case 'crianza':
      return <CareScreen />;
    case 'arena':
      return <ArenaScreen />;
    case 'combate':
      return <CombatScreen />;
    case 'resultado':
      return <ResultScreen />;
    default:
      return null;
  }
}
