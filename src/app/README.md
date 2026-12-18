# Aplicación

`App.tsx` monta Incubadora, Crianza, Taller, Liga o Arena según el estado de `GameStore`. La recompensa forma parte del duelo terminado. El esquema v5 carga v3 y v4 sin interrumpir duelos.

## Liga del Barrio

Desde Arena se puede entrar a la liga o pelear libremente. El reducer elige al rival del torneo. Tras ganar en el tianguis, Remache adapta su armado para la final según haya perdido un brazo o conservado los dos. Yunque es el segundo rival. Las derrotas y retiradas conservan la etapa y descartan la insignia de invicto de esa temporada. Los empates permiten repetir. Los duelos libres no alteran el torneo.

La copa se registra al resolver la final. Cobrar u omitir la carta permite comenzar otra temporada. El álbum conserva el palmarés. La liga compara las cinco piezas al empezar cada encuentro y muestra el número de cambios al final. El contador local no distingue el motivo del cambio ni envía datos.

## Arena

- `screens/ArenaScreen.tsx` coordina selección, arrastre, confirmación y navegación.
- `screens/arena/ArenaBoard.tsx` muestra piezas, intenciones, línea de apuntado y registro.
- `screens/arena/ArenaCards.tsx` presenta la mano, las reacciones y la selección de cartas para la siguiente ronda.
- `screens/arena/preview.ts` calcula previsiones mediante el mismo `applyInput` que usa `gameReducer` al confirmar. Las reglas viven en `src/duelo`.

## Cobertura del combate

La fase 3 retiró el motor por ciclos, sus fantasmas y el HUD de Canvas. Las reglas exclusivas del prototipo, como la penalización de velocidad por hambre, ya no intervienen en Arena.

| Comportamiento vigente | Prueba |
| --- | --- |
| Repetición, recarga y resultado de los tres rivales | `src/acceptance/arena.test.ts` |
| Coste, daño, cancelación, fin de ronda y razón de bloqueo | `scripts/cartuchos-ui.mjs` |
| Reacción seleccionable en ambas orientaciones | `scripts/reacciones-ui.mjs` |
| Entrenamiento, señal, armado y recuerdo | `src/app/barrio.test.ts` |
| Roturas, descarte, costes y objetivos | `src/duelo/*.test.ts` |
| Victoria, derrota, reparación, premio y revancha | `scripts/playtest.mjs` |
