# NÚCLEO

Slice vertical jugable que fusiona **Medabots** (GBA) + **Tamagotchi**: cría un núcleo de
IA, arma tu robot con 4 piezas, cuídalo y pelea batallas deterministas (incluidas peleas
"fantasma" replayables).

> Estado actual: **Sprint 0 — scaffold/esqueleto**. Sin lógica de juego todavía.

## Documentación

La fuente de verdad del diseño y las restricciones duras vive en **[`./docs/`](./docs/)**:

- [`docs/BUILD_SPEC.md`](./docs/BUILD_SPEC.md) — concepto, modelo de datos, reglas de combate
  y crianza, criterios de aceptación.

## Stack

- **Vite + React 19 + TypeScript** (plantilla `react-swc-ts`).
- **Canvas2D** para el render del combate.
- **PWA-ready** (`public/manifest.webmanifest`); service worker completo pendiente.
- **IndexedDB** (vía `idb`) para persistencia local-first, aislada tras `SaveRepository`.
- **Vitest** para tests (incluido el test de determinismo del RNG).

## Arquitectura (Screaming Architecture)

Carpetas por dominio en `src/`:

| Carpeta         | Responsabilidad                                                        |
| --------------- | --------------------------------------------------------------------- |
| `nucleo/`       | Nacimiento, hatching, atributos, afinidades del núcleo *(stub)*       |
| `taller/`       | Inventario de piezas, build-a-bot, skin procedural *(stub)*          |
| `crianza/`      | Cuidado, decaimiento de energía, penalización suave *(stub)*         |
| `combate/`      | Motor determinista, resolución, medaforce, IA, fantasmas *(stub)*    |
| `render/`       | Renderers Canvas2D, compositor de piezas pixel *(stub)*             |
| `persistence/`  | Save/load IndexedDB tras `SaveRepository` *(real)*                   |
| `app/`          | Shell de UI, routing, 5 pantallas *(placeholders)*                   |
| `shared/`       | RNG seedeado, loop de timestep fijo, tipos core *(real)*             |

Reglas duras (ver `BUILD_SPEC.md`): sim pura y determinista separada del render, RNG
seedeado (mulberry32), timestep fijo a 60 ticks/s, persistencia local-first.

## Comandos

```bash
npm install      # instalar dependencias
npm run dev      # servidor de desarrollo (Vite)
npm run build    # build de producción
npm test         # correr tests (Vitest)
npm run typecheck
```
