# NÚCLEO · Identidad y combate

Cada etapa se integra con pruebas de regresión y análisis de Sonar en su propio PR a master.

1. **Lectura.** Tocar selecciona, mantener 300 ms inspecciona, deslizar recorre, arrastrar permite apuntar y confirmar por separado. Mostrar la previsión del motor y destacar amenazas. Verificar cancelación, ratón, móvil y horizontal.
2. **Siluetas.** Construir felino, tanque, mantis y escarabajo en la cuadrícula del juego. Permitir híbridos en el taller, reconocerlos en casa y en batalla y ocultar las piezas rotas. Comparar las cuatro siluetas sin depender del color.
3. **Armados.** Asociar acciones y pasivas a los componentes y conservar equipo junto con programas. Validar partidas antiguas, rotura, cambio de mazo y balance por semillas antes de alterar el tamaño del mazo.
4. **Movimiento.** Animar anticipación, articulaciones, contacto y recuperación por arma. Dar trayectorias distintas a robo, descarte, exilio y reciclaje. Probar velocidad doble y movimiento reducido.
5. **Audio.** Sintetizar golpes, cartas, alertas y voz de medalla en Web Audio. Control de volumen persistente y prueba de reanudación en móvil.
6. **Progresión.** Ofrecer planos de rivales y objetivos concretos para conseguir piezas. Medir tiempo hasta el primer cambio y dificultad de los tres encuentros.
7. **Personalidad.** Recordar piezas favoritas, sacrificios y revanchas. Mostrar reacciones en el taller y en la arena sin penalizar la estrategia. Probar recuerdos tras recargar.

## Planos del barrio

En Armar, abre Planos del barrio. Gana el encuentro y elige u omite la carta para recibir también el plano. Los planos desbloquean la pieza de inmediato. El lanzador solo se obtiene al ganar la copa. El resto conserva la posibilidad de aparecer como pieza extra.

| Pieza | Objetivo |
| --- | --- |
| Reactor | Vencer a Remache en El tianguis |
| Interceptor | Ganar tras romper un martillo de Yunque o Puño de Hierro |
| Lanzador de Lía | Ganar la final |
| Arácnidas | Vencer a Fantasma Gris sin perder las piernas |
| Lanzallamas | Vencer a Chatarra Novata con 70 a 99 de calor y sin fusión |

El taller anota cuántos duelos se iniciaron antes del primer cambio de equipo registrado. Un cambio antes del primer duelo vale cero. Las partidas anteriores empiezan a registrarlo desde su siguiente cambio.

Con el equipo inicial, las semillas 1 a 50 y los tres mazos, el bot de scripts/mazos.ts ganó 150 de 150 contra Remache, 142 contra Yunque y 102 contra la final blindada. Antes del ajuste ganaba 150 contra Yunque. El segundo rival carga un punto extra de energía en rondas pares solo si ambos martillos funcionan.

## Lo que recuerda tu compañero

El robot cuenta en cuántos duelos terminados usó cada modelo, incluso como reacción. El primero en alcanzar dos se vuelve favorito. Otro puede sustituirlo si lo supera. Cambia una pieza en Armar para ver su reacción antes de confirmar.

Recuerdos conserva la victoria más ajustada con diez puntos de cabeza o menos, el último brazo entregado con Despiece voluntario, las revanchas y el historial por rival. En Arena la medalla reconoce al rival y las fusiones anteriores. Antes de aprender tu nombre usa gestos. Ninguna preferencia modifica energía, daño, vínculo ni probabilidades.

## Contrajuego de la Liga

Remache conserva el primer encuentro de aprendizaje. Las tácticas se determinan al inicio de ronda después de enfriar y antes de comprometer la intención. El rival usa su propio mazo y anuncia los ataques. La pantalla de la Liga explica cómo evitar la siguiente activación.

- Yunque roba una carta adicional y gana una energía en rondas pares si conserva sus dos martillos operativos. Prioriza encadenar ataques sobre protegerse o sujetar. Desactivar un brazo antes de la carga corta el beneficio.
- Tras un primer duelo sin desarme, Remache protege la cabeza con 6 de escudo en rondas impares si el torso funciona y el brazo izquierdo está intacto y activo. Dañar ese brazo con la coraza activa quita hasta 6 de escudo y marca la cabeza. Pulso básico basta. En ronda par la guardia sigue requiriendo un ataque de pieza.
- Tras un desarme, Remache usa las piernas para detectar 30 o más de calor después del enfriamiento. Gana una energía y una carta. Enfriar antes de pasar, cambiar de mazo o romper las piernas evita la carga.

### Simulación

Con N=50 FRAMES=1 npx vite-node scripts/mazos.ts, las primeras tres filas usan el equipo inicial. Las columnas indican victorias, rondas y apagados contra Remache, Yunque, final blindada y final térmica. Con COUNTER=1 en vez de FRAMES=1 el bot prioriza el brazo izquierdo intacto en la final blindada.

| Victorias en 50 semillas | Remache | Yunque | Blindada | Blindada por el brazo | Térmica |
| --- | --- | --- | --- | --- | --- |
| Overclock | 50 | 38 | 28 | 31 | 31 |
| Fortaleza | 50 | 45 | 31 | 34 | 46 |
| Chatarrero | 50 | 42 | 23 | 34 | 42 |

El bot prioriza daño inmediato. No estima la dificultad para jugadores humanos ni optimiza los combos de cada mazo.
