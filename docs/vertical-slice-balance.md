# Vertical slice • ronda de pulido

## Simulación reproducible

`FRAMES=1 COUNTER=1 RATIO=8 N=15 npx vite-node scripts/mazos.ts`

Se simulan cuatro encuentros de liga (incluyendo las dos adaptaciones de Remache),
tres familias de ocho programas y quince semillas por combinación. La tabla usa solo
los cuatro chasis completos del catálogo (720 duelos por versión). El comando además
incluye Base, Visor y Reactor. La política automática elige acciones por una heurística
de daño, escudo, recursos y calor; no representa la habilidad ni el disfrute humano.

| Familia | Victorias antes (/240) | Victorias después (/240) | Duelos con fusión antes | Después |
| --- | ---: | ---: | ---: | ---: |
| Overclock | 171 | 177 | 71 | 43 |
| Fortaleza | 202 | 202 | 2 | 2 |
| Chatarrero | 217 | 217 | 2 | 2 |

El Pistón recompensa mantener calor alto (+3 daño base cada 20 calor, base 8).
Disipador permite enfriar y ciclar una carta una sola vez (exilio). Ignición pasa a 24
de daño base, conserva la penetración desde 90. No cambia el umbral ni el daño de fusión.
La mejora es modesta (6 victorias de 240 en esta muestra) y el arquetipo sigue siendo
más exigente. Contra las dos variantes finales, Overclock pasó de 62 a 67 victorias
de 120. No se tocaron las otras familias en esta ronda; hace falta observar jugadores
reales antes de reducir el riesgo o cambiar la potencia de Chatarrero.

## Criterios de aceptación

- Los costes, zonas, efectos y tarjetas visuales coinciden con lo que resuelve el motor.
- Arena: victoria, derrota, recarga durante reacción y premio idempotente.
- Los cuatro chasis tienen firmas mecánicas visibles y pueden entrar en un combate.
- Mazo de 20 cartas, 12 de equipo y 8 programas, guardado, recargado y usado.
- Liga completa, ambas adaptaciones verificadas por tests y revancha tras retirada.
- Conversación del compañero tras conocerte y tras una derrota real; responde sin
  penalizar el vínculo ni impedir que el jugador siga jugando.

Estas comprobaciones son regresiones y revisiones del vertical slice, no una validación
de diversión, retención o balance competitivo.
