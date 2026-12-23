# Auditoría Muse · 2026-12-23

## Cambios P0–P6
- P0: no escalar a cero ni ocultar las cartas reales durante el robo; las fuentes de las amenazas deben mostrar sus barras incluso en práctica.
- P1: Oso, Abeja y Gato aportan tres cartas innatas cada uno, no intercambiables. Una abre la mano en cada duelo. No ocupan los 10–12 espacios de programas. La selección y Mazos muestran sus efectos.
- P2: propósito inicial, taller bloqueado hasta conocer el combate, tutorial opcional de máximo tres rondas con escenarios controlados. El desbloqueo persiste en partidas guardadas (migración de esquema 6).
- P3: cobertura de cabeza y daño al torso en vista previa, coste/calor de Overclock y explicación del +4 de marcar.
- P4: una primera experiencia compartida significativa eleva el vínculo y habilita una señal por duelo que puede pedir una carta innata; no hay recompensa por repetir caricias.
- P5: guardar recompensa en colección o equiparla inmediatamente cuando exista espacio y sea legal. Una recién equipada se incluye en la siguiente mano inicial.
- P6: tests de regresión de onboarding, identidad de las medallas, vista previa y mano animada en móvil y desktop.

## Simulación determinista
12 semillas por combinación de medalla, mazo inicial y rival, 324 duelos independientes. Política heurística que prioriza cancelar amenazas, daño, escudo y robo; no optimiza Overclock ni toda la estrategia. 217 victorias, ningún empate.

| Medalla | Overclock | Fortaleza | Chatarrero |
| --- | ---: | ---: | ---: |
| Oso | 22/36 | 22/36 | 25/36 |
| Abeja | 26/36 | 22/36 | 30/36 |
| Gato | 24/36 | 21/36 | 25/36 |

Contra Yunque: 22/108 victorias. No aplicar todavía un nerf global al desarme ni subir dificultad: es necesario distinguir el sesgo de la política automatizada de un problema real de balance. Ejecutar `npx esbuild scripts/muse-balance.ts --bundle --platform=node --outfile=/tmp/muse-balance.cjs && node /tmp/muse-balance.cjs` (desde la raíz). 

## Pendientes de validación humana
- Una run completa con cada medalla y arquetipo; observar uso real de reacciones, coste de cartas y revancha adaptativa.
- Arte propio para las nueve cartas: esta fase reutiliza ilustraciones del atlas y distingue las innatas visualmente. El chasis se conserva independiente de la medalla.
- Verificar que la señal favorece el vínculo sin convertir el cuidado en una obligación.
