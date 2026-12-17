import { useState } from 'react';
import { SCREENS, type ScreenId } from './screens';
import { CombatCanvas } from './CombatCanvas';

// Shell de UI: navegación entre las 5 pantallas como placeholders navegables.
// Sin contenido de juego real (eso es de sprints posteriores).
export function App() {
  const [screen, setScreen] = useState<ScreenId>('incubadora');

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
              onClick={() => setScreen(s.id)}
            >
              {s.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="app-main">
        {screen === 'combate' ? (
          <section className="screen">
            <h2 className="screen-title">Combate</h2>
            <p className="screen-note">Placeholder — canvas vacío (Sprint 0).</p>
            <CombatCanvas />
          </section>
        ) : (
          <PlaceholderScreen id={screen} />
        )}
      </main>
    </div>
  );
}

function PlaceholderScreen({ id }: { id: ScreenId }) {
  const meta = SCREENS.find((s) => s.id === id);
  return (
    <section className="screen">
      <h2 className="screen-title">{meta?.label}</h2>
      <p className="screen-note">Placeholder — sin contenido real (Sprint 0).</p>
    </section>
  );
}
