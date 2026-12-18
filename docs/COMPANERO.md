# De mascota a compañero

Objetivo de la primera entrega: que dos núcleos de la misma medalla se comporten distinto por lo vivido con el jugador. Todo ocurre en el taller.

1. Presencia. Observar sin pulsar nada, seguir la mano, cambiar de postura y proponer una actividad. Pausar la iniciativa mientras haya un panel abierto.
2. Carácter. Combinar naturaleza fija, costumbres adquiridas y ánimo transitorio. Distinguir pedir espacio de querer jugar. Recuperarse sin castigo, incluso al cerrar la app.
3. Pelota. Lanzar con el dedo o teclado, rebotar en las paredes, aprender a anticipar y devolver. Conservar la práctica de señales y sus desbloqueos.
4. Memoria. Guardar hitos por núcleo, evocarlos en el taller y mostrar su objeto favorito. Verificar partidas antiguas y persistencia después de recargar.

Prueba de diseño: comparar dos Gatos después de jugar por la izquierda con uno y acariciar al otro. Volver después de una derrota, acompañarlo y observar la próxima derrota. Preguntar al jugador qué aprendió su robot sin enseñarle los contadores. Si solo recuerda un marcador, revisar las iniciativas antes de añadir más juguetes.

Quedan fuera las excursiones, la crianza de varios robots, el mantenimiento manual y los cambios al motor de combate.

## Fases 5 a 8

5. Cuidados. Cada ajuste devuelve una pieza a la vista previa. Confirmar el último completa la reparación. Conservar reparación rápida y recarga. La siesta recupera cinco puntos al iniciarse.
6. Complicidad. Responder a la iniciativa de la medalla para inventar un saludo. Enseñar cuatro notas. Volver a escucharlas espontáneamente y descubrir una evocación en Recuerdos.
7. Combate. Recordar rival, pieza y carta. Reconocer la última señal en ofertas compatibles, sin alterar el coste, el azar ni la selección de cartas.
8. Vida cotidiana. Intercalar gestos propios, ensayos y actividades aprendidas. Conservar la melodía en el banco. Respetar la preferencia de movimiento reducido.

Verificar en vertical y horizontal. Probar una partida sin recuerdos, dos derrotas con consuelo intermedio y el retorno después de recargar. El sonido espontáneo depende de la activación de audio del navegador.

## Verificación de variedad y movimiento

Ejecutar `npm test -- --maxWorkers=3 --minWorkers=1`. La prueba `variety.test.ts` recorre 100 semillas por medalla y escenario, con 180 segundos simulados en cada combinación. El historial guarda las últimas cuatro actividades. Entre dos invitaciones espontáneas deben transcurrir al menos tres actividades. El consuelo por derrota y las respuestas directas tienen prioridad aparte.

| Indicador por sesión nueva de tres minutos | Oso | Abeja | Gato |
| --- | ---: | ---: | ---: |
| Invitaciones antes del ajuste | 5.98 | 5.98 | 5.98 |
| Invitaciones tras el ajuste | 3.48 | 4.84 | 4.32 |
| Aperturas distintas en 100 semillas | 8 | 8 | 8 |

Los escenarios son partida nueva, avanzada, daño de brazo y piernas, y derrota. En 1,200 sesiones se registraron 32,617 decisiones autónomas sin repeticiones inmediatas de familia ni incumplimientos de las restricciones comprobadas. La partida avanzada produjo diez aperturas distintas por medalla. El ciclo anterior arrancaba siempre por la misma actividad para un estado dado.

En Chromium móvil se revisaron las tres invitaciones, la orientación horizontal y vertical, el seguimiento de la luz con orugas, patas y sin piernas y la preferencia de movimiento reducido. Quedan pendientes Safari en iPhone y la evaluación con jugadores externos. Preguntar qué quería el robot, qué gesto cambió después de responder y si se percibió una secuencia fija.
