# Pruebas de interfaz y motor

- `npm run test:coverage` ejecuta Vitest y exige que se invoque cada función declarada en el nivel superior de `src/duelo/engine.ts`. No mide líneas, ramas ni funciones anónimas.
- `npx playwright install --with-deps chromium webkit` instala los navegadores. `TEST_WEBKIT=1 npm run check` reproduce el flujo de CI con una prueba táctil de selección, lectura y salida al rotar en WebKit.
- `npm run test:ui` usa el último build. Las capturas completas se generan en `scripts/shots`. El lector, la puntería, el armado y los premios tienen referencias RGB de 32 × 48 en `scripts/visual`. La comparación falla con una diferencia absoluta media de 5 o más en 255 o si al menos 3.5% de los canales difieren por más de 30. Esta prueba detecta cambios de composición y color. Las aserciones geométricas siguen comprobando recortes.
- Para revisar un rediseño, ejecutar `npm run build && UPDATE_VISUAL=1 npm run test:ui` localmente. Comparar las capturas con las anteriores antes de incluir las referencias actualizadas. CI nunca las reescribe.
