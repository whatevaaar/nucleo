# NÚCLEO — PM Handoff

> **Qué es esto:** el documento vivo de PM para el desarrollo de NÚCLEO (juego Medabots × Tamagotchi).
> Claude actúa como **PM / segunda mano / orquestador** — NO escribe código; despacha agentes Opus desarrolladores y mantiene este handoff.
> **Si pierdes contexto:** lee este archivo + `BUILD_SPEC.md`, luego continúa desde "Estado actual".
> Última actualización: 2026-12-17

---

## Estado actual
- **Estado:** 🏁 **SLICE v1 COMPLETO** (S0→S4). Sin agentes en curso. **204 tests, 3 gates verdes, `dist` generado, 6/6 criterios de aceptación PASS** (commit 5cb737b). 11 commits en master.
- **Correr:** `cd C:/Users/Emiliano/claude-stuff/nucleo && npm.cmd run dev`.
- **Siguiente (decisión del humano):** (a) playtest → sprint de pulido UX/balance; (b) housekeeping T-1/T-2/T-4; (c) push a `whatevaaar/nucleo` (hacer T-2 reescritura de autoría ANTES); (d) nuevas features (persistir fantasmas, cimientos de MP).
- **Decisión de orquestación:** sprints SECUENCIALES (mismo working copy). **Política git:** prototipo solo-local sin push → agentes commitean DIRECTO en `master`, sin ramas de feature (rama de crianza ya reconciliada).
- **Esperando del humano (no bloqueante):** ubicación del código (claude-stuff vs Documents) · valores canónicos del ROM sí/no. (Repo: ✅ cuenta **whatevaaar** / emilianohidalgo314@gmail.com.)
- **⚠️ Nota de entorno:** en esta máquina el shim `npm`/`npx` de bash no resuelve — **usar `npm.cmd` / `npx.cmd`**. Node v24.12.0.

## Fase 2 (post-v1) — plan y decisiones (2026-12-17)
Tras el v1 jugable, el humano abrió 3 frentes EN PARALELO ("todo a la vez").

**Decisiones Fase 2 (bloqueadas):**
10. **Combate v2 = por TURNOS, no ticks.** Modelo: **turnos alternos + partes-como-habilidades** (activas habilidades gastando un recurso/tempo por turno; cooldowns). Lento y pensado. Alcance: **core limpio + hooks** — determinista, arquitectado para expandir a cartas/combos, SIN complejidad MTG completa aún. Conserva: HP por pieza, cabeza=derrota, afinidades, y TODA la base de determinismo/fantasmas/replay (las acciones de turno = input-script).
11. **Naming:** eliminar el prefijo "meda". `medaforce` → **Overdrive** (pendiente confirmar). Auditar otros términos prestados.
12. **Repo:** público en `whatevaaar/nucleo` + **SonarCloud**. T-2 (reescritura de autoría) se hace ANTES del 1er push.
13. **Torso:** pasa a ser 5ª pieza/presencia visual (porta core/defensa; hogar visual del núcleo) — rol exacto se decide junto al combate v2 y la sesión visual.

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
- **Gate de verificación estándar por tarea:** `npm.cmd run typecheck` + `npm.cmd test` + **`npm.cmd run build`**. El `build` (tsc -b + vite build) es OBLIGATORIO — atrapa errores cross-project que `tsc --noEmit` no veía (ver T-3).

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
- Identidad local del repo ya seteada: `whatevaaar <emilianohidalgo314@gmail.com>` (todos los commits futuros la usan).
- ⚠️ Commits previos (2e65490, e30d639, 6a32245, 056fe7b) tienen email `@creai.mx` → **tarea T-2**: reescribir autoría antes del primer push (hacer con agentes idle).
- Al pushear: `gh auth switch --user whatevaaar` → `gh repo create whatevaaar/nucleo --public` → en Windows forzar credential helper de gh en el repo (comandos exactos en memoria `whatevaaar-account`). Push = acción externa: solo cuando el humano lo pida.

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
| T-2  | git | Reescribir autoría de commits previos a `whatevaaar <...gmail>` | Pendiente | — | hacer con agentes idle, antes del 1er push |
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
- **2026-12-17** — `dev-opus-11` (Opus): Sprint 4 S4-2 aceptación. Estado: **✅ entregado** (commit 5cb737b; 6/6 criterios PASS; 204 tests; 0 bugs de dominio — un falso-rojo fue artefacto de test, corregido en el test no en el código).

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
- **2026-12-17** — 🏁 **SLICE v1 COMPLETO.** S4-2 aceptación ✅ 6/6 PASS (commit 5cb737b, 204 tests, 3 gates verdes). 11 commits en master. Sin agentes en curso. Pendientes solo opcionales (T-1/T-2/T-4) + push gated por el humano.
