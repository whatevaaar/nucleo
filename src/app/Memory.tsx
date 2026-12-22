import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { needsNaming } from '../nucleo';
import { decode, encode, invalid, maxBytes } from '../persistence/format';
import type { Cartridge, Cartridges, Snapshot } from '../persistence/types';
import { DEFAULT_LOADOUT, resolveInitialSave } from './gameState';
import { Riko } from './Riko';
import './memory.css';

const Access = createContext<{ slot: number; show: () => void } | null>(null);
export function MemoryButton() {
  const access = useContext(Access);
  return (
    access && (
      <button className="memory-open" aria-haspopup="dialog" onClick={access.show}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" shapeRendering="crispEdges">
          <path fill="#ffcd55" d="M1 1h11v2h2v12H1z" />
          <path fill="#222141" d="M4 1h6v5H4zm0 8h7v6H4z" />
          <path fill="#ffcd55" d="M8 2h1v3H8zm-3 8h5v1H5zm0 2h5v1H5z" />
        </svg>
        Cartuchos · 0{access.slot}
      </button>
    )
  );
}

function label(data: Snapshot) {
  const n = data.save.nucleos[0];
  return needsNaming(n.name, n.id) ? 'Primer encuentro' : n.name;
}
const date = (ts: number) =>
  new Date(ts).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
function Summary({ data }: { data: Snapshot }) {
  const s = data.save,
    n = s.nucleos[0];
  const fight = s.arena && s.arena.phase !== 'finished' ? s.arena : null;
  return (
    <div className="mem-summary">
      <div className="mem-portrait">
        {needsNaming(n.name, n.id) && !n.medal ? (
          <b>?</b>
        ) : (
          <Riko name={label(data)} seed={n.seed} parts={s.loadout ?? DEFAULT_LOADOUT} damage={s.damage} />
        )}
      </div>
      <div>
        <strong>{label(data)}</strong> · {n.medal ?? 'Sin medalla'}
        <div>
          Vínculo {n.bond} · Copas {s.league?.titles ?? 0}
        </div>
        <small>Desde {date(data.createdAt)}</small>
        {fight && (
          <div className="mem-fight">
            {fight.b.name} · Ronda {fight.round}
          </div>
        )}
      </div>
    </div>
  );
}
async function download(data: Snapshot) {
  const url = URL.createObjectURL(new Blob([await encode(data)], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Nucleo-' + label(data).replace(/[^a-z0-9_-]/gi, '-') + '-' + data.revision + '.nucleo';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
type Proposal = { target: Cartridge; data: Snapshot; recovery: boolean };

function Row({
  entry,
  active,
  mount,
  upload,
  restore,
  exportFile,
}: {
  entry: Cartridge;
  active: boolean;
  mount: () => void;
  upload: () => void;
  restore: () => void;
  exportFile: (data: Snapshot) => void;
}) {
  const { slot, current, damaged, newer, backup } = entry;
  const empty = !current && !damaged;
  return (
    <article aria-label={'Cartucho 0' + slot} data-active={active}>
      <header>
        <b>0{slot}</b>
        {active ? 'En uso' : empty ? 'Libre' : 'Cartucho'}
        <i />
      </header>
      {current && <Summary data={current} />}
      {damaged && <p>{newer ? 'Requiere una versión más reciente.' : 'No se pudo leer este cartucho.'}</p>}
      <footer>
        {!damaged && !active && (
          <button className="mem-action" onClick={mount}>
            {empty ? 'Nueva partida' : 'Continuar'}
          </button>
        )}
        {current && <button onClick={() => exportFile(current)}>Exportar</button>}
        {damaged && !newer && backup && (
          <button className="mem-action" onClick={restore}>
            Recuperar copia
          </button>
        )}
        {!newer && <button onClick={upload}>Importar</button>}
      </footer>
    </article>
  );
}

export function Memory({
  bank,
  children,
  saving,
}: {
  bank?: Cartridges;
  children: ReactNode;
  saving: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const destination = useRef<Cartridge>(undefined);
  const [entries, setEntries] = useState<Cartridge[]>([]);
  const [proposal, preview] = useState<Proposal>();
  const [notice, say] = useState('');
  const [busy, lock] = useState(false);
  if (!bank) return children;
  const storage = bank;

  async function run(action: () => Promise<void>) {
    lock(true);
    say('');
    try {
      await action();
    } catch (error) {
      say(
        error instanceof Error && error.name === 'Error'
          ? error.message
          : 'No se completó la operación. Revisa el archivo o el espacio disponible.',
      );
    } finally {
      lock(false);
    }
  }
  function show() {
    preview(undefined);
    setEntries([]);
    dialog.current?.showModal();
    void run(async () => setEntries(await storage.list()));
  }
  function activate(target: Cartridge, data?: Snapshot) {
    void run(async () => {
      if (data) resolveInitialSave(data.save, 0, Date.now());
      await storage.mount(target, data);
      window.location.reload();
    });
  }
  function upload(target: Cartridge) {
    destination.current = target;
    input.current?.click();
  }
  function read(file?: File) {
    const target = destination.current;
    if (!target || !file) return;
    void run(async () => {
      if (file.size > maxBytes) throw new Error('El archivo supera 8 MB.');
      const data = await decode(await file.text()).catch(() => {
        throw new Error(invalid);
      });
      preview({ target, data, recovery: false });
    });
  }
  return (
    <Access.Provider value={{ slot: storage.selected, show }}>
      {children}
      <dialog
        ref={dialog}
        className="memory"
        aria-labelledby="memory-title"
        onClose={() => setEntries([])}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <header>
          <h2 id="memory-title">Cartuchos</h2>
          <button disabled={busy} aria-label="Cerrar cartuchos" onClick={() => dialog.current?.close()}>
            ×
          </button>
        </header>
        {entries.length > 0 && (
          <input
            hidden
            type="file"
            ref={input}
            accept=".nucleo"
            onChange={(e) => {
              read(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        )}
        {notice && <p role="alert">{notice}</p>}
        <fieldset disabled={busy || saving}>
          {proposal ? (
            <section>
              <h3>
                {proposal.recovery ? 'Recuperar' : 'Importar'} en 0{proposal.target.slot}
              </h3>
              <Summary data={proposal.data} />
              <p>Guardado el {date(proposal.data.save.savedAt)}</p>
              {proposal.target.current && (
                <p>
                  Se reemplazará la partida de {label(proposal.target.current)}. Exporta una copia si quieres
                  conservarla.
                </p>
              )}
              <footer>
                <button onClick={() => preview(undefined)}>Cancelar</button>
                <button className="mem-action" onClick={() => activate(proposal.target, proposal.data)}>
                  {proposal.target.current ? 'Reemplazar y abrir' : 'Confirmar y abrir'}
                </button>
              </footer>
            </section>
          ) : (
            entries.map((entry) => (
              <Row
                key={entry.slot}
                entry={entry}
                active={entry.slot === storage.selected && !!entry.current}
                mount={() => activate(entry)}
                upload={() => upload(entry)}
                exportFile={(data) => run(() => download(data))}
                restore={() => entry.backup && preview({ target: entry, data: entry.backup, recovery: true })}
              />
            ))
          )}
        </fieldset>
        <small role="status">
          {busy || saving
            ? 'Guardando…'
            : 'Guardado automático en este navegador. Exporta un archivo .nucleo para llevar tu partida a otro dispositivo.'}
        </small>
      </dialog>
    </Access.Provider>
  );
}
