# NÚCLEO — Combate UI & Eclosión · DOC DE DISEÑO (para rebote con el humano)

> Exploración de diseño (NO implementación) para rediseñar **la pantalla de combate** y **el look de la eclosión**.
> Stack: React + Canvas2D, tema oscuro, mobile-first portrait (~360px). Sub-PM visual/UX.
> Base de datos/interacción: `./COMBAT_V2.md`. Vocabulario visual: `./VISUAL_HANDOFF.md`. 2026-12-17.
> Código leído (solo lectura): `app/screens/CombatScreen.tsx`, `app/useBattleController.ts`, `render/battle.ts`, `render/scene.ts`, `render/egg.ts`, `app/styles.css`, `combate/engine.ts`, `combate/abilities.ts`, `combate/types.ts`.

---

## 1. Diagnóstico — por qué el HUD actual falla

El HUD de hoy (`render/battle.ts` + bloques de `CombatScreen.tsx`) es **ilegible por construcción**, no por bug:

1. **Cero texto en el canvas, a propósito.** `battle.ts` no usa `fillText` ("para no acoplar fuentes"). Resultado literal: 5 barras de HP + 5 barras de habilidad + 1 de overclock = **11 barras apiladas por lado, 22 en total**, sin una sola etiqueta, número ni nombre. El usuario no puede saber qué barra es qué pieza, cuánto HP queda, ni qué habilidad está lista. La captura del humano ("barras verdes/naranjas apiladas que no dicen nada") es exactamente esto.
2. **Color sin leyenda = color sin significado.** Verde=HP, naranja/ámbar=habilidad lista, azul=cooldown, rosa=overclock, aguamarina=guardia. Son 5 significados de color que el jugador no tiene forma de decodificar. La franja de Guardia (20% de alto sobre la barra de overclock) es invisible.
3. **Doble fuente de verdad desincronizada.** El canvas dibuja un HUD (barras) y además el DOM dibuja OTRO HUD (cards "Estado", "Cycles", botones de "Apuntar a", "Habilidades"). Hay dos lecturas del mismo estado compitiendo; ninguna es completa y el ojo salta entre canvas y lista de botones.
4. **La parte interesante (los bots) queda aplastada.** `combatBotBounds(..., 0.5)` reserva la **mitad superior entera** para el HUD de barras y comprime los dos bots en la mitad inferior. Lo que debería ser el espectáculo (tus robots chocando, el north-star de `VISUAL_HANDOFF`) es lo más chico y tapado.
5. **El HUD no comunica el bucle de decisión.** No se ve de quién es el turno de un vistazo, cuántos Cycles valen las cartas, qué hace el Overclock, ni los estados (stun/guardia/escudo) **sobre el bot al que afectan**. El jugador no tiene la información para tomar "la decisión que importa" que promete la fantasía.
6. **Interacción sin feedback (ver §3).** Tocar una habilidad solo la encola; nada cambia en pantalla hasta "Terminar turno". Se siente roto y refuerza la sensación de que el HUD "no responde".

**Tesis de rediseño:** una sola jerarquía (canvas = escenario + estado diegético; DOM = mano de cartas + acciones), **texto y números de primera clase**, color con leyenda implícita, y **feedback inmediato por acción**.

---

## 2. Propuestas de layout (portrait ~360px)

Convención común a las tres: zonas verticales fijas. **Barra superior** = meta del combate (ronda/turno). **Escenario** = los dos bots grandes con su estado diegético encima. **Panel inferior** = tu mano de cartas + barra de compromiso. El objetivo visual: *mirás arriba para leer la situación, mirás abajo para decidir*.

Leyenda de glifos usada en los mockups: `◉`=Cycle lleno · `○`=Cycle gastado · `▰▰▰▱▱`=barra HP · `🛡`=Guardia · `⚡`=stun/sobrecalentado · `◆`=escudo · `▮`=medidor Overclock.

### Propuesta A — "Escenario + Mano" (RECOMENDADA)

El canvas es protagonista: bots grandes, HP y estados **flotando sobre cada pieza** (diegético, estilo Into the Breach). El DOM debajo es una **mano de cartas horizontal scrollable**. Minimiza barras abstractas: el HP vive como etiqueta corta sobre el bot, no como 5 pistas sin nombre.

