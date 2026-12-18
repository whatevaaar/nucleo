# NÚCLEO

Cría un compañero, equipa cinco piezas y combina sus cartas con un mazo de programas para enfrentarte a los rivales del barrio.

## Desarrollo

Con Node 22, instala las dependencias con `npm ci --ignore-scripts` y ejecuta `npm run dev`. Para reproducir la validación de un PR instala Chromium con `npx playwright install --with-deps chromium` y ejecuta `npm run check`. Incluye Vitest, TypeScript, el build y las pruebas de navegador sobre ese build.

## Arquitectura

- [App](src/app/README.md) conecta las cuatro pantallas con el estado de la partida.
- [Duelo](src/duelo/index.ts) resuelve cartas, reacciones, intenciones y roturas con una semilla y una secuencia de órdenes.
- [Núcleo](src/nucleo) y [crianza](src/crianza) gestionan nacimiento, afinidades y cuidados.
- [Persistencia](src/persistence) guarda la partida en IndexedDB, incluido el duelo en curso.

Consulta el [plan por fases](docs/FASES.md). Las especificaciones iniciales de combate por ciclos y fantasmas se conservan como antecedentes del prototipo.
