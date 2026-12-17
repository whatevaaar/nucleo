# NÚCLEO — PM Handoff

> **Qué es esto:** el documento vivo de PM para el desarrollo de NÚCLEO (juego Medabots × Tamagotchi).
> Claude actúa como **PM / segunda mano / orquestador** — NO escribe código; despacha agentes Opus desarrolladores y mantiene este handoff.
> **Si pierdes contexto:** lee este archivo + `BUILD_SPEC.md`, luego continúa desde "Estado actual".
> Última actualización: 2026-12-17

---

## Estado actual
- **Sprint activo:** Sprint 0 — Foundation (scaffold).
- **En curso:** `dev-opus-1` (background) creando el esqueleto del proyecto.
- **Siguiente:** al aterrizar el scaffold → revisar reporte, actualizar backlog, despachar Sprint 1 (motor de combate).
- **Esperando del humano (no bloqueante):** confirmar ubicación del código (claude-stuff vs Documents) y si se quiere repo en GitHub.

## Rol y reglas de operación
- **Claude = PM.** No modifica código directamente. Orquesta subagentes Opus (Agent tool, `model: opus`, `general-purpose`) que implementan.
- Actualiza este handoff tras cada acción relevante: dispatch, entrega de agente, decisión, bloqueo.
- Un slice vertical a la vez; foundation primero, luego dominios, luego integración.
- Antes de paralelizar agentes, verificar que NO toquen los mismos archivos (evitar conflictos de merge).
- Cada agente recibe: (1) leer `BUILD_SPEC.md`, (2) alcance acotado del sprint, (3) "no hagas" explícito, (4) reporte final conciso.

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

## Ubicación de archivos
- **PM docs:** `claude-stuff/nucleo/docs/` (este handoff + BUILD_SPEC).
- **Código:** `claude-stuff/nucleo/` (proyecto Vite; `src/` con Screaming Architecture).
- **Memoria persistente:** `~/.claude/.../memory/nucleo-game.md` (apunta aquí).
- *Opción abierta:* reubicar el código a `Documents\` si se prefiere la convención de web-games del usuario.

## Roadmap / Sprints
### Sprint 0 — Foundation  `[EN CURSO]`
Scaffold Vite+React+TS+Canvas; `shared/` (RNG seedeado, loop timestep fijo, tipos core);
`persistence/` (wrapper IndexedDB); app shell con 5 pantallas placeholder; `git init`;
Vitest + test de determinismo del RNG. **1 agente, secuencial (bloquea todo lo demás).**

### Sprint 1 — Motor de combate (sim pura)  `[PENDIENTE]`
`combate/`: motor determinista, medidores, resolución de impacto, HP por pieza, cabeza=derrota,
medaforce, IA por temperament. Tests de determinismo (mismo seed ⇒ idéntico). **Keystone.**

### Sprint 2 — Dominios  `[PENDIENTE]` (paralelizable tras S1)
- `nucleo/`: nacimiento, hatching, atributos, afinidades.
- `taller/`: inventario, build-a-bot, skin procedural.
- `crianza/`: 4 acciones, decaimiento de energía, penalización suave.

### Sprint 3 — Render + pantallas  `[PENDIENTE]`
`render/`: renderers Canvas2D, compositor pixel por índices+paleta. Cablear las 5 pantallas.

### Sprint 4 — Fantasmas + integración + aceptación  `[PENDIENTE]`
Snapshots de fantasmas, bucle completo, tests de criterios de aceptación.

## Backlog de tareas
| ID | Sprint | Tarea | Estado | Agente | Notas |
|------|--------|-------|--------|--------|-------|
| S0-1 | 0 | Scaffold + shared + persistence + app shell + test RNG | En curso | dev-opus-1 (bg) | lanzado 2026-12-17 |
| S1-1 | 1 | Motor de combate determinista + tests | Pendiente | — | depende de S0-1 |
| S2-1 | 2 | Dominio nucleo (hatching/atributos/afinidades) | Pendiente | — | depende de S1-1 |
| S2-2 | 2 | Dominio taller (inventario/build-a-bot/skin) | Pendiente | — | depende de S1-1 |
| S2-3 | 2 | Dominio crianza (4 acciones/energía/penalización) | Pendiente | — | depende de S1-1 |
| S3-1 | 3 | Render Canvas2D + compositor pixel | Pendiente | — | depende de S2 |
| S3-2 | 3 | Cablear las 5 pantallas | Pendiente | — | depende de S3-1 |
| S4-1 | 4 | Fantasmas (snapshots + replay) | Pendiente | — | depende de S1 |
| S4-2 | 4 | Tests de criterios de aceptación | Pendiente | — | depende de todo |

## Criterios de aceptación (checklist global del spec)
- [ ] Determinismo probado (seed+inputs ⇒ batalla idéntica)
- [ ] Cabeza destruida termina batalla; pieza rota no acciona
- [ ] `energy<30` ralentiza carga y baja poder; alimentar restaura
- [ ] Entrenar sube una afinidad y eso sube el daño de ese tipo
- [ ] Bucle completo: hatch → armar → pelear → ganar pieza → reparar → pelear
- [ ] Fantasma re-pelea idéntico desde su seed

## Dispatch log (agentes lanzados)
- **2026-12-17** — `dev-opus-1` (background, Opus): Sprint 0 scaffold. Estado: **en curso**.

## Riesgos / preguntas abiertas
- Balance de combate sin posicionamiento (melee vs ranged) necesitará playtesting.
- ¿npm/node disponible en esta máquina Windows? (lo confirma el scaffold).
- ¿El código vive en `claude-stuff` o se mueve a `Documents`? ¿Repo GitHub?
- Valores del ROM de Medabots: hoy "inspirado en", no canónicos. Decidir si se verifican.

## Cómo retomar (si se pierde el contexto)
1. Lee `BUILD_SPEC.md` (qué construimos) y este handoff (estado + decisiones).
2. Revisa **Estado actual**, **Dispatch log** y **Backlog**.
3. Si hay agentes en curso: consulta su salida; si ya terminaron, actualiza el backlog y despacha el siguiente sprint.
4. **Claude NO escribe código**: despacha agentes Opus (Agent tool, `model: opus`, `general-purpose`), uno por tarea acotada.

## Changelog
- **2026-12-17** — Creado handoff + BUILD_SPEC. Decisiones 1–8 bloqueadas. Lanzado Sprint 0 (scaffold) en background.
