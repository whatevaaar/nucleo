# Build spec: "NÚCLEO" — prototipo jugable (slice vertical)

## Rol
Eres un ingeniero de juegos. Construye UN slice vertical jugable del juego descrito abajo.
No construyas el juego completo: construye el bucle mínimo que prueba la fusión de los 4 sistemas.
Prosa en español, **todo el código e identificadores en inglés**. Usa TypeScript.

## Concepto
Fusión de Medabots (GBA) + Tamagotchi. El jugador recibe un **núcleo de IA** (equivalente
al "medal" de Medabots) que nace con atributos y una personalidad. Tras un hatching, el jugador
**arma un robot** eligiendo 4 piezas (cabeza, brazo izq, brazo der, piernas), lo **cría** (lo
alimenta, entrena, juega con él, lo repara) y lo **pelea** contra IAs y contra "fantasmas"
(snapshots de otros bots controlados por IA). El cuidado acopla suavemente con la pelea:
descuidar baja stats de forma **temporal y recuperable**, nunca permanente.

## Restricciones técnicas (duras)
- **React + Canvas2D.** PWA-first (debe poder envolverse en Capacitor después sin reescribir).
- **Motor de combate PURO y DETERMINISTA**, separado del render: avanza por timestep fijo
  (60 ticks/s) consumiendo una cola de inputs; el render solo lee estado. Sin DOM en la sim.
- **RNG seedeado** (xorshift/mulberry32). Mismo seed + mismos inputs ⇒ resultado idéntico.
  Esto es innegociable: las peleas fantasma y los replays dependen de ello.
- **Persistencia local-first** (IndexedDB) con una capa de datos aislada, lista para
  sincronizar a un backend luego. Sin backend, sin cuentas en v1.
- **Screaming Architecture** por dominio (ver estructura de carpetas).
- Decadencia de energía por tiempo: se calcula al cargar desde `lastSeenAt` (no proceso en
  segundo plano).

## Modelo de datos
```ts
type AttackType = 'shoot' | 'aim' | 'melee';
type Slot = 'head' | 'leftArm' | 'rightArm' | 'legs';

interface Nucleo {              // el "medal"
  id: string; name: string; seed: number;
  temperament: 'aggressive' | 'defensive' | 'balanced' | 'erratic';
  affinities: Record<AttackType | 'defense', number>; // 0–100, suben con entrenamiento
  bond: number;    // 0–100, de "jugar"; modula el comportamiento de IA
  energy: number;  // 0–100, decae con el tiempo; bajo ⇒ penalización suave
  stage: 'egg' | 'hatching' | 'hatched';
  hatchAt: number; // timestamp
}

interface Part {
  id: string; slot: Slot; name: string;
  skin: { headIdx: number; bodyIdx: number; armsIdx: number; legsIdx: number; palette: string };
  maxHp: number; hp: number;
  action?: { type: AttackType; power: number; success: number; charge: number; cooldown: number }; // head + brazos
  mobility?: { evasion: number; chargeMod: number; cooldownMod: number };                           // solo piernas
}

interface Bot { id: string; nucleoId: string; name: string; parts: Record<Slot, Part>; }
```

## Combate (fiel sin posicionamiento)
Tiempo real por medidores; sin movimiento en el campo.
- Cada parte accionable (cabeza + 2 brazos) tiene su propio medidor: `IDLE → CHARGE → COOLDOWN → IDLE`.
- El jugador encola una acción para una parte disponible (no rota, en IDLE) y elige la **parte
  objetivo** del enemigo. La IA enemiga hace lo mismo según `temperament` + `bond`.
- `charge` y `cooldown` se modifican por las piernas (`chargeMod`/`cooldownMod`) y por la
  **penalización de energía** (ver abajo).
- Resolución de impacto: `hitChance = clamp(success + affinity[type] - targetEvasion)`.
  - `shoot`: precisión media, esquivable por evasión.
  - `aim`: alta precisión, casi inesquivable, poder menor.
  - `melee`: alto poder, menor precisión.
  - `damage = power * (0.5 + affinity[type]/100) * crit`, con `crit` del RNG seedeado.
- **HP por pieza.** Pieza en 0 = rota, su acción se inhabilita.
- **Cabeza destruida = derrota** (función cesa). Esa es la condición de victoria.
- **Medaforce** (super del núcleo): un medidor meta que sube al dar/recibir daño; al llenarse
  se puede liberar un ataque fuerte multi-pieza.

