# NÚCLEO · Un taller menos predecible

Base de revisión `4b39e12`. Alcance de una medalla en el taller. Sin excursiones ni cambios al balance del duelo.

## Objetivo

Que quien regresa distinga qué le gusta a su robot, qué aprendió de él y cuándo quiere hacer algo juntos. El jugador debe poder decidir participar, observar o seguir con otra cosa. La inactividad también es una conducta válida.

En `Companion.tsx` el contador arranca en cero al montar y avanza cada 6.5 segundos. En `ritual.ts` los turnos impares recorren una lista fija. En una partida nueva sin interrupciones, el gesto propio regresa cada 26 segundos. La selección por preferencias de `companion.ts` solo controla parte del tiempo. Agregar más entradas al ciclo alargaría el patrón.

## Entrega 1 · La pelota como referencia de arte

- Extraer la paleta y el dibujo por celdas de `PixelArt.tsx` para compartirlos con un componente de objetos del taller. Mantener los dibujos de cartas intactos. Usar `Riko.tsx` y `sprites.ts` como referencia de escala, iluminación y contorno.
- Redibujar la pelota a 16 × 16 celdas como punto de partida. Contorno escalonado de un píxel oscuro, brillo crema arriba a la izquierda, cuerpo naranja, sombra roja y contacto con el piso en violeta. Paleta inicial `#100f25`, `#292542`, `#fffbe6`, `#ff723b`, `#bf3453`, `#ffdc54`.
- Usar el mismo sprite en el banco y la cancha. Dibujar cuatro orientaciones, una pose de impacto y la estrella de los cinco pases dentro de la cuadrícula. Elegir orientación por distancia recorrida. Separar sombra, trayectoria física y superficie táctil. Conservar el tamaño de toque aunque el dibujo sea menor.
- Retirar el círculo, degradado radial y sombra suave de `.orb`. Usar SVG con `crispEdges`, posiciones visuales ajustadas a píxeles y escalas enteras cuando quepan. No redondear las coordenadas de la simulación.
- Aplicar el mismo criterio a cajita, cinta, tornillo, vapor, punto de luz, notas y destellos. Mantener los emoticonos como lenguaje del robot. Sustituir los símbolos tipográficos que representan objetos, porque su apariencia depende del dispositivo.

**Salida**. Comparar capturas del robot junto a cada objeto en el taller y en juego. Revisar tamaño nativo y ampliado, antes y después de ganar la estrella. Comprobar que los rebotes y el teclado siguen funcionando. Aprobar esta referencia antes de producir más objetos.

## Entrega 2 · Decisiones entre actividades

Separar la decisión de la animación. El selector puro recibe estado, reloj, semilla y eventos. Devuelve una intención con duración y alternativas. El componente representa sus etapas y acepta interrupciones.

1. Resolver primero límites y respuestas directas. Si pidió espacio, respetarlo. Si se abre un panel, suspender la secuencia y su audio. Una derrota reciente tiene prioridad sobre una celebración anterior.
2. Filtrar por requisitos reales. Sin melodía aprendida no se tararea. Sin brazos no se hacen malabares. Con piernas rotas se sigue la luz con los ojos. Una propuesta con la pelota debe poder aceptarse.
3. Ponderar las opciones restantes por medalla, energía, afecto, historial de pases, recuerdo relevante y tiempo desde la última aparición. Incluir reposo tranquilo, mirada y observación.
4. Elegir con semilla y un contador independiente del combate. Variar duración y pausa según la acción. Probar miradas de 1–3 s, actividades de 4–10 s y pausas de 3–12 s. Son parámetros de prueba.
5. Recordar las últimas cuatro familias por núcleo. Evitar repetir la última y reducir temporalmente las otras tres. Si ninguna resulta viable, descansar. Eximir las respuestas que pide explícitamente el jugador.
6. Guardar contador e historial al completar actividades relevantes. Evitar escrituras por fotograma y cambios en `lastSeenAt` que alteren el consumo de energía. Cargar partidas anteriores con valores opcionales. Al regresar, elegir desde el historial sin reproducir eventos acumulados.

**Salida**. Conservar la reproducibilidad de una sesión de prueba sin reiniciar siempre con la misma coreografía. Poder explicar qué disparó cada decisión mediante una traza disponible solo en desarrollo.

## Entrega 3 · Tres escenas que admiten respuesta

Prototipar primero la pelota de Gato de principio a fin. Extender las otras dos cuando la primera se entienda sin tutorial. Cada escena tiene anticipación, acción, espera y un desenlace visible.

| Medalla | Iniciativa | Si participas | Si observas | Qué cambia después |
| --- | --- | --- | --- | --- |
| Gato | Mira la pelota, amaga con tocarla y la empuja hacia ti | Devuélvela con un deslizamiento corto en el banco | La frena con el pie y mira hacia otro lado | Si sueles devolverla por la izquierda, espera de ese lado |
| Abeja | Golpea la caja dos veces y deja un silencio | Completa el compás tocando la caja | Improvisa el cierre con una nota suya | Incorpora el final aprendido a la melodía de cuatro notas |
| Oso | Tras una pelea difícil se frota las manos y ofrece una | Toca su palma para acompañarlo | Se sienta y recupera la calma solo | Si ya lo consolaste, reconoce el gesto y ofrece la mano antes |

Distinguir el toque habitual de la respuesta mientras la invitación esté activa. Mantener una alternativa accesible por botón o teclado. Ignorar la invitación no reduce energía ni vínculo. Las repeticiones cambian la conducta sin llenar el álbum de duplicados.

## Entrega 4 · Animación y evaluación

- Coordinar visor, casco, hombros, piernas y objeto. La mirada anticipa el movimiento. El objeto sale de la mano al soltarlo y la sombra permanece en el piso. Probar con orugas, patas, brazos asimétricos y piezas ausentes.
- Crear poses discretas de contacto en la cuadrícula. Evitar que la rotación continua deforme el contorno. Con movimiento reducido usar poses legibles, sin saltos ni parpadeos. Cancelar audio y temporizadores al ocultar la pestaña.
- Simular 100 semillas por medalla en partida nueva, avanzada, con daños y tras derrota. Medir frecuencia, repeticiones contiguas, diversidad de aperturas y tiempo de espera. Comparar con el ciclo actual. Rechazar acciones imposibles, repeticiones inmediatas evitables y aperturas idénticas en todas las visitas de una partida avanzada.
- Probar interrupción por panel, reanudación, recarga, audio bloqueado, guardado antiguo, tres respuestas y tres desenlaces autónomos. Verificar que observar el taller no modifica el duelo ni regala recompensas.
- Revisar en Chromium a 390 × 844 y 844 × 390 y en Safari de iPhone cuando esté disponible. Grabar tres minutos de uso libre por medalla. Pedir a jugadores que describan qué quería su robot y qué cambió por su intervención. Si detectan el orden de las escenas antes que una preferencia, ajustar selección y pausas antes de añadir más contenido.

## Orden de integración

Un PR por entrega, con pruebas, compilación, revisión visual cuando corresponda, Sonar y despliegues en verde. La primera entrega puede salir sola. Las escenas dependen del selector y de los sprites aprobados. La última entrega decide si se amplía el repertorio.
