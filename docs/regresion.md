# Pruebas de interfaz y motor

- `npm run test:coverage` ejecuta Vitest y exige que se invoque cada función declarada en el nivel superior de `src/duelo/engine.ts`. No mide líneas, ramas ni funciones anónimas.
- `npx playwright install --with-deps chromium webkit` instala los navegadores. `TEST_WEBKIT=1 npm run check` reproduce el flujo de CI con pruebas táctiles y geométricas en WebKit y Chromium (sin fallback silencioso).
- `npm run test:ui` usa el último build. Las capturas completas se generan en `scripts/shots`. El lector, la puntería, el armado y los premios tienen referencias RGB de 32 × 48 en `scripts/visual`. La comparación falla con una diferencia absoluta media de 5 o más en 255 o si al menos 3.5% de los canales difieren por más de 30. Esta prueba detecta cambios de composición y color. Las aserciones geométricas siguen comprobando recortes.
- Para revisar un rediseño, ejecutar `npm run build && UPDATE_VISUAL=1 npm run test:ui` localmente. Comparar las capturas con las anteriores antes de incluir las referencias actualizadas. CI nunca las reescribe.

## Contrato de layout de la arena

`scripts/arena-layout.mjs` recorre un duelo real contra Puño de Hierro hasta la ronda 2 y el tutorial en 393×713, 440×796, 320×568, 844×390 y 1280×820. Comprueba:

- Cada robot ocupa su mitad de la escena, conserva la proporción del sprite y alcanza un tamaño mínimo relativo al espacio disponible.
- Los comandos de turno no invaden los robots; las dos cartas básicas no se solapan ni tapan la mano en formato vertical.
- El menú de Arena no admite scroll lateral ni recorta sus botones, y el cierre permanece accesible tras hacer scroll vertical.

CI ejecuta los dos motores y adjunta capturas en `scripts/shots/arena-layout`, tanto si pasa como si falla. Las aserciones de geometría son obligatorias; no se actualiza una captura de referencia para aceptar estos defectos. WebKit con perfil táctil simula el navegador móvil, no sustituye una prueba en un iPhone físico.

Sonar clasifica los recorridos Playwright y su orquestador como tests (no como código de producción); conserva análisis estático sobre ellos. `ArenaLayout.test.tsx` renderiza los componentes reales con una partida inicializada para cubrir la estructura compartida, tutorial, calibración y guardia. La cobertura de código nuevo de producción sigue exigiendo el 80% del Quality Gate.