```
┌──────────────────────────────────────┐ 360px
│  RONDA 3        ● TU TURNO            │  barra meta (DOM o canvas top)
│  ◉◉ Cycles      Overclock ▮▮▮▮▮▱ 78   │
├──────────────────────────────────────┤
│                                        │
│   TÚ                     RIVAL  ⚡stun │  ← estados sobre el bot
│   ┌──────┐              ┌──────┐       │
│   │ /■■\ │   «NÚCLEO»   │ /▓▓\ │  ◀tap │  bots GRANDES (canvas)
│   │ |██| │              │ |▓▓| │       │  rival resaltado = objetivo
│   │ /||\ │              │ /||\ │       │
│   └──────┘              └──────┘       │
│   HP cabeza 18/18       cabeza 12/20 ◀ │  ← HP de la pieza APUNTADA,
│   🛡 Guardia            torso  22/30   │    grande y con número
│                                        │
├──────────────────────────────────────┤
│  OBJETIVO: Cabeza rival  [cambiar ▾]   │  selección de objetivo = 1 fila
├──────────────────────────────────────┤
│  TU MANO                               │
│ ┌─────────┐┌─────────┐┌─────────┐ →   │  cartas scrollables (overflow-x)
│ │Disparo  ││Ráfaga   ││Guardia  │      │
│ │Precisión││         ││         │      │
│ │ ◉◉ 2cy  ││ ◉ 1cy   ││ ◉ 1cy   │      │
│ │ daño alt││ daño ·  ││ -50% dmg│      │
│ │ [listo] ││ [listo] ││ CD 1    │      │  estado: listo / CD n / rota
│ └─────────┘└─────────┘└─────────┘      │
├──────────────────────────────────────┤
│   [ ⚡ OVERCLOCK: aturde + escudo ]    │  solo visible/activo si ▮=100
│   [     TERMINAR TURNO (▶)        ]    │
└──────────────────────────────────────┘
```

- **HP por pieza:** no 5 barras ciegas. Sobre cada bot se muestra el HP de **la cabeza** (siempre, porque define derrota) + **la pieza apuntada** con número grande. Las otras piezas se leen como mini-pips de color en la silueta del bot (pieza rota = atenuada/tachada en el sprite, ya soportado por poses `broken`). Tap en una pieza del rival = apuntar ahí y ver su HP.
- **Cycles:** pips `◉◉` arriba; además cada carta muestra su costo en pips. Al armar el plan, los pips que se gastarán se "apagan" en vivo.
- **Overclock:** barra etiquetada con número + **texto de qué hace** ("aturde + escudo"). Nada de barra rosa muda.
- **Pros:** máximo game-feel, el escenario brilla, encaja con el north-star ("veas tu bot grande"); cartas = hook MTG directo. **Cons:** más trabajo de canvas (texto diegético, anclas sobre piezas); requiere `fillText` en el canvas de combate.

### Propuesta B — "Tarjetas de combatiente" (más conservadora, 100% DOM encima del canvas)

El canvas solo pinta los bots (sin HUD). Todo el estado vive en **dos tarjetas DOM** (reutiliza `.card`, `.statbar`, `.badge` de `styles.css`) — cero `fillText`, respeta la decisión original de no acoplar fuentes al canvas.

