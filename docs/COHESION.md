# Cohesión · vertical slice
No ampliar el catálogo, campaña o economía. Pulir la primera liga y un compañero.

| Fase | Entrega | Aceptación / playtest |
|---|---|---|
| 0 · Fiabilidad | Resolver las 13 observaciones de fiabilidad del gate de master, conservar RNG y lector | Vector RNG heredado, suite, lectura carta y partida escritorio/móvil sin regresión. |
| 1 · Primeros 15 minutos | Una primera sesión que orienta al jugador sin tutorial obligatorio, enseña objetivo, fuente y uso de señales en la partida real | Del despertar a primer duelo; orientación contextual opcional, no repetir en partidas experimentadas. |
| 2 · Combate | Contrajuego visible, aviso de calor y confirmación táctica, roturas e impactos distinguibles | Predicción igual al resultado; no tapar mano ni objetivo; móvil y desktop, teclado/reacciones. |
| 3 · Compañero | La reparación y victoria se convierten en momentos compartidos; recuerdo específico y personalidad, no castigo económico | Reparación conserva piezas, persiste memoria, no premia repetir por puntos; pelota anclada al suelo. |
| 4 · Taller | Comparación de fantasía y más mensajes tácticos, mejorar jerarquía del editor de mazos | Comparar y cancelar chasis, equipar y reclutar cartas; ninguna modificación involuntaria. |
| 5 · Liga | Recompensas interesantes, celebración, rutas legibles que cuentan una historia | Primera victoria abre descubrimiento; recompensas limitadas, idempotentes, adaptación final intacta. |

Cada fase ejecuta pruebas de regresión, build y sesión UI en 390×844 y 1280×800; revisar capturas antes de aceptar cambios intencionales de referencia visual. PRs apilados (cada rama contra la anterior), PR integrador final contra master; único merge si CI y Sonar están verdes. Si el gate no informa resultado, no fusionar. Mantener recuperación de partidas existentes; sin expansión de features.
