# NÚCLEO — PM Handoff

> **Qué es esto:** el documento vivo de PM para el desarrollo de NÚCLEO (juego Medabots × Tamagotchi).
> Claude actúa como **PM / segunda mano / orquestador** — NO escribe código; despacha agentes Opus desarrolladores y mantiene este handoff.
> **Si pierdes contexto:** lee este archivo + `BUILD_SPEC.md`, luego continúa desde "Estado actual".
> Última actualización: 2026-12-17

---

## Estado actual
- **Estado:** v1 ✅ pusheado (**https://github.com/whatevaaar/nucleo**). **Fase 2 overhaul (combate por turnos + visual + UI de combate legible + eclosión) COMPLETO y jugable.** Hecho: Ops · V-1 (5 piezas/torso) · C2-2 (combate turnos) · V-2 (sprite-atlas) · V-3 (escenas) · BUG-1 (pantalla negra) · U-2a (`step`) · U-2b (combate Layout A + RTL) · U-2c (eclosión cápsula). **275 tests, 3 gates. Último commit 0b26ab9.** Siguiente = **PLAYTEST a fondo** + decisión G-1 → luego V-4 (arte IA) + C2-3 (balance).
- **Correr:** `cd C:/Users/Emiliano/claude-stuff/nucleo && npm.cmd run dev`.
- **Siguiente:** **U-3 en curso** (claridad de combate del playtest + fix botón taller). Luego **G-1** (Playwright verifier, aprobado — guionará la UI ya mejorada). Después V-4 (arte IA) + C2-3 (balance). Menores: T-4, T-5, T-1.
- **Decisión de orquestación:** sprints SECUENCIALES (mismo working copy). **Política git:** prototipo solo-local sin push → agentes commitean DIRECTO en `master`, sin ramas de feature (rama de crianza ya reconciliada).
- **Esperando del humano (no bloqueante):** ubicación del código (claude-stuff vs Documents) · valores canónicos del ROM sí/no. (Repo: ✅ cuenta **whatevaaar** / emilianohidalgo314@gmail.com.)
- **⚠️ Nota de entorno:** en esta máquina el shim `npm`/`npx` de bash no resuelve — **usar `npm.cmd` / `npx.cmd`**. Node v24.12.0.

## Fase 2 (post-v1) — plan y decisiones (2026-12-17)
Tras el v1 jugable, el humano abrió 3 frentes EN PARALELO ("todo a la vez").

**Decisiones Fase 2 (bloqueadas):**
10. **Combate v2 = por TURNOS, no ticks.** Modelo: **turnos alternos + partes-como-habilidades** (activas habilidades gastando un recurso/tempo por turno; cooldowns). Lento y pensado. Alcance: **core limpio + hooks** — determinista, arquitectado para expandir a cartas/combos, SIN complejidad MTG completa aún. Conserva: HP por pieza, cabeza=derrota, afinidades, y TODA la base de determinismo/fantasmas/replay (las acciones de turno = input-script).
11. **Naming:** eliminar el prefijo "meda". `medaforce` → **Overclock** (✅ confirmado). Auditar otros términos prestados.
12. **Repo:** público en `whatevaaar/nucleo` + **SonarCloud**. T-2 (reescritura de autoría) se hace ANTES del 1er push.
13. **Torso:** ✅ 5ª pieza seleccionable (porta core/defensa; hogar visual del núcleo) sobre un **tinpet** base. Cambio de modelo COMPARTIDO combate↔visual; rol en combate se fija en `COMBAT_V2.md`.
14. **Visual (ver `docs/VISUAL_HANDOFF.md`):** arte ORIGINAL desde cero (CERO assets Medabots, ni placeholder) · pipeline **sprite-atlas por capas** (tinpet→piernas→torso→brazos→cabeza) · producción **IA-generada+curada** (desacoplada: placeholder original primero) · animación = **poses por estado**.

**3 tracks (sub-PMs que mantiene el PM-programa):**
- **Ops lane** — git push + SonarCloud + rename Overdrive + debug reset-eclosión.
- **Combate v2** (`docs/COMBAT_V2.md`, por redactar) — rediseño del motor a turnos.
- **Visual overhaul** (`docs/VISUAL_HANDOFF.md`, sub-PM visual) — sesión de rebote visual dedicada: resolución/identidad, torso, ver bot en taller + enemigos en combate, eclosión visual.

**Orquestación bajo "todo a la vez":** riesgo de conflicto en archivos compartidos (`app/` pantallas, `combate/`, `render/`). Plan: rename PRIMERO (fija "Overdrive"), luego motor de combate (`combate/`) ∥ arte visual (`render/` + `taller/`) en folders disjuntos; el trabajo en `app/` (pantallas) se secuencia. Fantasmas/determinismo sobreviven al pivote.

## Rol y reglas de operación
- **Claude = PM.** No modifica código directamente. Orquesta subagentes Opus (Agent tool, `model: opus`, `general-purpose`) que implementan.
- Actualiza este handoff tras cada acción relevante: dispatch, entrega de agente, decisión, bloqueo.
- Un slice vertical a la vez; foundation primero, luego dominios, luego integración.
- Antes de paralelizar agentes, verificar que NO toquen los mismos archivos (evitar conflictos de merge).
- Cada agente recibe: (1) leer `BUILD_SPEC.md`, (2) alcance acotado del sprint, (3) "no hagas" explícito, (4) reporte final conciso.
- **Regla de datos:** cualquier cambio al modelo / `SaveState` DEBE subir `APP_SCHEMA_VERSION`; el loader descarta (bootstrapea) saves de versiones previas. (V-1 añadió el torso sin esto → BUG-1 pantalla negra.)
- **Gate de verificación estándar por tarea:** `npm.cmd run typecheck` + `npm.cmd test` + **`npm.cmd run build`**. El `build` (tsc -b + vite build) es OBLIGATORIO — atrapa errores cross-project que `tsc --noEmit` no veía (ver T-3).
- **Gate de UI (NUEVO, tras bugs de interacción colados — pantalla negra, habilidades sin feedback):** una feature de UI NO está "hecha" solo con los 3 gates. Requiere (a) **tests de interacción** (React Testing Library: render + click + asserts de estado) y (b) **run-verify**: un agente CORRE la app y ejercita el flujo. El smoke con ctx mockeado NO cuenta como "jugable".

## North star
Prototipo jugable (slice vertical) que prueba la fusión de 4 sistemas: crianza del núcleo,
taller de piezas, combate fiel-sin-posicionamiento, y peleas fantasma asíncronas.
Spec completo → `./BUILD_SPEC.md`.

## Decisiones bloqueadas (no re-litigar sin aviso del humano)
1. **Entregable:** prototipo jugable, construido por agentes vía build spec.
2. **Fusión:** acople SUAVE con penalización — descuido baja stats de forma temporal y recuperable.
3. **MVP:** single-player vs IA + peleas fantasma asíncronas (NO PvP en vivo todavía).
4. **Motor:** determinista + RNG seedeado (requisito duro; habilita fantasmas / replays / tests).
5. **Plataforma:** PWA-first + Capacitor como escape nativo cuando la retención lo pida.
6. **Stack:** React + Canvas2D + TypeScript + Vite; persistencia local-first (IndexedDB); Screaming Architecture.
7. **Combate:** fiel SIN posicionamiento (medidores carga/acción, HP por pieza, cabeza=derrota, afinidades del núcleo, medaforce).
8. **Crianza:** 4 acciones — alimentar, entrenar, jugar/vincular, reparar.
9. **Propiedad del repo:** el proyecto es de la cuenta GitHub **`whatevaaar`**; identidad de commits **`whatevaaar <emilianohidalgo314@gmail.com>`** (config local ya seteada). Ver sección Git abajo + memoria `whatevaaar-account`.

## Ubicación de archivos
- **PM docs:** `claude-stuff/nucleo/docs/` (este handoff + BUILD_SPEC).
- **Código:** `claude-stuff/nucleo/` (proyecto Vite; `src/` con Screaming Architecture).
- **Memoria persistente:** `~/.claude/.../memory/nucleo-game.md` (apunta aquí).
- *Opción abierta:* reubicar el código a `Documents\` si se prefiere la convención de web-games del usuario.

### Git / propiedad (whatevaaar)
- Repo PÚBLICO vivo: **https://github.com/whatevaaar/nucleo** (pusheado 2026-12-17).
- ✅ T-2 hecho: los 12 commits son `whatevaaar <emilianohidalgo314@gmail.com>` (`filter-branch`). Identidad local + credential helper de gh ya configurados en el repo.
- ⚠️ Los hashes CAMBIARON por la reescritura; los hashes citados arriba en dispatch log/backlog son PRE-reescritura (históricos). Para hashes vivos: `git log`.
- Futuro: los agentes commitean en master y el PM pushea incrementalmente.
- ✅ **REGLA (resuelta 2026-12-17):** el repo tiene un credential helper LOCAL fijado a **whatevaaar** (`!f(){ test "$1" = get && echo username=whatevaaar && echo "password=$(gh auth token --user whatevaaar)"; }; f`). **Pushea sin importar qué cuenta gh esté activa** — NO hace falta `gh auth switch`. (Solo requiere que whatevaaar siga autenticado en gh.)

## Roadmap / Sprints
### Sprint 0 — Foundation  `[EN CURSO]`
Scaffold Vite+React+TS+Canvas; `shared/` (RNG seedeado, loop timestep fijo, tipos core);
`persistence/` (wrapper IndexedDB); app shell con 5 pantallas placeholder; `git init`;
Vitest + test de determinismo del RNG. **1 agente, secuencial (bloquea todo lo demás).**

### Sprint 1 — Motor de combate (sim pura)  `[PENDIENTE]`
`combate/`: motor determinista, medidores, resolución de impacto, HP por pieza, cabeza=derrota,
medaforce, IA por temperament. Tests de determinismo (mismo seed ⇒ idéntico). **Keystone.**

### Sprint 2 — Dominios  `[✅ HECHO]` (SECUENCIAL: nucleo → taller → crianza)
Boundaries de dominio (para no duplicar lógica):
- `nucleo/`: dueño de la **entidad Nucleo** — `createNucleo(seed)` determinista, máquina de hatching, y mutadores puros con invariantes (clamp de energy/bond/affinities, cambio de stage).
- `taller/`: inventario de piezas, `buildBot(nucleo, parts)`, generación de skin procedural (índices + paleta). Usa tipos Part/Bot/Nucleo.
- `crianza/`: las **4 acciones** (feed/train/play/repair) + decaimiento de energía por tiempo (desde `lastSeenAt`). LLAMA a los mutadores de `nucleo/`; NO reimplementa la penalización de combate (eso ya vive en `combate/stats.ts`).

### Sprint 3 — Render + pantallas  `[✅ HECHO]`
- S3-1 `render/`: ✅ renderers Canvas2D + compositor pixel + HUD de combate.
- S3-2 `app/`: store (SaveState) + persistence wiring + router + 4 pantallas (incubadora/taller/crianza/resultado).
- S3-3 `app/`: pantalla de Combate (loop tiempo real con `createBattle/tick`, inputs de parte+objetivo, medaforce, → resultado).

### Sprint 4 — Fantasmas + integración + aceptación  `[✅ HECHO]`
- S4-1 fantasmas: snapshot serializable (bot+nucleo+seed), replay verificable (mismo seed+inputs ⇒ idéntico), 3–5 fantasmas de ejemplo, selección como oponente en Combate. (Vive en `app/`, reusa `simulateBattle` — no toca `combate/`.)
- S4-2 aceptación: tests automatizados de los 6 criterios del spec (ver checklist).

## Backlog de tareas
| ID | Sprint | Tarea | Estado | Agente | Notas |
|------|--------|-------|--------|--------|-------|
| S0-1 | 0 | Scaffold + shared + persistence + app shell + test RNG | ✅ Hecho | dev-opus-1 | commit 2e65490; 5/5 tests |
| S1-1 | 1 | Motor de combate determinista + tests | ✅ Hecho | dev-opus-2 | commit e30d639; 26/26 tests |
| S2-1 | 2 | Dominio nucleo (entidad/birth/hatching/mutadores) | ✅ Hecho | dev-opus-3 | commit 6a32245; 54 tests |
| S2-2 | 2 | Dominio taller (inventario/build-a-bot/skin) | ✅ Hecho | dev-opus-4 | commit 056fe7b; 83 tests; integra con combate |
| S2-3 | 2 | Dominio crianza (4 acciones/energía) | ✅ Hecho | dev-opus-5 | commit 79ac166; 111 tests; coupling ✅ |
| S3-1 | 3 | Render Canvas2D + compositor pixel | ✅ Hecho | dev-opus-6 | commit 6bdb767; 136 tests |
| S3-2 | 3 | App core (store+persist+router) + 4 pantallas | ✅ Hecho | dev-opus-7 | commit 411e518; 160 tests; cero deps |
| S3-3 | 3 | Pantalla de Combate (loop tiempo real + inputs + HUD) | ✅ Hecho | dev-opus-9 | commit 9665c29; 171 tests; bucle jugable |
| S4-1 | 4 | Fantasmas (snapshots + replay + selección oponente) | ✅ Hecho | dev-opus-10 | commit ad12254; 187 tests; replay verificable |
| S4-2 | 4 | Tests de criterios de aceptación (6 del spec) | ✅ Hecho | dev-opus-11 | commit 5cb737b; 6/6 PASS; 204 tests |
| T-1  | tooling | Vuln dev de Vitest (bump mayor, breaking) + `.gitattributes` eol | Pendiente | — | no-bloqueante; deps solo-dev |
| T-2  | git | Reescribir autoría a `whatevaaar <...gmail>` | ✅ Hecho | PM | 12 commits; repo pusheado a whatevaaar/nucleo |
| OP-1 | ops | SonarCloud: Automatic Analysis | ✅ Hecho (humano) | — | auto-analysis activo; coverage necesitaría CI (opcional) |
| OP-2 | ops | Rename medaforce→**Overclock** + debug reset-eclosión | ✅ Hecho | dev-opus-12 | commit f83c67d; 89 renames; 206 tests |
| T-5  | naming | Limpiar "medal" (metáfora) en 4 comentarios/docs → "núcleo/core" | Pendiente | — | glosas, no identificadores |
| C2-1 | combate | `docs/COMBAT_V2.md` (spec acordada) | ✅ Hecho | PM | 4 forks resueltos: Cycles=2 · torso defensivo · estados simples · Overclock control |
| C2-2 | combate | Motor v2 por turnos + consumidores (vertical jugable) | ✅ Hecho | dev-opus-16 | commit 0f39794; 211 tests; abilities data-driven; Overclock=control |
| C2-3 | combate | Pulido UI combate por turnos + balance fino (costos/cooldowns) | Pendiente | — | el core ya es jugable; tras V-2/V-3 |
| BUG-1 | fix | Pantalla negra en combate (save v1 sin torso bajo modelo 5 piezas) | ✅ Hecho | dev-opus-19 | commit 97693b4; 264 tests; schemaVersion 2 + descarta saves incompatibles + render robusto |
| U-1 | ui/ux | Doc de diseño combate + eclosión (`COMBAT_UI.md`) | ✅ Hecho | ux-opus-1 | 3 layouts + interacción + 3 looks de huevo + recomendación |
| U-2a | combate | `step()`: resolver cola SIN cerrar turno + test de equivalencia vs `tick` | ✅ Hecho | dev-opus-20 | commit 7b307cf; 266 tests; RNG byte-idéntico a tick |
| U-2b | ui/ux | Combate **Layout A** + wiring `step` + HUD diegético + RTL tests | ✅ Hecho | dev-opus-21 | commit 333e296; 270 tests + 3 RTL; run-verify PM: app arranca + RTL cubre interacción; **visual=playtest humano** (sin browser-automation aquí) |
| U-2c | ui/ux | Eclosión **'Cápsula de incubación'** | ✅ Hecho | dev-opus-22 | commit 0b26ab9; 275 tests; pod sci-fi, color por núcleo, egg-canvas pixelated |
| G-1  | gating | Verifier Playwright (e2e real: screenshot + click en browser) | Aprobado, en cola | — | el humano dijo SÍ; va tras U-3 (para guionar la UI ya mejorada) |
| U-3  | ui/ux | Claridad de combate (pacing turno rival + banners + disabled con razón + log) + fix botón 'Ensamblar bot' | En curso | dev-opus-23 (bg) | del playtest del humano |
| V-0  | visual | Sesión visual + `docs/VISUAL_HANDOFF.md` | ✅ Hecho | PM | decisiones locked; sub-PM creado |
| V-1  | shared | Foundational: slot `torso` (5ª pieza) + tinpet en TODO el modelo | ✅ Hecho | dev-opus-14 | commit b7b956c; 207 tests; 15 piezas; armor inerte p/C2-2 |
| V-2  | render | Pipeline sprite-atlas por capas + poses + placeholder original | ✅ Hecho | dev-opus-17 | commit fe00487; 244 tests; variedad por pieza; V-4-ready |
| V-3  | app | Bot grande en taller + enemigos en combate + eclosión visual | ✅ Hecho | dev-opus-18 | commit 687ea66; 259 tests; poses por estado + hit flash + egg anim |
| V-4  | art | Sprites originales (IA + curado) + spike viabilidad | V-2 | decoupled; placeholder original hasta entonces |
| T-3  | fix | Build: dead code eliminado + typecheck→`tsc -b` | ✅ Hecho | dev-opus-8 | commit ae205b9; 3 gates verdes |
| T-4  | cleanup | Borrar `src/app/CombatCanvas.tsx` huérfano (quedó sin uso tras S3-3) | Pendiente | — | trivial; no rompe nada |

## Criterios de aceptación (checklist global del spec) — ✅ 6/6 (commit 5cb737b, `src/acceptance/definitionOfDone.test.ts`)
- [x] Determinismo probado (seed+inputs ⇒ batalla idéntica)
- [x] Cabeza destruida termina batalla; pieza rota no acciona
- [x] `energy<30` ralentiza carga y baja poder; alimentar restaura
- [x] Entrenar sube una afinidad y eso sube el daño de ese tipo
- [x] Bucle completo: hatch → armar → pelear → ganar pieza → reparar → pelear
- [x] Fantasma re-pelea idéntico desde su seed

## Dispatch log (agentes lanzados)
- **2026-12-17** — `dev-opus-1` (Opus): Sprint 0 scaffold. Estado: **✅ entregado** (5/5 tests, commit 2e65490). Eligió `idb` para persistence; scaffold manual (no `npm create`) para poner package.json en la raíz.
- **2026-12-17** — `dev-opus-2` (Opus): Sprint 1 motor de combate `src/combate/`. Estado: **✅ entregado** (26/26 tests, commit e30d639). API `simulateBattle()` + stateful; RNG order congelado; no tocó `shared/types.ts`.
- **2026-12-17** — `dev-opus-3` (Opus): Sprint 2 dominio `src/nucleo/`. Estado: **✅ entregado** (54 tests, id determinista derivado de seed, solo tipo nuevo `AffinityKey` local). No tocó `shared`.
- **2026-12-17** — `dev-opus-4` (Opus): Sprint 2 dominio `src/taller/`. Estado: **✅ entregado** (commit 056fe7b, 83 tests; 12 piezas 3/slot; integración con combate ✅). Tipos nuevos locales (Archetype/Inventory/BuildBotError).
- **2026-12-17** — `dev-opus-5` (Opus): Sprint 2 dominio `src/crianza/`. Estado: **✅ entregado** (commit 79ac166, 111 tests, `coupling.test` prueba el acople). Commiteó en rama aparte → PM la reconció (ff-merge a master, branch borrada).
- **2026-12-17** — `dev-opus-6` (Opus): Sprint 3 render `src/render/`. Estado: **✅ entregado** (commit 6bdb767, 136 tests; compositor pixel sin RNG determinista + HUD leyendo BattleState real). HUD sin `fillText` (sin acoplar fuentes).
- **2026-12-17** — `dev-opus-7` (Opus): Sprint 3 S3-2 `src/app/`. Estado: **✅ entregado** (commit 411e518, 160 tests; store Context+useReducer cero-deps; bootstrap+decay+hatching). Destapó build rojo por dead code heredado.
- **2026-12-17** — `dev-opus-8` (Opus): FIX build (T-3). Estado: **✅ entregado** (commit ae205b9; 2 símbolos muertos eliminados, sin hueco lógico; typecheck→tsc -b; typecheck+test(160)+build verdes).
- **2026-12-17** — `dev-opus-9` (Opus): Sprint 3 S3-3 pantalla de combate. Estado: **✅ entregado** (commit 9665c29, 171 tests; loop rAF+fixed-step, inputs parte→objetivo + medaforce, fin→Resultado; `BattleResult` armado en app/ sin tocar combate/). Dejó `CombatCanvas.tsx` huérfano → T-4.
- **2026-12-17** — `dev-opus-10` (Opus): Sprint 4 S4-1 fantasmas. Estado: **✅ entregado** (commit ad12254, 187 tests; GhostSnapshot serializable, `verifyGhostReplay` idéntico por seed+inputs; 4 fantasmas ejemplo; sin tocar combate/).
- **2026-12-17** — `dev-opus-11` (Opus): Sprint 4 S4-2 aceptación. Estado: **✅ entregado** (6/6 criterios PASS; 204 tests; 0 bugs de dominio — un falso-rojo fue artefacto de test, corregido en el test no en el código).
- **2026-12-17** — `dev-opus-12` (Opus): OP-2 rename + debug reset. Estado: **✅ entregado** (commit f83c67d; 89 renames/15 archivos; `OverclockInput`/`drawOverclock`/botón "Overclock"; reset-hatch dev-only verificado fuera de prod; 206 tests). Reportó "medal" metáfora en 4 comentarios → T-5.
- **2026-12-17** — `dev-opus-13` (Opus): V-1 foundational. Estado: **☠️ murió por error de red** (socket cerrado, 6 tool uses, SIN cambios al working tree). Re-lanzado como `dev-opus-14`.
- **2026-12-17** — `dev-opus-14` (Opus): V-1 foundational. Estado: **✅ entregado** (commit b7b956c; torso 5ª pieza + tinpet + armor inerte; 15 piezas; 207 tests; orden RNG preservado). 
- **2026-12-17** — `dev-opus-15` (Opus): C2-2. Estado: **☠️ murió por error de red** (socket, 39 tool uses; dejó parcial `combate/stats.ts`+`types.ts`, descartado por el PM). Re-lanzado como `dev-opus-16`.
- **2026-12-17** — `dev-opus-16` (Opus): C2-2 combate v2. Estado: **✅ entregado** (commit 0f39794; 211 tests; turnos/Cycles=2/iniciativa por velocidad; habilidades data-driven por effectTags [hook de cartas]; estados Guardia/escudo/stun; Overclock=stun+escudo 'robar tempo'; ghosts + 6 DoD migrados; pantalla reescrita a turnos sin rAF).
- **2026-12-17** — `dev-opus-17` (Opus): V-2 render sprite-atlas. Estado: **✅ entregado** (commit fe00487; 244 tests; compositor por capas tinpet→legs→torso→arms→head; placeholders originales con siluetas distintas por pieza; poses idle/attack/damaged/broken; backend offscreen+fallback jsdom; drawBot compatible; V-4-ready).
- **2026-12-17** — `dev-opus-18` (Opus): V-3 escenas visuales. Estado: **✅ entregado** (commit 687ea66; 259 tests; taller bot grande+live; combate ambos bots con poses por estado + hit flash; incubadora eclosión animada huevo→grietas→núcleo; `render/egg.ts`+`scene.ts`; flujo de turnos intacto).
- **2026-12-17** — 🐛 BUG reportado por el humano: pantalla negra en combate (`skin undefined` en `variantFor`/torso). Root cause: save v1 (4 piezas, sin torso) en IndexedDB cargado bajo modelo 5 piezas; `resolveInitialSave` no valida `schemaVersion`. Lanzado `dev-opus-19` (BUG-1 hotfix).
- **2026-12-17** — `dev-opus-19` (Opus): BUG-1 hotfix. Estado: **✅ entregado** (commit 97693b4; 264 tests; `APP_SCHEMA_VERSION`→2 + descarta saves incompatibles al cargar; `withBattleHp`/`drawBot`/`resolvePalette` robustos a bot incompleto; el motor ya toleraba bots incompletos, solo el render crasheaba).
- **2026-12-17** — `ux-opus-1` (Opus, diseño): propuestas UI/UX combate + eclosión. Estado: **✅ entregado** (`docs/COMBAT_UI.md`: 3 layouts, modelo de interacción, 3 looks de huevo; recomienda Layout A + Interacción B `step()` + Cápsula). Diagnosticó el bug de habilidades (`useAbility` encola sin `tick`) y el HUD ilegible por construcción (22 barras sin texto).
- **2026-12-17** — Rebote UI/UX zanjado por el humano: **Layout A + Interacción B (`step`) + Eclosión Cápsula.** U-2 partido en U-2a/U-2b/U-2c. Lanzado `dev-opus-20` = U-2a (`step()` en el motor).
- **2026-12-17** — `dev-opus-20` (Opus): U-2a `step()`. Estado: **✅ entregado** (commit 7b307cf; 266 tests; `drainPending` compartido con `tick` ⇒ RNG byte-idéntico; test de equivalencia + "no cierra turno"). Uso para U-2b: `enqueue→step→leer` (feedback real), cerrar con `endTurn`+`tick`.
- **2026-12-17** — `dev-opus-21` (Opus): U-2b combate Layout A. Estado: **✅ entregado** (commit 333e296; 270 tests; Layout A; `step` cableado = feedback real; **3 tests RTL de interacción** [click carta ⇒ HP baja]; +@testing-library).
- **2026-12-17** — **Run-verify del PM** (U-2b): corrí `npm.cmd run dev` → app arranca (Vite ready, HTTP 200). Interacción cubierta por RTL (render real + click ⇒ HP baja). **No pude screenshot** (sin browser-automation/Playwright en la máquina) → PASS funcional / BLOQUEADO pixel-visual (lo cierra el humano o G-1). Nota: el humano tenía un dev server viejo en :5173 — debe reiniciarlo.
- **2026-12-17** — `dev-opus-22` (Opus): U-2c eclosión 'Cápsula de incubación'. Estado: **✅ entregado** (commit 0b26ab9; 275 tests; pod sci-fi por fase egg/hatching/hatched, glow en paleta del núcleo, `.egg-canvas` pixelated; firma de `drawNucleoEgg` sin cambios; +egg.test).
- **2026-12-17** — 🏁 **Overhaul de Fase 2 COMPLETO** (combate por turnos jugable + UI legible + identidad visual + eclosión sci-fi; 275 tests, commit 0b26ab9). Sin agentes en curso. Esperando playtest del humano + decisión G-1.
- **2026-12-17** — Playtest del humano: combate "mucho más legible" PERO (a) turno rival ilegible/instantáneo → "picar aleatorio" entre golpe y terminar turno; (b) disabled de botones confusos; (c) botón "Ensamblar bot" inútil tras armar (sin indicador de guardado, siempre disponible). **G-1 aprobado.** Lanzado `dev-opus-23` = U-3 (claridad combate + fix taller); G-1 en cola tras U-3.

## Riesgos / preguntas abiertas
- Balance de combate sin posicionamiento (melee vs ranged) necesitará playtesting.
- ✅ node/npm disponibles (Node v24). **Gotcha:** usar `npm.cmd`/`npx.cmd` en bash (el shim `npm` no resuelve).
- `npm audit`: 3 vulns (1 mod, 2 crit) en deps **solo-dev** transitivas de Vitest; el fix es un bump mayor breaking a Vitest 5. Aislado en tarea T-1, no bloquea.
- ¿El código vive en `claude-stuff` o se mueve a `Documents`? ¿Repo GitHub?
- Valores del ROM de Medabots: hoy "inspirado en", no canónicos. Decidir si se verifican.

## Cómo retomar (si se pierde el contexto)
1. Lee `BUILD_SPEC.md` (qué construimos) y este handoff (estado + decisiones).
2. Revisa **Estado actual**, **Dispatch log** y **Backlog**.
3. Si hay agentes en curso: consulta su salida; si ya terminaron, actualiza el backlog y despacha el siguiente sprint.
4. **Claude NO escribe código**: despacha agentes Opus (Agent tool, `model: opus`, `general-purpose`), uno por tarea acotada.

## Changelog
- **2026-12-17** — Creado handoff + BUILD_SPEC. Decisiones 1–8 bloqueadas. Lanzado Sprint 0 (scaffold) en background.
- **2026-12-17** — Sprint 0 ✅ entregado (Vite 7 / React 19 / TS 5.9 / SWC; `idb`; 5/5 tests; commit 2e65490). Registrado gotcha `npm.cmd` y vuln dev de Vitest (T-1). Lanzado Sprint 1 (motor de combate) en background.
- **2026-12-17** — Sprint 1 ✅ entregado (motor determinista, 26/26 tests, commit e30d639). Decidido correr S2 SECUENCIAL (no paralelo) por conflictos de working copy. Lanzado S2-1 (nucleo) en background.
- **2026-12-17** — S2-1 nucleo ✅ entregado (54 tests totales, typecheck verde). Lanzado S2-2 (taller) en background.
- **2026-12-17** — S2-2 taller ✅ entregado (83 tests, commit 056fe7b, integración con combate verde). Lanzado S2-3 (crianza) en background.
- **2026-12-17** — Registrada propiedad del repo = cuenta **whatevaaar** / `emilianohidalgo314@gmail.com` (decisión #9). Config git local seteada; commits previos tienen `@creai.mx` → tarea T-2 (reescribir autoría antes del push). Memoria actualizada ([[nucleo-game]], [[whatevaaar-account]]).
- **2026-12-17** — ✅ Sprint 2 completo (111 tests). Reconciliada rama de crianza a master (ff-merge, `79ac166` ya con identidad whatevaaar). Fijada política git: agentes commitean en master. Lanzado Sprint 3 (render) en background.
- **2026-12-17** — S3-1 render ✅ (136 tests, commit 6bdb767). Partido S3-2 en: S3-2 (app core + 4 pantallas) y S3-3 (pantalla combate). Lanzado S3-2 en background.
- **2026-12-17** — S3-2 app ✅ (160 tests, commit 411e518). **Aprendizaje:** `typecheck: tsc --noEmit` NO compilaba los project references → 2 dead-code latentes desde S0/S1, solo visibles con `tsc -b`/`vite build`. `vite build` ahora es gate estándar. Lanzado fix T-3 (incluye endurecer typecheck a `tsc -b`).
- **2026-12-17** — T-3 ✅ build verde (commit ae205b9): dead code eliminado, `typecheck` endurecido a `tsc -b`. Lanzado S3-3 (pantalla de combate) — última pieza del bucle jugable.
- **2026-12-17** — 🎉 **S3-3 ✅ = MILESTONE bucle jugable** (commit 9665c29, 171 tests, 3 gates verdes, dist). Sprint 3 cerrado. Lanzado Sprint 4 S4-1 (fantasmas) en background.
- **2026-12-17** — S4-1 fantasmas ✅ (187 tests, commit ad12254). Lanzado S4-2 (tests de aceptación) — última tarea del slice v1.
- **2026-12-17** — 🏁 **SLICE v1 COMPLETO.** S4-2 aceptación ✅ 6/6 PASS (204 tests, 3 gates verdes). 11 commits en master. Sin agentes en curso. Pendientes solo opcionales (T-1/T-2/T-4) + push gated por el humano.
- **2026-12-17** — **Fase 2 abierta** (combate v2 por turnos + visual overhaul + ops, "todo a la vez"). ✅ T-2 (autoría→whatevaaar, 12 commits) + **repo PÚBLICO pusheado: github.com/whatevaaar/nucleo**. SonarCloud pendiente de OAuth del humano. Decisiones #10–#13 bloqueadas (ver Fase 2).
- **2026-12-17** — Ops: SonarCloud Automatic Analysis ✅ activado por el humano. Naming ✅ `medaforce`→**Overclock**. Lanzado `dev-opus-12` (rename + debug reset-eclosión). Refs visuales recibidas (hoja de partes Medabots GBA + pantalla de build) = norte de look-feel; **decisión de IP pendiente** (original vs placeholder local vs uso directo). Sesión de rebote visual en curso.
- **2026-12-17** — OP-2 ✅ (commit f83c67d, overclock + reset-hatch dev-only, 206 tests). **Sesión visual cerrada**: #13-#14 locked (arte ORIGINAL desde cero, sin assets Medabots ni placeholder; tinpet+5 piezas incl torso; IA+curado; poses por estado). Creado sub-PM `docs/VISUAL_HANDOFF.md`. Pushback: arte IA coherente = eslabón débil → plan decoupled. Próximo: PM redacta `COMBAT_V2.md` (define torso, gatea V-1 + rewrite).
- **2026-12-17** — Docs pusheados (commit 5de26d2). Push 403 por deriva de cuenta gh → fix `gh auth switch` (gotcha en memoria + handoff). `COMBAT_V2.md` ✅ acordado (Cycles=2 · torso defensivo · estados simples · Overclock control). Lanzado `dev-opus-13` = **V-1 foundational** (modelo 5 piezas/torso). Al aterrizar: paralelizo C2-2 (motor v2) ∥ V-2 (render sprite-atlas).
- **2026-12-17** — **REGLA git fijada:** credential helper LOCAL del repo → whatevaaar vía `gh auth token --user whatevaaar`, **push sin `gh auth switch`** sin importar la cuenta activa (verificado con activa=creai). `dev-opus-13` murió por error de red → re-lanzado `dev-opus-14` (V-1).
- **2026-12-17** — V-1 ✅ (commit b7b956c, 207 tests, docs pusheados c7a7d4d). Decisión: C2-2 (combate v2) va SECUENCIAL antes que V-2 por dependencia de contrato (BattleState). Lanzado `dev-opus-15` = C2-2 (vertical combate por turnos jugable).
- **2026-12-17** — V-1 pusheado a origin (b7b956c). `dev-opus-15` (C2-2) murió por socket tras rewrite parcial (descartado, árbol limpio). Re-lanzado `dev-opus-16`. (2 muertes por socket hoy — infra flaky; los reintentos completan.)
- **2026-12-17** — 🎉 **C2-2 ✅ = COMBATE POR TURNOS v2 jugable** (commit 0f39794, 211 tests, 3 gates). Pivote clave: turnos, Cycles=2, habilidades data-driven (hook cartas), estados, Overclock de control. Contrato de combate estable. Lanzado V-2 (sprite-atlas de bots).
- **2026-12-17** — V-2 ✅ render sprite-atlas + poses + placeholders originales variados (commit fe00487, 244 tests). Pipeline V-4-ready. Lanzado V-3 (escenas: bot grande + eclosión visual en `app/`).
- **2026-12-17** — V-3 ✅ (commit 687ea66, 259 tests). **Overhaul de combate + visual de Fase 2 COMPLETO y jugable:** combate por turnos + bots con identidad (grandes en taller, prominentes en combate con poses) + eclosión visual. **Momento de PLAYTEST.** Según feedback: V-4 (arte IA) + C2-3 (pulido/balance).
- **2026-12-17** — 🐛→✅ BUG-1 corregido (commit 97693b4, 264 tests): save v1 sin torso crasheaba el combate (pantalla negra). Fix: `APP_SCHEMA_VERSION`→2 + descartar saves incompatibles + render robusto. **Regla nueva:** cambios de modelo/SaveState DEBEN subir `schemaVersion`. Jugable de nuevo — basta recargar.