```
┌──────────────────────────────────────┐
│  RONDA 3 · TU TURNO · ◉◉ Cycles       │
├──────────────────────────────────────┤
│      ┌──────┐          ┌──────┐        │  canvas: solo los 2 bots
│      │ bot  │   VS     │ bot  │ ⚡     │  (estados como badges DOM
│      └──────┘          └──────┘        │   superpuestos en esquina)
├─────────────────┬────────────────────┤
│ TÚ              │ RIVAL  ⚡sobrecal.  │  dos tarjetas lado a lado
│ Cabeza ▰▰▰▰▰ 18 │ Cabeza ▰▰▱▱▱ 12 ◀   │  HP con nombre+número por fila
│ Torso  ▰▰▰▰▱ 24 │ Torso  ▰▰▰▱▱ 22     │  (tap fila rival = apuntar)
│ Brazo→ ▰▰▰▰▰ 15 │ Brazo→ ▰▱▱▱▱ 4      │
│ Brazo← ▰▰▰▱▱ 11 │ Brazo← ──roto──     │
│ Piernas▰▰▰▰▰ 13 │ Piernas▰▰▰▰▱ 9      │
│ 🛡Guardia ◆30   │ OC ▮▮▮▱▱ 60         │
├─────────────────┴────────────────────┤
│ HABILIDADES (toca para encolar)        │
│ • Disparo Precisión  ◉◉ 2cy · listo    │  lista vertical (como hoy,
│ • Ráfaga             ◉ 1cy · listo     │   pero con costo+efecto+estado
│ • Golpe Pesado       ◉◉ 2cy · CD 1     │   legibles en cada fila)
│ • Guardia            ◉ 1cy · listo     │
│ • Reposición         ◉ 1cy · CD 2      │
├──────────────────────────────────────┤
│ PLAN: Ráfaga→cabeza, Guardia  (◉◉ → ○○)│  plan encolado visible
│ [ ⚡ OVERCLOCK 100 ]  [ TERMINAR ▶ ]   │
└──────────────────────────────────────┘
```

- **Pros:** mínimo riesgo técnico; reusa tokens CSS existentes; HP completísimo de las 5 piezas con nombre+número; no toca el canvas más allá de dibujar bots; accesible (texto real DOM). **Cons:** menos "juego" y más "planilla"; dos tarjetas de 5 filas comen mucho alto en 360px (scroll); el escenario pierde protagonismo frente a las tablas.

### Propuesta C — "Compacto de barra dual" (híbrido denso)

Pensado si el alto es crítico. Resume cada bot en **una barra de HP agregada segmentada por pieza** (como barra de jefe con muescas) + fila de íconos de pieza para el detalle fino. Mano de cartas como en A.

```
┌──────────────────────────────────────┐
│ R3 · TU TURNO            ◉◉  OC▮▮▮▱ 70 │
├──────────────────────────────────────┤
│ TÚ    [C|T|B|B|P] ▰▰▰▰▰▰▰▰▱▱  81/95    │  barra agregada con muescas
│ RIVAL [C|T|B|x|P] ▰▰▰▰▱▱▱▱▱▱  47/90 ⚡ │  'x' = pieza rota; tap muesca
├──────────────────────────────────────┤  = apuntar a esa pieza
│   ┌──────┐              ┌──────┐        │
│   │ bot  │              │ bot  │        │  bots grandes (canvas)
│   └──────┘              └──────┘        │
│   APUNTANDO A: Cabeza rival 12/20       │  detalle de la pieza apuntada
├──────────────────────────────────────┤
│ ┌───────┐┌───────┐┌───────┐┌───────┐ → │  mano de cartas scrollable
│ │Disparo││Ráfaga ││Guardia││Reposic││   │
│ │◉◉ list││◉ list ││◉ list ││◉ CD2  ││   │
│ └───────┘└───────┘└───────┘└───────┘   │
│ [ ⚡ OVERCLOCK ]   [ TERMINAR TURNO ▶ ] │
└──────────────────────────────────────┘
```

- **Pros:** compacto, el escenario respira, lee "boss fight". La barra segmentada comunica "a esta pieza le queda poco" sin 5 pistas separadas. **Cons:** la muesca-por-pieza es más difícil de tocar con precisión en móvil; agregar HP puede ocultar que una pieza concreta está casi rota si el total aún se ve alto.

---

## 3. Modelo de interacción con feedback (el constraint del `tick`)

**El problema real, ahora con precisión del motor:** en `useBattleController.ts`, `useAbility()` solo hace `enqueueInput(...)` + `sync()`. **No llama `tick`.** `tick` solo corre en `endTurn()`. Como la resolución (daño, cooldowns, HP) ocurre dentro de `tick`, **cada click no cambia nada visible**: el jugador encola a ciegas y todo "explota" junto al Terminar turno. De ahí el "se siente roto".

