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

## Implementación y regresión por fase
- **0** — Reemplazar interacciones no nativas y corregir conversión, ordenación, callbacks y RNG sin alterar la secuencia. Vector límite del RNG y suite completa. Revisar el gate real; nunca reinterpretar ausencia de Sonar como éxito.
- **1** — Guía compacta antes de la primera pelea, revelable en la liga; validar que no aparezca para veteranos ni bloquee acciones. La guía expandida se redujo tras revisar móvil.
- **2** — Proyectar desde el motor las intenciones realmente canceladas, excluyendo pasos resueltos y previamente inválidos. Mostrar el dato en el objetivo, no en un banner; mantener selección/defensa. Probar que la proyección no modifica el estado.
- **3** — Registrar hardware reparado y rival en un recuerdo opcional compatible con partidas anteriores, sin coste ni premio repetible. Probar derrota real, reparación, recarga y cancha; alinear la cancha con las coordenadas físicas de pelota y robot.
- **4** — Exponer nuevas/pérdidas de sinergia de hardware montado; no prometer combos de cartas ausentes. Simplificar colección, respetar límite de copias. Probar chasis y descartar antes de guardar, equipar, quitar y añadir programas.
- **5** — En duelos nuevos, garantizar una carta rara no descubierta de la familia usada en la primera victoria; conservar deterministicidad, las dos familias restantes y odds de pieza. En la primera victoria mostrar celebración explícita; añadir contexto de ruta y corregir el nombre del rival en móvil. Probar tres familias en 100 semillas y liga completa, recarga y siguiente temporada.

La sesión `scripts/cohesion-ui.mjs` prueba 390×844 y 1280×800 con partidas nuevas; incorpora flujo acumulativo de fases 1–4 y pasa a la suite de UI. La liga completa se comprueba mediante `scripts/playtest.mjs` en móvil y modo `ONLY_TOURNAMENT=1` en escritorio. No confundir tests automatizados con validación de diversión por jugadores humanos.

## Evidencia acumulada
- Build, 465 pruebas automatizadas y 47/47 funciones instrumentadas del motor: OK.
- Suite integral de Chromium y escenarios de cohesión a 390×844 y 1280×800: OK.
- Victoria, derrota, tres rutas, liga completa invicta, reparación y recarga: OK.
- Seis PRs de fase con regresión y análisis de Sonar satisfactorios (#81–#86).
- Rama de integración separada para que Sonar analice explícitamente el diff acumulado contra master; este último gate es obligatorio.