### Números base (para balancear, el agente puede ajustar)
| Parte  | maxHp   | type   | power | success | charge(ms) | cooldown(ms) |
|--------|---------|--------|-------|---------|------------|--------------|
| head   | 40–60   | aim    | 18    | 85      | 2200       | 1800         |
| arm    | 25–40   | shoot  | 14    | 70      | 1400       | 1200         |
| arm    | 25–40   | melee  | 26    | 55      | 1800       | 2000         |
| legs   | 30–45   | —      | —     | evasion 10–30 | chargeMod ±15% | cooldownMod ±15% |

## Crianza (acople suave con penalización)
Cuatro acciones, todas presentes en el slice:
- **Alimentar / energizar:** sube `energy`. `energy` decae con el tiempo (~1 pt/h).
  **La penalización:** si `energy < 30`, `charge`/`cooldown` se ralentizan ~30% y `power`
  baja proporcionalmente (`power * (0.7 + 0.3*energy/100)`). Alimentar lo revierte. Temporal.
- **Entrenar:** elige un `AttackType`; sube esa `affinity` con el tiempo (canal principal de
  crecimiento). Consume energía.
- **Jugar / vincular:** sube `bond` (decae lento). `bond` modula el comportamiento de IA del
  núcleo en combate (foco/agresividad/defensa).
- **Reparar / mantenimiento:** restaura `hp` de las piezas tras la batalla. Sin reparar, entras
  dañado a la siguiente pelea.

## Peleas fantasma (async)
- Un "fantasma" = snapshot serializable de un `Bot` + stats efectivos derivados del núcleo +
  `temperament` + `seed`. En v1 se siembran 3–5 fantasmas de ejemplo localmente.
- La batalla corre determinista desde un `seed` ⇒ es replayable y verificable.
- Sin conexión en vivo; la capa de datos debe permitir que un backend sirva snapshots después.

## Flujo del slice (pantallas)
1. **Incubadora:** ver el núcleo, atributos, personalidad, cuenta regresiva de hatching
   (timer corto o botón "skip" en prototipo).
2. **Taller:** elegir head/leftArm/rightArm/legs del inventario; ver skin procedural + stats;
   ensamblar el bot.
3. **Crianza:** alimentar / entrenar / jugar / reparar; ver energy, bond, affinities.
4. **Combate:** elegir rival (IA o fantasma); batalla por medidores en tiempo real; apuntar a
   piezas; medaforce.
5. **Resultado:** recompensa (drop de pieza nueva), daño a reparar.

## Arte
Compositor pixel-art por índices de pieza + paleta temática (estilo el generador de referencia:
head/body/arms/legs + palette como "Deep Sea"). En v1 basta con placeholders compuestos en
Canvas; la variedad visual sale de combinar índices y paletas.

## Estructura de carpetas
```
src/
  nucleo/       # nacimiento, hatching, atributos, afinidades
  taller/       # inventario de piezas, build-a-bot, skin procedural
  crianza/      # acciones de cuidado, decaimiento de energía, penalización suave
  combate/      # motor determinista, resolución, medaforce, IA, fantasmas
  render/       # renderers Canvas2D, compositor de piezas pixel
  persistence/  # IndexedDB save/load, serialización de snapshots
  app/          # pantallas, routing, shell de UI
  shared/       # RNG seedeado, tipos, loop de timestep fijo
```

## Criterios de aceptación (Definition of Done)
- [ ] Determinismo probado: mismo seed + mismos inputs ⇒ batalla idéntica (test automatizado).
- [ ] Cabeza destruida termina la batalla; pieza rota no puede accionar.
- [ ] `energy < 30` ralentiza visiblemente la carga y baja el poder; alimentar lo restaura.
- [ ] Entrenar sube una afinidad y eso sube el daño de ese tipo de ataque.
- [ ] Bucle completo jugable: hatch → armar → pelear → ganar pieza → reparar → pelear de nuevo.
- [ ] Un fantasma guardado se re-pelea idéntico desde su seed.

## Fuera de alcance (v1)
PvP en vivo · backend/cuentas · monetización · movimiento/posicionamiento en campo ·
batallas por equipos · más de ~12 piezas · audio pulido.