**Hallazgo clave del motor (`engine.ts` → `tick`):** `tick` **drena la cola `pending` acción por acción** y **se detiene en el primer `endTurn`** (`processInput` devuelve `'end'` → `break`). Es decir, **el motor YA resuelve input-por-input**: si encolás UNA habilidad y llamás `tick` sin un `endTurn`, resolvería esa habilidad... pero además `tick` llama `endTurn(state)` al final incondicionalmente, cerrando el turno. O sea: hoy `tick` = "resolver lo pendiente Y cerrar el turno". Esa es la fricción a resolver.

### Opción A — "Plan proyectado" (sin tocar el motor)

Cada click **arma un plan visible** en el DOM (habilidades encoladas + objetivo + Cycles proyectados que se apagan en vivo), con **feedback simulado** (preview no-autoritativo): números de daño estimado, pips de Cycle gastándose, carta pasando a estado "en plan". El plan **se compromete** al "Terminar turno", que recién ahí encola todo + `tick` + resuelve + anima.

- **Qué implica en código:** todo en la capa app/UI. El controller mantiene un `plannedInputs: CombatInput[]` en React state; `useAbility` empuja al plan (no al motor) y actualiza una vista proyectada (Cycles restantes = `cycles - sum(costos)`, respetando refund). "Terminar turno" vuelca el plan a `enqueueInput` + un `endTurn` + `tick` + `advanceAiTurns`. El canvas puede animar la secuencia del log resultante (ya hay `attackingSlots` + flash).
- **Pros:** cero cambios al motor → determinismo/tests/fantasmas intactos; feedback inmediato en el plan; permite "deshacer" una carta antes de comprometer (bueno para "decisión que importa"); el preview de daño es un hook táctico lindo. **Cons:** el daño del preview es **estimado** (el real depende de tiradas de hit/crit seedeadas dentro de `tick`) → hay que comunicarlo como "estimado" o mostrar solo rango, o el jugador siente mentira; la resolución sigue ocurriendo "toda junta" al comprometer, solo que ahora anticipada visualmente.

### Opción B — "Resolver por acción" (cambio chico al motor)

Separar en el motor "resolver una acción pendiente" de "cerrar turno". Hoy están fundidos en `tick`.

- **Qué implica en código:** añadir al motor un `step(state)` que drene `pending` **sin** llamar `endTurn` (resuelve las acciones encoladas y para), y dejar `endTurn`/`tick` para el cierre explícito. El controller: `useAbility` → `enqueueInput` + `step` + `sync` (resolución REAL e inmediata, con daño/HP/log de verdad); el botón "Terminar turno" → `endTurn`-input + cierre + IA. `simulateBattle` headless no cambia (sigue inyectando por turno y llamando `tick`), así que **determinismo y el input-script se preservan** si `step` consume RNG en el mismo orden. Hay que cubrir con tests que `step*n + cerrar` ≡ `tick` con la misma cola (misma secuencia de consumo de RNG).
- **Pros:** feedback **real**, no estimado: cada carta pega de verdad al tocarla, HP baja, el bot se anima, el overclock sube. Es el game-feel de MMBN/Into the Breach. **Cons:** toca el core de combate (riesgo de romper determinismo/replays/fantasmas); una vez tocás una carta, **ya se resolvió** → pierdes el "deshacer antes de comprometer" (mitigable: no es necesariamente malo, encaja con "turnos comprometidos").

### RECOMENDACIÓN de interacción → **Opción B**, acotada.

El valor nuclear que falta es *feedback inmediato y verdadero*. La Opción A entrega feedback pero **falso** (preview estimado) y deja la resolución igual de "en bloque". La Opción B es un cambio pequeño y localizado (`step` = `tick` sin el `endTurn` final; literalmente extraer el bucle de drenado), reutiliza toda la maquinaria existente y da el feel correcto: *tocás Ráfaga → el rival se sacude y pierde HP ya*. El determinismo se protege con un test de equivalencia (`step`-por-`step` + cierre == `tick` monolítico para la misma cola de inputs) y manteniendo `simulateBattle` en el camino `tick`. **Si el PM quiere riesgo cero esta iteración**, caer a Opción A como puente y migrar a B después (ambas comparten la UI de plan/mano).

---

## 4. Look de la eclosión — 3 direcciones

