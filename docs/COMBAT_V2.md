# NÚCLEO — Combate v2 (rediseño por turnos) · DRAFT para rebote

> Reemplaza el ATB por ticks (v1) por un combate **por turnos, lento y pensado**, expandible a dinámicas tipo-MTG.
> Estado: **ACORDADO** (rebote 2026-12-17) — forks resueltos abajo; listo para orquestar.
> Padre: `./HANDOFF.md` · Visual: `./VISUAL_HANDOFF.md`. 2026-12-17.

## Fantasía objetivo
Cada turno = **una decisión que importa**. Lees el estado, eliges, anticipas al rival. Nada de reflejos ni medidores en tiempo real. La profundidad crece con el tiempo (combos, estados, eventualmente cartas) sin reescribir el core.

## Qué se CONSERVA de v1 (no se tira)
- Determinismo + **RNG seedeado** → las **acciones de turno son el input-script**; replays/fantasmas siguen funcionando igual.
- **HP por pieza**, **cabeza destruida = derrota**, pieza rota = sus habilidades se inhabilitan.
- **Afinidades** del núcleo (shoot/aim/melee/defense) modulan precisión/daño.
- **Overclock** (ex-medaforce): el súper del núcleo.
- Acople suave con **energía** (crianza): penalización temporal recuperable.

## Estructura de turno (propuesta)
- Combate 1v1 por **rondas**. En cada ronda ambos bots actúan; **el orden lo decide la Velocidad** (stat de piernas; desempate por seed). → "turnos alternos" con iniciativa.
- En tu turno gastas **Cycles** (recurso por turno, tema CPU/IA) activando **habilidades de tus piezas**. 🟡 *Propongo `Cycles = 2` por turno* (permite mini-combos ya en v1); cada habilidad cuesta 1–2 Cycles. Alternativa minimalista: 1 acción/turno.
- Cada habilidad usada entra en **cooldown** (X turnos) antes de reusarse.
- No hay movimiento/posición en el campo (coherente con la decisión previa).

## Piezas = habilidades
Cada pieza expone 1 habilidad activable (data-driven, ver "Hooks"):
- **Cabeza:** habilidad fuerte/especial (aim, alta precisión). Es la pieza-objetivo que define la derrota.
- **Brazos (izq/der):** las habilidades ofensivas principales (shoot / melee).
- **Piernas:** definen **Velocidad/iniciativa** + evasión; 🟡 *propongo una habilidad defensiva/utilidad* (p.ej. "Reposición": subir evasión o recuperar Cycles).
- **Torso (NUEVA 5ª pieza):** 🟡 *propongo* = **núcleo defensivo**: aporta armadura/HP base, una habilidad **"Guardia"** (reduce daño el próximo turno) y es donde vive el **Overclock** (gana carga más rápido). Ata el núcleo-que-crías al cuerpo.

## Resolución
- Impacto: `hitChance = success + affinity[tipo] − evasión` (igual que v1, sin charge en tiempo real).
- Daño: `power * (0.5 + affinity/100) * crit` (seedeado), redondeado a entero (determinismo).
- **Objetivo:** eliges qué pieza enemiga atacas (cabeza = matar; brazos = desarmar; etc.).
- **Overclock:** medidor que sube al dar/recibir daño por turno; al llenarse se gasta en un **efecto de control/utilidad** potente (stun / escudo masivo / robar turno) — ver Decisiones.

## Acople con energía (crianza)
🟡 *Propongo:* `energy < 30` ⇒ **−1 Cycle por turno** y −% daño (re-expresión por turnos de la penalización v1). Alimentar lo revierte. Mantiene el acople suave probado.

## Hooks de expansión (el "tipo-MTG" futuro, sin construirlo aún)
El core se diseña para que crezca sin reescritura:
- **Habilidades = objetos de datos** (`AbilityDef`: costo, cooldown, efecto, tags) → mañana son **cartas**.
- Espacio para **mano/mazo** (robar/jugar), **estados** (heat, stun, marcas, escudos), **reactivos/instantáneos** (responder en el turno rival), y **combos/sinergias** por tags entre piezas.
- 🟡 *v1 incluye estados simples* (p.ej. Guardia/escudo + un estado de "sobrecalentado") como semilla, o 🟡 *v1 sin estados* (solo daño+cooldown) y estados después.

## Determinismo & fantasmas
Motor puro, timestep lógico por turno; AI = política determinista (temperament + bond) consumiendo el RNG seedeado en orden fijo. `simulateBattle(config, {inputScript})` sigue devolviendo un `BattleResult` idéntico por seed+inputs. Fantasmas y la suite de aceptación se re-adaptan al nuevo modelo (mismos 6 criterios).

## Decisiones (acordadas en rebote 2026-12-17)
1. **Economía de turno:** ✅ **`Cycles = 2`/turno** (habilidades cuestan 1–2; mini-combos desde v1).
2. **Rol del torso:** ✅ **núcleo defensivo** — armadura/HP base + habilidad **Guardia** (reduce daño el próximo turno) + **casa del Overclock** (carga más rápido).
3. **Estados en v1:** ✅ **incluir estados simples** — Guardia/escudo + 'sobrecalentado' (semilla del sistema de estados).
4. **Overclock:** ✅ **efecto de control/utilidad** (stun / escudo masivo / robar turno) — sabor táctico/MTG; balancear con cuidado.

## Plan de implementación (tras rebote)
1. **Foundational:** añadir slot `torso` + tinpet al modelo (`shared/taller`) — compartido con visual (V-1).
2. **Motor v2** en `combate/`: reescribir el loop a turnos/rondas + Cycles + habilidades + cooldowns, conservando resolución/afinidades/Overclock. Tests de determinismo.
3. **Migrar** fantasmas + suite de aceptación al nuevo modelo.
4. **Pantalla de combate** (`app/`): UI por turnos (elegir habilidad, objetivo, Overclock), ritmo lento. (Se cruza con V-3 visual.)
