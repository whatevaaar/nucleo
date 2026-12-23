import './styles.css';
import { GameStoreProvider, useGameStore } from './GameStore';
import { IncubatorScreen } from './screens/IncubatorScreen';
import { TallerScreen } from './screens/TallerScreen';
import { CareScreen } from './screens/CareScreen';
import { LeagueScreen } from './screens/LeagueScreen';
import { ArenaScreen } from './screens/ArenaScreen';
import './barrio.css';
import './pixel.css';
import './console.css';

export function App() {
  return (
    <GameStoreProvider>
      <AppShell />
    </GameStoreProvider>
  );
}

function AppShell() {
  const {
    state: { screen, save, practice },
    saving,
  } = useGameStore();
  return (
    <main data-saving={saving} className={'barrio ' + screen}>
      {!save ? (
        'Cargando…'
      ) : screen === 'incubadora' ? (
        <IncubatorScreen />
      ) : screen === 'arena' && (save.arena || practice) ? (
        <ArenaScreen />
      ) : screen === 'liga' ? (
        <LeagueScreen />
      ) : screen === 'taller' ? (
        <TallerScreen />
      ) : (
        <CareScreen />
      )}
    </main>
  );
}
import './combat.css';