**Por qué la actual no gusta (`render/egg.ts`):** cáscara beige moteada (`#e8e2d0`/`#c7bfa6`) con contorno marrón → lee **"huevo de granja" / orgánico-naturalista**, choca con el north-star **mecha / sci-fi / GBA**. El core revelado (orbe con halo + brillo especular blanco) es genérico "gema brillante", no "núcleo de IA". `styles.css` fuerza `image-rendering:auto` en `.egg-canvas` ("curvas suaves, no pixel-art") → incoherente con el resto pixelado. El tema es oscuro/tech (`--bg:#0b1020`, `--accent:#4fd1c5`) y el huevo no lo habita.

### Dirección 1 — "Cápsula de incubación / pod tecnológico" (RECOMENDADA)

No es un huevo orgánico: es una **cápsula/celda de criogenia** con el núcleo suspendido dentro. Eclosión = la cápsula se despresuriza, las placas se abren, el núcleo cobra energía.

- **Vibe:** sci-fi limpio, "estás criando IA", coherente con mecha-GBA.
- **Paleta:** carcasa metal oscuro (`#1c2740`/`#27406a` del tema) + vidrio azulado + glow de la paleta del núcleo (`palette.accent`) adentro. Cero beige.
- **Forma:** cápsula vertical redondeada con dos **placas-compuerta** y línea de sello central; luz interior pulsante.
- **Animación por fase (encaja con el `progress`/`anim` ya existentes):** `egg`=cápsula sellada, glow interior tenue latiendo lento · `hatching`=líneas de sello se iluminan, la compuerta vibra, el glow sube con `progress` · `hatched`=placas se separan, el núcleo flota y pulsa con `anim`.

```
   egg            hatching           hatched
  ╔══════╗        ╔══════╗          ╔═    =╗
  ║▁▁▁▁▁▁║        ║┄┄┄┄┄┄║          ║      ║
  ║│ ·· │║        ║│ ·· │║ (vibra)  ╚┐ ◯◉ ┌╝  núcleo
  ║│ ◦◦ │║        ║│ ◦◦ │║          ┌┘ ◉◉ └┐  flotando
  ║│ ·· │║        ║╪══╪══╪║ sello    ║  **  ║  + anillo
  ║▔▔▔▔▔▔║        ║▔▔▔▔▔▔║  brilla   ╚═    ═╝  pulsante
  ╚══════╝        ╚══════╝
  glow lento      grietas de luz    placas abiertas
```

### Dirección 2 — "Huevo-chasis de datos" (mantiene la silueta ovoide, la re-vistes de tech)

Conserva el óvalo (menos trabajo, re-skin del `fillEgg`) pero el material es **placa metálica segmentada con circuitería grabada**, no cáscara orgánica. Las "grietas" dejan de ser fracturas marrones y pasan a ser **líneas de circuito que se encienden** (del color de la paleta).

- **Vibe:** "huevo pero robótico", puente seguro desde lo actual.
- **Paleta:** carcasa `#22283a` con paneles, juntas en `palette.dark`, circuitos que se iluminan en `palette.accent`; sin moteado beige.
- **Forma:** mismo óvalo, dividido en 4–6 **paneles hexagonales/placas** con tornillos de pixel; el "cascarón" abierto son **dos medias-carcasas metálicas** (reusa el `hatched` actual, re-coloreado).
- **Animación:** `hatching` = los circuitos se encienden uno a uno con `progress` (reemplaza `drawCracks`), vibración igual; `hatched` = carcasa se parte por las juntas, núcleo sale con destello.

```
   egg            hatching            hatched
    ╭──╮            ╭──╮               ╭╮  ╭╮
   ╱▦▦▦╲          ╱▦┿▦╲ circuito      ╱╲  ╱ ╲
  │▦▦▦▦▦│        │▦┿▦╋▦│ encendido    │  ◉◉  │  núcleo
  │▦▦▦▦▦│        │╋▦▦┿▦│              ╲  ◉◉  ╱
   ╲▦▦▦╱          ╲▦╋▦╱               ╲╱  ╲╱
    ╰──╯            ╰──╯              carcasa partida
```

### Dirección 3 — "Semilla-fragmento / cristal reactor"

Más estilizado: el núcleo NO está envuelto en huevo sino **cristalizado** — un poliedro de energía opaco que se va volviendo translúcido hasta revelar el core. "Eclosión" = el cristal se resquebraja en facetas de luz.

