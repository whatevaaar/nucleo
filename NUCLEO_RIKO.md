# Núcleo · El regreso de Riko

## Objetivo de la entrega

El jugador debe poder contar qué le ocurrió a su robot al volver de la azotea. El ejemplo de prueba es ganar a Chatarra Novata sacrificando el brazo izquierdo, elegir Interceptor, ver el daño en el banco, repararlo y disputar la revancha con otra estrategia. La identidad permanece al cambiar las piezas.

## Referencia visual

![Taller con Riko](docs/arte/taller.webp)

![Combate en la azotea](docs/arte/arena.webp)

El banco de trabajo al atardecer y la azotea del barrio son dos lugares del mismo mundo. Mantener la continuidad de la ciudad, el contraste ámbar y violeta, la bufanda marfil, ojos luminosos y antena de resorte. El arte de fondo queda separado del robot articulado, controles, cartas, energía y daño. Los valores de las imágenes conceptuales son ilustrativos. El motor conserva la derrota por cabeza y la integridad por pieza.

## Orden y criterios de aceptación

1. **Continuidad.** Migrar IndexedDB v3 sin regenerar el núcleo. Guardar comandos resueltos, mano, rival, RNG y ventana de reacción en la misma partida. Al recargar volver a la decisión. Impedir otro encuentro hasta terminar o abandonar explícitamente. Cada victoria admite una elección de premio.
2. **Hogar.** Tras nombrar, entrar al banco. Acceder desde herramientas, robot, foto y terminal. Sustituir la crianza desconectada por un juego de imitación con progreso por primer logro. Mostrar el daño real, reparación gratuita y recuerdos por encuentro con pieza decisiva y rival. Conservar el informe tras reparar.
3. **Cuerpo.** Usar un único personaje en banco, equipamiento y duelo. Cambiar Hoja por Martillo debe alterar el contorno y el mazo. Representar brazo perdido, expresiones y variación por núcleo. Respetar movimiento reducido.
4. **Arena.** Enfrentar sprites sobre azotea. Mostrar energía, calor, origen de cartas, amenaza por fuente y cancelación antes de pasar. Mantener vista previa, reacciones y conservación. Evitar carrusel obligatorio, etiquetas técnicas y navegación a resultados vacíos.
5. **Balance experimental.** Marcar reduce la cobertura del torso de 50% a 25%. Con Óptica y Martillo, 28 distribuye 21 a cabeza y 7 a torso antes de armadura. Probar calor de Ráfaga +8, Perforante +18, Aplastar +25, Misil +30 y Sobrecarga +35 con enfriamiento de 10. Comparar rondas, roturas y uso del calor antes de ajustar otra vez.
6. **Verificación.** Ejecutar suite y build, probar en navegador de escritorio y móvil. Recargar en reacción, ganar, elegir pieza, recargar, reparar, consultar recuerdos, cambiar brazo y volver a la arena. No inferir apego a partir de tests automáticos.

## Próxima iteración después del playtest

- Extender el ensayo de 100 semillas por rival a todos los armados. Revisar victorias tempranas y partidas en las que nunca se decide entre enfriar y atacar. Mantener el desafío táctico sin inflar HP.
- Puño ya puede pagar Guardia hasta dos veces y Fantasma prepara Marcar. Probar otras respuestas al estado visible. Evaluar una reacción enemiga por ronda.
- Ampliar las reacciones espontáneas con rasgos, fotos de cada armado y animaciones específicas de reparación. Probar si jugadores reconocen al individuo intercambiando sus piezas.
- Antes de ampliar ligas, preguntar a cinco jugadores qué sacrificarían en la próxima pelea, qué combinación probarían y si aceptarían sustituir a su robot por uno idéntico. Registrar respuestas literales.


## Informe reproducible de esta rama

Corre `npm test` y `npm run build`. Con Chromium de Playwright instalado, arranca `npm run preview -- --host 127.0.0.1` y desde otra terminal ejecuta `node scripts/playtest.mjs`. Acepta URL y CHROMIUM_PATH por entorno. El guion comprueba recarga durante reacción, dos partidas, premio, reparación y cambio de brazo. Las capturas quedan en scripts/shots.

Para reproducir el balance usa `node_modules/.bin/esbuild scripts/barrio-balance.ts --bundle --platform=node | node`. Se probaron las semillas 1 a 100 con el equipo inicial cambiando solo el brazo derecho. Todas las políticas usan ataques por daño base y pasan hasta la ronda siguiente cuando se agota la energía. Desarme prioriza la fuente anunciada, defensa reserva energía para reaccionar y marca intenta Marcar antes de atacar. Son políticas simples, no representan jugadores expertos. Cada celda muestra victorias de 100 y mediana de rondas.

| Rival | Arma | Cabeza | Desarme | Defensa | Marca |
|---|---|---|---|---|---|
| chatarra-novata | hoja | 58/100 · 5 | 50/100 · 13 | 67/100 · 7 | 71/100 · 5 |
| chatarra-novata | martillo-hidraulico | 89/100 · 5 | 72/100 · 10 | 88/100 · 6 | 91/100 · 4 |
| puno-de-hierro | hoja | 9/100 · 5 | 61/100 · 11 | 83/100 · 7 | 24/100 · 5 |
| puno-de-hierro | martillo-hidraulico | 24/100 · 5 | 93/100 · 11 | 93/100 · 7 | 68/100 · 5 |
| fantasma-gris | hoja | 13/100 · 4 | 1/100 · 5 | 44/100 · 5 | 23/100 · 4 |
| fantasma-gris | martillo-hidraulico | 40/100 · 4 | 8/100 · 5 | 60/100 · 5 | 68/100 · 4 |

La primera IA de esta rama perdía 100/100 ante martillo a cabeza con Puño. La versión ajustada pierde 24/100. Defensa sigue dominando ese duelo y desarmar a Fantasma rara vez funciona. Entre 0 y 100 partidas por grupo alcanzan 50 de calor según el armado. No asumir balance cerrado. Antes de subir más el calor, separar la eficacia de la Hoja del coste de conservar energía.

### Diferencias con el arte objetivo

Los fondos son placas originales sin UI. Los componentes actuales son SVG articulados. Falta trasladar el detalle de sombreado del concepto a cada articulación, la pose sentada, los efectos individuales de cada arma y las ilustraciones finales del mazo. Los recuerdos actuales son texto del combate y del juego de imitación, pendientes las fotos dinámicas.
