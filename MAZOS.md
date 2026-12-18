# Mazos de la liga

1. Conservar los 15 aportes de hardware y los respaldos del núcleo. Añadir cinco programas por mazo, con dos copias como máximo. Conservar la colección entre partidas y dejar intacto cualquier duelo en curso.
2. Resolver robo, cementerio, exilio y roturas por instancia. Aplicar los nuevos umbrales y validar la fusión tras el impacto.
3. Ofrecer tres mazos iniciales y 30 programas. Entregar una elección entre tres después de ganar, con pieza adicional ocasional.
4. Integrar edición, guardado, selección y consulta de zonas en el taller y la arena.
5. Comparar las mismas semillas contra los tres rivales, ajustar cartas y repetir. Probar persistencia, regresiones y compilación.

## Reglas de la primera versión

En Taller o Liga, abre Mazos. Un nombre distinto crea otra lista. Una lista guarda programas y usa las piezas equipadas en el próximo duelo. Los programas persisten aunque se rompa el equipo. Las piezas rotas mandan sus cartas al exilio. Los respaldos gratuitos de acceso permanente están fuera de las pilas y siguen pagando energía. El cementerio se recicla solo si hace falta robar. Una carta que roba entra al cementerio después de resolver.

La colección empieza con 15 programas. La liga actual ofrece tres opciones distintas, con 5% de rareza por opción y 8% de pieza adicional si quedan modelos disponibles. Omitir la carta conserva la pieza. Por ahora los tres rivales son encuentros normales.

El daño usa calor previo al impacto. Desde 40, 70 y 90 aumenta 10%, 25% y 40%. A 90–99 se pierden 5 puntos de cabeza al cierre. A 100 se pierden 12 de inmediato, sin defensa, y se cancelan las acciones y reacciones restantes. La fusión se resuelve después de comprobar la victoria. Al cierre vuelve a 40, antes del enfriamiento habitual de 10.

## Balance reproducible

Ejecutar después de npm ci.

```sh
N=100 node_modules/.bin/vite-node scripts/mazos.ts
N=100 RUSH=1 node_modules/.bin/vite-node scripts/mazos.ts
N=100 ALL=1 node_modules/.bin/vite-node scripts/mazos.ts
```

Cada celda del script indica victorias, suma de rondas y duelos con al menos un apagado propio. Las columnas siguen el orden de la liga. ALL añade 15 sustituciones individuales. El bot compara acciones legales inmediatas con el robot inicial, sin entrenar ni conservar cartas entre turnos. RUSH prioriza daño y calor e ignora el coste de quedar expuesto. Los dos usan las semillas 1 a 100 por rival.

| Lista final | Chatarra | Puño | Fantasma | Victorias prudentes | Victorias agresivas |
| --- | ---: | ---: | ---: | ---: | ---: |
| Solo equipo | 73 | 100 | 78 | 251/300 | 68/300 |
| Overclock | 100 | 99 | 84 | 283/300 | 128/300 |
| Fortaleza | 100 | 99 | 91 | 290/300 | 92/300 |
| Chatarrero | 100 | 100 | 86 | 286/300 | 147/300 |

Las tres primeras columnas son victorias prudentes sobre 100. Se jugaron 2,850 duelos exploratorios, 6,900 intermedios y 2,400 finales. Se redujo la ventaja de Despiece (de dos a una energía), Búnker (de 18 a 14) y Asedio (de 28 a 24 con escudo). Con la misma política prudente, al pasar Arranque de 20 a 35 de calor, Inyección de 11/20 a 12/30 y el escudo base de Refrigeración de 6 a 9, Overclock pasó de 67 a 84 victorias ante Fantasma. Los duelos con fusión de Overclock pasaron de 0 a 6 con juego prudente y de 1 a 94 con juego agresivo sobre 300.

Esto mide los tres mazos iniciales, sin garantizar equilibrio para mezclas, dobles copias o todos los equipos. Los dos primeros rivales ofrecen poca resistencia a la estrategia prudente. El bot agresivo infravalora los escudos. El siguiente ensayo debería incluir oponentes que castiguen acumular calor, sin subir globalmente el daño.
