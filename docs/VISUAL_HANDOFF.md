# NÚCLEO — Visual Sub-PM Handoff

> Sub-PM de la **faceta visual** de NÚCLEO. Lo mantiene el PM-programa (Claude). No escribe código; orquesta agentes Opus.
> Padre: `./HANDOFF.md` · Spec base: `./BUILD_SPEC.md`. Última actualización: 2026-12-17.

## North star visual
Look-feel **mecha pixel-art estilo GBA** (referencia conceptual: Medabots GBA): robots **compuestos por partes**, chunky, coloridos, con **silueta clara y distinta** por combinación. Objetivo central: que **cada robot se sienta diferente** (hoy no — ~10px/pieza, todo igual). Y que **veas tu bot grande** en taller y a los enemigos en combate, y que la **eclosión sea visual**.

## Decisiones visuales (bloqueadas 2026-12-17)
1. **Arte ORIGINAL desde cero.** CERO assets de Medabots — ni shippeados ni como placeholder local. (Repo público + plan MP + coherencia "no robado".) Los placeholders serán **originales nuestros**.
2. **Modelo de piezas = tinpet base + 5 piezas** (cabeza, **torso**, brazo izq, brazo der, piernas). El torso pasa a 5ª pieza seleccionable (porta core/defensa; **hogar visual del núcleo**). Cambio de modelo **compartido con combate v2**.
3. **Producción = IA-generada + curada.** Ver pushback: el arte IA coherente/layerable es el eslabón débil → **enfoque DESACOPLADO** (pipeline con placeholder original primero; arte IA como upside curado después).
4. **Animación = poses por estado** (idle / atacar / dañado / roto). Frames estáticos simples, sin ciclos fluidos (encaja con combate por turnos, bajo costo).

## Pipeline objetivo
Cambiar `render/` de compositor procedural (`fillRect`) a **composición por sprite-atlas en capas**, en este orden de dibujo:
`tinpet (chasis) → piernas → torso → brazos → cabeza`
- Cada pieza = sprite con fondo transparente + punto de anclaje para alinear capas.
- Por-estado: idle / atacar / dañado / roto (roto = atenuado/diferenciado).
- Atlas keyed por `{slot, archetypeId, state}`; paleta por bot o por pieza (a definir).
- Resolución objetivo (propuesta, a confirmar): piezas ~32–48px, bots ~96–128px de alto.

## Escenas a renovar
- **Incubadora:** huevo/núcleo visual + eclosión por poses (huevo → grietas → núcleo → robot). Botón debug de reiniciar eclosión ya viene (OP-2).
- **Taller:** bot grande y legible, selección por los 5 slots, preview en vivo al cambiar piezas.
- **Combate:** bots prominentes (tú + enemigo) sobre sus tinpets, no solo HUD.

## Plan de tareas (visual)
| ID | Tarea | Depende de | Notas |
|----|-------|-----------|-------|
| V-1 | **Foundational:** añadir slot `torso` (5ª pieza) + tinpet al modelo de datos | tras `dev-opus-12` (rename) | ripplea `shared/taller/combate/render/app/ghosts/acceptance`; coordinar rol de combate con `COMBAT_V2.md` |
| V-2 | Render: pipeline sprite-atlas por capas + poses por estado | V-1 | reemplaza `fillRect` procedural |
| V-3 | Escenas: bot grande en taller + enemigos en combate + eclosión visual | V-2, combate v2 (pantalla) | la pantalla de combate depende del rediseño de combate |
| V-4 | Producción de sprites originales (IA + curado) + spike de viabilidad | V-2 (atlas listo) | decoupled; placeholders originales hasta entonces |

## Riesgos / abiertos
- **Arte IA coherente/layerable** = riesgo principal (ver pushback). Mitigación: desacople + spike.
- **Rol del torso en combate** se define en `COMBAT_V2.md` (¿stat de defensa? ¿core HP? ¿habilidad?).
- Resolución exacta y sistema de paletas: a confirmar en V-2.
- V-1 es un cambio de modelo grande; NO dispatchar mientras `dev-opus-12` toque código (evitar conflicto).

## Cómo retomar
Lee este doc + `HANDOFF.md` (estado global) + `COMBAT_V2.md` (para el rol del torso). El pipeline y el modelo de 5 piezas son lo primero; el arte original va desacoplado detrás.
