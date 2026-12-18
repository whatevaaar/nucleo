# Núcleo · Plan por fases

Cada fase lleva un PR. Antes de integrar, comprobar la suite, el build y el resultado de Sonar para la última revisión.

1. **Recorrido y regresión.** Desde instalación limpia, ganar y perder en escritorio y móvil. Verificar recarga durante reacción, premio pendiente, cobro único, recuerdos, reparación y revancha. Ejecutar también las pruebas de mazos, cartuchos, señal y geometría horizontal.
2. **Guardado seguro.** Conservar partidas incompatibles, migrar v3, simular errores de lectura y escritura. Poder reintentar sin perder la decisión pendiente.
3. **Deuda técnica.** Inventariar consumidores del combate antiguo, trasladar la cobertura útil a Arena y retirar módulos sin uso. Separar la presentación de las reglas sin cambiar repeticiones deterministas.
4. **Liga del Barrio.** Primer recorrido de tres encuentros con un rival que vuelve adaptado. Persistir avance y consecuencias de una derrota. Validar si los jugadores cambian de armado por iniciativa propia.
5. **Personalidad.** Vincular una experiencia compartida con una iniciativa y una decisión táctica futura. Comparar dos historias de la misma medalla y conservar los vínculos existentes.
6. **Balance.** Medir victorias, roturas, duración, oportunidades y uso de Overclock por estrategia y rival. Acordar umbrales con partidas humanas antes de automatizar alertas.
7. **Presentación.** Mantener visible al compañero al jugar, comparar tres recompensas en móvil y mejorar el impacto de roturas. Validar capturas y movimiento reducido.

## Reproducción local

Con Node 22, ejecutar `npm ci`, `npx playwright install --with-deps chromium` y `npm run check`. Para repetir solo el navegador con un build existente usar `npm run test:ui`. Se puede indicar un Chromium local mediante `CHROMIUM_PATH`. El servidor usa un puerto local disponible. Las capturas quedan en `scripts/shots`.