- **Vibe:** arcano-tech, el más distintivo; se despega de "huevo" por completo.
- **Paleta:** cristal `palette.dark` translúcido → facetas que fulguran en `palette.light`/`accent` sobre el fondo radial oscuro de `.egg-canvas`.
- **Forma:** rombo/poliedro facetado (pixel-art de facetas planas) en vez de óvalo.
- **Animación:** `hatching` = facetas se iluminan y el cristal se vuelve translúcido con `progress`; `hatched` = las facetas se desprenden hacia afuera y el core queda flotando.

```
   egg           hatching          hatched
    ◆              ◆                 · ◇ ·
   ◆◆◆            ◇◆◇  facetas       ◇  ◉  ◇  facetas
  ◆◆◆◆◆          ◇◆◉◆◇  iluminán-   ·  ◉◉  ·  volando
   ◆◆◆            ◇◆◇   dose         ◇  ◉  ◇
    ◆              ◆                 · ◇ ·  core libre
```

**Nota transversal:** sea cual sea la dirección, cambiar `image-rendering:auto` → `pixelated` en `.egg-canvas` (o rediseñar con formas suaves pero coherentes) para no romper la coherencia con el resto del juego, y usar siempre `palette.*` del núcleo para que **cada núcleo eclosione con su color** (refuerza "cada bot se siente diferente").

---

## 5. RECOMENDACIÓN FINAL (lista para rebote)

- **Layout → Propuesta A ("Escenario + Mano").** Es la que cumple el north-star: bots grandes y protagonistas, HP/estados **diegéticos sobre cada pieza**, habilidades como **cartas** con nombre + costo en pips + efecto + estado (listo/CD/rota), Cycles como `◉◉`, Overclock etiquetado con qué hace, y ronda/turno en la barra superior. Si el PM prefiere riesgo técnico mínimo esta iteración, **Propuesta B** (todo DOM, cero `fillText`) es el fallback honesto y reutiliza tokens CSS existentes; A y B comparten el panel inferior de cartas, así que migrar A←B después es barato.
- **Interacción → Opción B ("resolver por acción"), acotada:** extraer un `step(state)` = el bucle de drenado de `pending` **sin** el `endTurn` final; `useAbility` → `enqueue + step + sync` (daño/HP/animación reales al tocar); "Terminar turno" → cierre + IA. Blindar con un test de equivalencia contra `tick` y dejar `simulateBattle` intacto para no tocar determinismo/fantasmas. Puente admisible: Opción A ("plan proyectado", cero cambios al motor) si se quiere shippear la UI antes que el cambio de motor.
- **Eclosión → Dirección 1 ("Cápsula de incubación").** Mata el look "huevo de granja", encaja con mecha/sci-fi/tema oscuro, reusa `progress`/`anim` ya existentes, y hace que cada núcleo eclosione con **su** paleta. Dirección 2 es el re-skin seguro si se quiere conservar la silueta ovoide y el código de `hatched` actual.

### Decisiones abiertas que el humano debe zanjar
1. **¿Motor o no?** Opción B (tocar `engine.ts` con `step`) vs A (preview estimado, cero motor). Define el feel y el riesgo de esta iteración.
2. **`fillText` en el canvas de combate:** ¿aceptamos texto diegético en canvas (habilita Propuesta A plena) o mantenemos la regla "sin fuentes en canvas" (empuja a Propuesta B / HP como DOM superpuesto)?
3. **Cuánto HP mostrar siempre:** las 5 piezas con número (B/C, denso) vs. solo cabeza + pieza apuntada con el resto en la silueta (A, limpio). Trade-off legibilidad-completa vs. game-feel.
4. **Preview de daño:** si vamos por A, ¿mostramos daño estimado (riesgo de "mentir" por las tiradas seedeadas) o solo el costo en Cycles? Con B no aplica (daño real).
5. **Dirección de eclosión:** Cápsula (1) vs. re-skin ovoide (2) vs. cristal (3) — cuánto nos alejamos de "huevo".
6. **Coherencia pixel-art del huevo:** ¿`.egg-canvas` pasa a `pixelated` para alinear con el resto, o la eclosión se queda con curvas suaves?
