# Núcleo · Vida y aprendizaje (siguiente vertical slice)
No agregar campaña, catálogo ni moneda. Hacer del taller un hogar y del robot un compañero.
| Fase | Cambio y criterio de aceptación |
|---|---|
| 0 — Combate | Eliminar la banda de carta duplicada. Controles mínimos en escenario; conservar hasta dos únicamente al cerrar ronda; no saltar reacciones; objetivos, lectura, teclado y calor siguen accesibles. |
| 1 — Tutorial | Duelo de práctica opcional y repetible con motor real, guía por acción, sin alterar partidas, historial, inventario, liga, recompensa ni daño. |
| 2 — Personalidad | Conversaciones contextuales con elecciones sobre valores, respuesta propia y seguimiento; rasgos internos acotados, persistentes y sin moneda/feedback de puntos. |
| 3 — Álbum | Fotos pixeladas generadas con sprite y equipo del momento, etiquetas y fechas; álbum de eventos históricos (compatibilidad con recuerdos antiguos sin falsificar equipo). |
| 4 — Juego | Ritmo y pelota se sienten como actividades compartidas: interpretación, iniciativa y despedida; evitar obligación y grind, mantener señales y progreso existente. |
| 5 — Hábitat | Taller doméstico pixelado con lugares identificables para descanso, juguetes, música, fotos, preparación; controles diegéticos, claros y accesibles. |
| 6 — Reparación | Diagnóstico de circuitos original, determinista, sin temporizador; reparación segura siempre disponible. Resultado de habilidad con bonus/debuff ligero máximo un duelo, no acumulable, registrado y consumido idempotentemente. Bazar: diseño posterior, no economía nueva. |
Cada fase: prueba unitaria o de interacción, build, partida en 390×844 y 1280×800, captura revisada; PR apilados. Finalmente rama integradora distinta, CI y Sonar propios verdes, único merge. Los tests no validan subjetivamente diversión.

## Decisiones y verificación
- Combate: el paso del jugador no equivale a cerrar la ronda. El motor resuelve la reacción, después se conservan hasta dos cartas; el estado de selección no añade otra franja.
- Aprendizaje: el tutorial se abre desde Arena, usa el motor y un armado pedagógico fijo, no el progreso de la partida. Salir, recargar o repetir no cobra daño, derrota ni premio.
- Personalidad: cuidado, coraje y curiosidad (internos, 0–4) se desarrollan por conversaciones de dos niveles; cambian la frecuencia de rituales y la respuesta en duelo. No es una ruta de actividades ni una economía.
- Álbum: capturas de encuentros, duelos, reparaciones, saludos, música y copa; el equipo de cada recuerdo no se recalcula. Se preservan siempre las fotos del primer encuentro y del nombre del jugador; se conservan hasta 30 impresiones. Las historias de versiones anteriores siguen accesibles.
- Juego: demostración audible opcional y seguimiento visual, variaciones libres después del tercer ritmo; la recepción de pelota añade habilidad sin penalizar los pases que ya funcionaban.
- Hábitat: composición pixel original adaptable; banco, estante, cama, alfombra y terminal. El descanso lleva al robot a la cama. El patio de pelota tiene un plano de suelo propio.
- Reparación: 6 caminos de circuito, rotaciones y fallos persistentes. Una solución eficiente otorga +6 de escudo inicial; dos comprobaciones incorrectas o exceso de giros provocan +12 de calor inicial; reparación segura sin efecto. No hay temporizador. Se consume al iniciar un duelo real, no al practicar. El comercio queda pendiente hasta validar este bucle.
- Persistencia: versión 6 compatible con v3–v5; nuevas colecciones opcionales, validación de importación, historial sin duplicados. Los tests de CI incluyen práctica, álbum, juego compartido, vistas del hábitat y reparación, además de toda la regresión anterior.

### Matriz de aceptación
| Fase | Evidencia de interacción |
|---|---|
| 0 | direct-ui, reacciones-ui, cohesion-ui (ataque, reacción, conservación y geometría). |
| 1 | practice-ui (ataque, cierre y reinicio); igualdad del save en reducer. |
| 2 | agency-ui (dos ramas, recarga y derrota), pruebas de rasgos acotados y hábitos. |
| 3 | album-ui (visor, navegación, recarga), captura congelada e importación. |
| 4 | duet-ui (demo audible, eco y recepción); complicidad-ui conserva los niveles, señal y equipo. |
| 5 | habitat-ui (320×568, 390×844, 844×390 y 1280×820; navegación y descanso). |
| 6 | repair-ui (derrota real, tablero, solución y nuevo duelo); 300 semillas y persistencia de fallos. |
