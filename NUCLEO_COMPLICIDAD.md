# Núcleo · Complicidad

## La prueba de esta versión

En una revancha, ¿puedo explicar qué cambié en mi robot, qué aprendimos juntos y por qué decidí esperar para usarlo? Conservamos la liga actual, los mismos modelos y las mismas cartas. Quedan fuera nuevas áreas, monedas, campaña, PvP y expansión del catálogo.

## Tres decisiones

1. **Montar.** Se desbloquean diseños, de modo que ambos brazos pueden usar el mismo modelo. El taller compara el mazo guardado con el propuesto, incluyendo copias que salen y entran. Permite experimentar sin confirmar. El núcleo conserva su especialidad al cambiar de cuerpo.
2. **Leer.** Un rival puede cubrir su cabeza con una pieza concreta. La defensa se anuncia antes de gastar energía. Atacar el soporte primero abre una oportunidad. Destruirlo cambia el resto del duelo. La previsualización y el resultado deben usar exactamente el mismo cálculo. Comprobar también calor provocado, rotura, desactivación y recarga.
3. **Criar.** El entrenamiento orienta la especialidad de un núcleo. Al aprender ritmos juntos, puede ofrecer una carta del armado una vez por duelo. El jugador decide cuándo pedirla y sigue pagando su coste normal. Las cartas proceden de zonas reales y respetan roturas. El recuerdo de la pelea identifica la intervención. La elección sobrevive a un cambio de piezas, recarga y reparación.

## Validación

- Comparar las mismas 100 semillas por rival, armado y táctica antes y después. Medir victorias y victorias en cuatro rondas o menos. Separar las decisiones del simulador de las observaciones de juego. Sin bonificar vida ni modificar tiradas según el jugador.
- Cubrir casos límite con pruebas del motor, reducer y navegador. Comprobar la migración de partidas anteriores sin reiniciar el vínculo. Ensayar desde la cápsula hasta la revancha en escritorio y móvil.
- Rechazar una defensa que solo prolongue los duelos, una intervención que clone cartas o una ventaja que obligue a repetir entrenamiento indefinidamente.

## Reglas implementadas

**Taller.** Cada modelo aporta tres cartas. La franja sobre Equipar muestra el saldo de copias frente al armado anterior. El subrayado turquesa identifica las cartas de la especialidad, incluso antes de desbloquear la señal.

**Defensa.** En rondas pares, el brazo derecho de Chatarra, el izquierdo de Puño o las piernas de Fantasma pueden reducir en 16 el primer impacto a la cabeza de coste base 2, antes del reparto con el torso. Un ataque de una pieza que quite integridad al soporte abre la guardia y marca la cabeza. Pulso básico no activa la marca. La defensa desaparece si el soporte queda roto o desactivado, si el rival queda inmovilizado o si se apaga. Ahora el calor provocado por Incinerar también puede apagar al rival antes de sus ataques pendientes.

**Vínculo.** Sin entrenamiento, la mayor afinidad entre Tiro, Puntería y Cuerpo a cuerpo decide la especialidad. Entrenar cuesta 10 de energía y el último entrenamiento decide la próxima especialidad. Los valores de afinidad no multiplican el daño. Al acertar por primera vez cada ritmo se suman ocho puntos de vínculo. La señal se renueva por combate y mueve una sola carta a la mano sin alterar el orden de las demás.

| Vínculo | Qué se puede pedir |
|---|---|
| 18 | Una carta compatible de la pila de robo |
| 26 | También una del descarte |
| 34 | También una reacción, aunque sea de otra especialidad |

## Resultados de la iteración

El ensayo automático compara la base local 7e7f800 con la nueva versión. Cada celda corresponde a 100 semillas, de 1 a 100, sin usar la señal. El armado lleva Visor de guerra, Fortaleza, dos martillos y Orugas. La táctica directa marca si puede pagar también el ataque y prioriza el mayor daño base. La variante de apertura golpea el soporte anunciado antes de volver a la cabeza, priorizando un ataque de coste 1.

| Rival | Victorias directas antes | Victorias directas ahora | Victorias abriendo ahora | Victorias directas en ≤4 rondas antes → ahora |
|---|---:|---:|---:|---:|
| Chatarra Novata | 100 | 100 | 100 | 100 → 11 |
| Puño de Hierro | 89 | 34 | 82 | 12 → 1 |
| Fantasma Gris | 98 | 38 | 10 | 95 → 0 |

**Lectura.** Abrir funciona especialmente contra Puño. Contra Fantasma, reservar energía para reacciones logra 79 victorias con ese mismo armado. En ese duelo gastar el golpe fuerte en las piernas puede costar la partida. El doble martillo aún domina a Chatarra. Con el armado inicial y ataques directos, las victorias contra Chatarra bajaron de 71 a 55. Reservar energía para reaccionar dio 77 victorias con ese armado en la versión nueva. Conviene observar a jugadores nuevos antes de endurecer la liga. Son estrategias fijas y no estimaciones de dificultad humana.

## Reproducir

Desde la raíz del proyecto con dependencias instaladas y Chromium disponible para Playwright. Si hace falta, definir CHROMIUM_PATH con la ruta del ejecutable. Los guiones de navegador usan contextos desechables. La emulación móvil prueba distribución y acciones, sin medir ergonomía en un teléfono físico.

```sh
npm test
npm run build
node scripts/standalone.mjs
node scripts/complicidad-ui.mjs
URL="file://$PWD/Nucleo-Complicidad.html" node scripts/playtest.mjs
MOBILE=1 URL="file://$PWD/Nucleo-Complicidad.html" node scripts/playtest.mjs
node_modules/.bin/esbuild scripts/complicidad.ts --bundle --platform=node | node
```

El simulador imprime cuatro columnas de estrategia en este orden. Ataque directo, desarme durante tres rondas, reserva para reacciones y apertura por el soporte. Cada terna registra victorias, victorias rápidas y suma de rondas.
