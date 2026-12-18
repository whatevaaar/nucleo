# NÚCLEO — Plan de rediseño e implementación

> **Instrucción al agente de código.** Trabaja en el repositorio existente de Núcleo. Lee este documento completo, inspecciona el proyecto y ejecuta las fases en orden. Entrega cambios jugables, pruebas y evidencia visual. Empieza por la primera tarea pendiente y continúa hasta completar el alcance solicitado. Si recibes solo este archivo, el alcance incluye todas las fases. Conserva el progreso entre sesiones.

Referencia del prototipo: [Núcleo](https://nucleo-rfh7.vercel.app/). Este documento es autosuficiente. El repositorio es la fuente de verdad sobre la implementación actual. Las observaciones provienen de una sesión en el prototipo, no de una auditoría del código.

## 1. Qué experiencia estamos construyendo

Eres mecánico, entrenador y compañero de una pequeña criatura artificial. **El cuerpo determina cómo peleas. El núcleo conserva quién es tu robot.** Después de cambiarle hasta la última pieza, quiero reconocerlo por cómo me mira, cómo se mueve y lo que ha vivido conmigo.

Tres motivos para volver, cada uno con una prueba observable:

| Escala | Deseo del jugador | Señal de que funciona |
|---|---|---|
| Turno | «Si le rompo el cañón ahora, salvo mi brazo» | Puede explicar qué esperaba que ocurriera y por qué |
| Sesión | «¿Y si combino el reactor con esas piernas?» | Cambia el armado por iniciativa propia y busca una revancha |
| Semanas | «Ese fue el brazo con el que Momo ganó su primera pelea» | Reconoce una manía o recuerda un evento propio y quiere conservar al individuo |

**Loop principal.** Conocer al núcleo → descubrir preferencias → entrenar → montar piezas y previsualizar el mazo → leer al rival → combatir → volver con consecuencias y recuerdos → reparar, convivir y experimentar → reencontrar al rival.

**Decisiones de diseño que deben sobrevivir al balance**

- El robot está presente al cuidarlo. La crianza cambia conductas visibles y ofrece opciones tácticas.
- Cada pieza cambia la forma de jugar y la silueta. Romperla altera lo que se puede hacer en esa misma pelea.
- El rival anuncia amenazas que permiten preparar una respuesta. Una derrota debe enseñar algo concreto.
- El vínculo no se maximiza repitiendo un botón. Ausentarse no provoca abandono, muerte, deterioro ni pérdida de progreso.
- Los números de este documento son hipótesis iniciales configurables. Registra ajustes, evidencia y motivo. No presentes el balance como validado sin playtesting.

## 2. Diagnóstico que debe guiar el trabajo

| Observación de la partida | Corrección verificable |
|---|---|
| La cápsula enseñaba un identificador, un temperamento en inglés y cuatro estadísticas. El botón para saltar no produjo un cambio inmediato en la prueba. | Primer contacto interactivo, respuesta inmediata al saltar, elección de nombre y rasgos inferibles por conducta. |
| Antes de eclosionar, dos pulsaciones de Jugar llevaron el vínculo de 10 a 26. Se podía entrenar sin cuerpo. | Reglas de etapa en el dominio. Cada interacción requiere una respuesta de la criatura. |
| Dos Blaster MkI se veían idénticos. Warhead Visor y Hammer Fist superaban a sus alternativas en ambas cifras visibles. | Agrupar duplicados equivalentes, preservar la historia de cada ejemplar y presentar costos de oportunidad. |
| Contra Chatarra Novata, abrir con precisión dejó mi cabeza en 24/60, con aturdimiento y escudo rival de 30. Guardia más Ráfaga la dejó en 56/60 en otra partida. | Mostrar amenaza, mitigación, estados y registro causal. Verificar con semilla fija antes de atribuir diferencias a una acción. |
| En dos derrotas el resultado indicó que el robot estaba intacto. Aparecieron piezas ya conocidas como nuevas. | Liquidación única desde el estado final real. Separar daño sufrido, reparación automática, daño pendiente y duplicados. |
| Los robots se veían frontales y casi pegados. Había que desplazarse para alcanzar las acciones. | Arena legible con postura enfrentada y mano accesible mientras se observa la amenaza. |
| Ticks, seeds, nombres internos y Resultado aparecían como interfaz habitual. | Diagnósticos en modo desarrollo. Resultado solo tras un encuentro. Español consistente. |

## 3. Primera sesión objetivo

1. **Despertar.** La cápsula emite un patrón de luz. Tocar produce un eco. El núcleo intenta imitar el ritmo del jugador. Deja saltar la secuencia en cualquier momento. La eclosión ocurre una sola vez aunque se recargue.
2. **Presentarse.** El núcleo mira al jugador, responde al nombre elegido con su sonido propio y explora la mesa. Ofrece un nombre sugerido editable. No reveles la ficha de personalidad.
3. **Primer armado.** Proporciona un cuerpo provisional funcional. Ofrece primero dos brazos con efectos claramente distintos, permite probarlos sobre un blanco y enseña las cartas que entran y salen. El resto de las ranuras sigue disponible.
4. **Primera amenaza.** Chatarra Novata prepara un golpe al brazo recién instalado. Garantiza en el tutorial una respuesta defensiva y una ofensiva viable. Permite elegir y equivocarse. Explica el resultado sobre la pieza.
5. **Regreso.** El robot señala el daño o celebra con su gesto. Tras una derrota, ofrece una pista basada en la secuencia real. Tras una victoria, deja elegir una pieza. En ambos casos permite reparar gratis y volver a intentar.
6. **Primer recuerdo.** Un objeto del taller registra el rival, el equipo y lo ocurrido. Al regresar otro día, el robot puede inspeccionar esa pieza o repetir la celebración aprendida.

Objetivo de ritmo a probar: primera decisión en 15 segundos y primer turno en menos de dos minutos sin lectura obligatoria extensa. Solo el tutorial fija la mano inicial. No amañes su resultado.

## 4. Combate táctico por piezas

### 4.1 Cuerpo, mazo y derrota

Cinco ranuras: cabeza, torso, brazo izquierdo, brazo derecho y piernas. Cada pieza aporta una pasiva y tres cartas, incluidas copias. El jugador ve el mazo completo de 15 antes de confirmar y puede inspeccionar origen, coste, efecto y sinergias.

- **Cabeza:** llegar a cero termina el duelo. Mientras el torso funcione, redirige al torso la mitad del daño entrante a la cabeza, redondeada hacia arriba. El excedente que no absorba vuelve a la cabeza. Marcar permite saltarse esa cobertura una vez.
- **Torso:** protege la cabeza y gestiona recursos. Al romperse pierde cobertura, cartas y pasiva, pero el núcleo sigue alimentando los tres puntos básicos de energía.
- **Brazos:** definen armas y herramientas. Destruir el arma que sostiene un ataque anunciado lo cancela, sin sustitución sorpresa.
- **Piernas:** habilitan movilidad y evasión. Al romperse, se pierden ambas ventajas.
- **Cualquier rotura:** extingue la pasiva y retira las cartas de esa instancia de mano, reserva, mazo y descarte hasta el fin del duelo. Las cartas ya resueltas conservan su efecto salvo que requieran una fuente activa. Otra pieza del mismo modelo sigue funcionando. Muestra qué se perdió y por qué.
- **Respaldo del núcleo:** siempre hay Pulso básico (1 energía, 5 daño) y Enfriar (1 energía, −15 calor), fuera del mazo. Evita manos muertas incluso con un único componente. Si ambas cabezas caen en la misma resolución, registra empate.

### 4.2 Ronda y ventanas de respuesta

1. Al iniciar la ronda, procesa expiraciones, reduce 10 de calor y recarga 3 de energía por lado. Aplica después reservas y penalizaciones. Baraja con RNG reproducible, roba hasta 5 contando cartas conservadas y recicla descartes cuando corresponda.
2. La IA compromete una secuencia legal con sus cartas y recursos. Publica fuente, objetivo, orden, daño previsto, estados y condiciones de cancelación. No consulta elecciones futuras ni cartas ocultas del jugador.
3. El jugador combina acciones en cualquier orden. Seleccionar muestra una simulación exacta de daño, calor, cobertura, roturas y cambios en la intención enemiga. Confirmar ejecuta. Permite cancelar la selección sin gasto.
4. Al pasar, la energía sobrante queda disponible para reacciones. Antes de cada amenaza compatible permite una reacción o pasar. Sin respuesta legal, resuelve sin modal. Sin temporizador. Limita a una reacción por amenaza y evita cadenas recursivas.
5. Revalida fuente y objetivo antes del impacto. Si se invalidó, comunica la cancelación. Muestra el resultado de cada golpe y comprueba el desenlace antes de seguir.
6. Al cierre, resuelve efectos periódicos, conserva hasta dos cartas elegidas, descarta el resto y expira la energía restante salvo pasiva. Una carta conservada ocupa un lugar de la próxima mano. Reduce duraciones solo en la fase correspondiente.
7. Como protección ante empates infinitos, desde la ronda 13 aplica desgaste simultáneo creciente a ambas cabezas, comenzando en 5 y aumentando 5 por ronda, sin mitigación. Anúncialo desde la ronda 11. Meta normal de 5–10 rondas.

**Orden de daño inicial.** Base → modificadores ofensivos → reacción → reparto por cobertura → armadura de cada destino → escudo → integridad → roturas → efectos derivados. Redondea hacia abajo salvo indicación. Ninguna integridad baja de cero. Un impacto reflejado no vuelve a reflejarse. Usa el mismo resolutor para previsualizar y ejecutar, con copias del estado y RNG sin consumo al consultar.

### 4.3 Temperatura y Overclock

| Calor | Efecto inicial |
|---|---|
| 0–49 | Normal |
| 50–79 | +20 % de daño directo |
| 80–99 | Mantiene el bono y habilita Overclock. Si cierras en esta zona, pierdes 5 de integridad del torso o de la cabeza si ya se rompió. |
| 100 o más | La acción que cruza el umbral termina. Se cortan las acciones restantes de ese lado, pierde sus reacciones de la ronda y vuelve a 40 al cierre. |

El daño toma el calor previo a jugar la carta. **Sobrecarga** es una carta que genera energía y calor. **Overclock** sustituye el antiguo aturdimiento más escudo automático. Una vez por duelo, a 80–99, permite ejecutar una carta de coste máximo 2 sin pagar energía y añade 15 de calor tras resolver. Previsualiza el apagado. Prohíbe activaciones recursivas. Separa energía de combate de la energía de crianza.

### 4.4 Catálogo inicial de 12 piezas

Valores iniciales para el primer prototipo. HP representa integridad de la pieza. Armadura base 0 salvo indicación. Los brazos pueden montarse en cualquier lado. Cada fila suma exactamente tres cartas. Las pasivas iguales no se acumulan salvo definición explícita.

| Ranura y pieza | HP | Cartas | Pasiva |
|---|---:|---|---|
| Cabeza · Óptica Scout | 52 | Marcar ×2, Analizar | Primer ataque contra marca suma 4 |
| Cabeza · Visor de guerra | 62 | Perforante ×2, Marcar | Primer ataque de cada ronda añade 5 de calor y 2 de daño |
| Torso · Fortaleza | 72 | Guardia ×2, Blindaje reactivo | Armadura propia 3 |
| Torso · Reactor | 55 | Sobrecarga, Ventilar ×2 | Guarda hasta 1 energía sin usar para la ronda siguiente |
| Brazo · Blaster MkI | 32 | Ráfaga ×2, Perforante | Segundo ataque del brazo en la ronda suma 4 |
| Brazo · Hoja | 30 | Corte ×2, Desviar | Tras esquivar, el próximo Corte de este duelo suma 5, sin acumular |
| Brazo · Martillo hidráulico | 42 | Aplastar ×2, Sujetar | +5 contra piezas con armadura |
| Brazo · Lanzallamas | 32 | Incinerar ×2, Combustión | Incinerar añade 5 de calor extra al rival |
| Brazo · Interceptor | 28 | Interferencia ×2, Pulso EM | Al cancelar una amenaza, enfría 10 una vez por ronda |
| Piernas · Zancudas | 34 | Esquivar ×2, Replegarse | Primer Replegarse de cada duelo cuesta 0 |
| Piernas · Arácnidas | 38 | Emboscar ×2, Replegarse | Ignora la primera inmovilización del duelo |
| Piernas · Orugas | 48 | Guardia, Embestir ×2 | Armadura propia 2, Embestir genera 5 de calor extra |

### 4.5 Diccionario mínimo de cartas

Coste entre paréntesis. Las reacciones se pagan al usarlas. Los efectos «siguiente» se consumen una vez. Los efectos de ronda expiran al cierre. Mantén definiciones y textos sincronizados desde datos.

- **Marcar (1)** aplica marca a una pieza hasta el final de la ronda siguiente. El próximo impacto directo dirigido a ella ignora cobertura y consume la marca. **Analizar (1)** roba dos cartas y descarta una de la mano si hay disponibles.
- **Perforante (2)** inflige 20 e ignora armadura, conserva cobertura y escudo. **Ráfaga (1)** inflige 10 a distancia. **Corte (1)** inflige 12 cuerpo a cuerpo.
- **Guardia (1)** otorga 16 de escudo a una pieza durante esta ronda. **Blindaje reactivo (1, reacción)** absorbe hasta 20 del impacto y devuelve 8 a la fuente si absorbió daño.
- **Sobrecarga (0)** gana 2 de energía y 30 de calor, una vez por ronda. **Ventilar (1)** reduce 35 de calor y roba una carta.
- **Desviar (1, reacción)** reduce en 15 un golpe cuerpo a cuerpo y causa 5 a la fuente. **Aplastar (2)** causa 24 y genera 10 de calor propio. **Sujetar (1)** inmoviliza esta ronda, bloqueando evasión y movilidad.
- **Incinerar (1)** causa 8 y añade 15 de calor al rival. **Combustión (2)** causa 16, o 28 si el rival tiene al menos 50 de calor, y luego lo enfría 20.
- **Interferencia (1, reacción)** cancela un ataque guiado. **Pulso EM (3)** desactiva un componente rival durante esta ronda y la próxima, incluyendo cartas, pasiva y amenazas pendientes de esa fuente. No afecta la condición de derrota. No permite renovar la duración mientras esté activo.
- **Esquivar (1, reacción)** cancela un ataque etiquetado como esquivable. **Replegarse (1)** da 10 de escudo a la cabeza por la ronda y enfría 10. **Emboscar (1)** causa 9, o 16 tras una acción de movilidad esta ronda. **Embestir (2)** causa 22 y genera 10 de calor propio.
- Etiquetas iniciales: Perforante y Misil son guiados. Ráfaga, Aplastar y Embestir son esquivables. Corte, Aplastar, Emboscar y Embestir son cuerpo a cuerpo. Esquivar, Replegarse y Embestir son movilidad. Expón las etiquetas en pantalla.

**Escenario de aceptación jugable.** En un encuentro de prueba, el rival carga Misil (2, guiado, 32 de daño) desde un brazo sin armadura con 20 HP. Apunta a tu brazo derecho de 32 HP. Tienes 3 de energía, 60 de calor y una mano de Interferencia, Blindaje reactivo, Perforante, Sobrecarga y Pulso EM. Verifica en ramas independientes:

- Reservar 1 para Interferencia salva el brazo y permite gastar 2 antes.
- Blindaje reactivo deja el brazo con 20 HP y la fuente con 12, con el atacante en zona normal.
- Perforante hace 24, rompe la fuente y cancela el misil. Pulso EM lo cancela sin destruir la pieza.
- Sobrecarga lleva a 90 de calor y 5 de energía. Overclock puede provocar apagado. Mostrar el riesgo antes de confirmar.
- Sin protección, el brazo se rompe y sus cartas desaparecen. El combate continúa.

## 5. Crianza, identidad y memoria

### 5.1 El individuo persiste

Genera una sola vez por núcleo el patrón de ojos, pulso luminoso, timbre, cadencia de movimiento y gesto de celebración. Compón estos elementos por encima del equipamiento con puntos de anclaje adaptados a cada modelo. Una cabeza nueva cambia el marco del visor y conserva su mirada. Una reparación conserva su historia.

Combina dos rasgos y una tendencia secundaria. Los rasgos condicionan la frecuencia de gestos y propuestas, sin desobedecer órdenes tácticas. La evolución debe ser gradual, explicable por acontecimientos y reproducible en pruebas.

| Rasgo interno | Cómo se descubre |
|---|---|
| Curioso | Abre la caja de una pieza nueva y prueba cómo se mueve |
| Temeroso | Retrocede ante un rival grande y se acerca al reconocer una victoria previa |
| Orgulloso | Pule el brazo que dio el último golpe y posa con él |
| Agresivo | Practica golpes contra su sombra al esperar |
| Cariñoso | Se acerca al tocar la mesa y reproduce el ritmo del primer encuentro |
| Perezoso | Se queda dormido junto al cargador y despierta al oír su juguete |
| Competitivo | Señala en la terminal al rival que acaba de vencerlo |

Implementa estados de reposo, atención, juego, práctica, cansancio, daño, celebración y descanso. Prioriza reacciones a acciones del jugador sobre animaciones espontáneas. Usa condiciones, pesos, tiempos de espera y protección contra repeticiones. El tiempo fuera de la app puede cambiar el saludo, nunca crear una deuda. No hace falta un servicio de IA generativa.

### 5.2 Acciones que producen relación

| Interacción | Acción y respuesta | Consecuencia |
|---|---|---|
| Alimentar | Acercar distintas celdas de energía y observar cuál elige | Recupera energía de práctica y revela una preferencia |
| Jugar | Lanzar una tuerca, imitar ritmos o tocar puntos de la mesa | Aprende un saludo o inventa una variante del gesto |
| Entrenar | Resolver desafíos cortos de cobertura, calor y reacciones en un blanco | Desbloquea una técnica lateral y permite probar piezas |
| Reparar | El robot indica una articulación dañada. Limpiar, alinear o cambiar la pieza | Conserva marcas cosméticas opcionales y registra reparaciones importantes |
| Convivir | Observarlo explorar, inspeccionar objetos y recordar peleas | Descubre manías, preferencias y vínculos con piezas |

Ofrece controles por toque o teclado equivalentes al arrastre. La reparación rápida gratuita siempre está disponible. La falta de energía de práctica no bloquea combate ni cuidados.

**Vínculo.** Conserva el valor legado al migrar. Los nuevos avances se conceden por hitos únicos, variedad y aprendizaje compartido. Una misma interacción repetida puede seguir siendo divertida, pero no concede progreso infinito. Desbloquea expresiones, rutinas y técnicas alternativas. Ejemplo: tras interceptar juntos tres amenazas guiadas en encuentros distintos, se puede sustituir una copia de Interferencia por Señuelo (1, reacción, redirige un misil a otra pieza propia intacta con 12 de escudo temporal para ese impacto). El mazo sigue teniendo 15 cartas y la técnica requiere una fuente compatible.

### 5.3 Recuerdos con consecuencias

Guarda eventos estructurados y genera texto localizado con plantillas. Usa hechos ocurridos y nombres elegidos. No inventes victorias, fechas o cifras. Cada recuerdo importante debe reaparecer fuera del diario.

| Disparador | Recuerdo | Reaparición |
|---|---|---|
| Eclosionar y nombrar | Primer encuentro, fecha y ritmo | Saludo propio al regresar |
| Primera derrota con dos brazos rotos | Rival y piezas concretas | Inspecciona los brazos antes de la revancha |
| Primera victoria contra quien te venció | Comparación de los dos armados y golpe decisivo | Foto en la pared y celebración aprendida |
| Diez duelos con una pieza | Historial de uso, victorias y reparaciones | La busca en el cajón al desmontarla |
| Retirar la primera pieza ganadora | Hito y nombre de la pieza | Permite exhibirla y volver a equiparla |

Usa claves de deduplicación por acontecimiento. Conserva instantáneas de nombres y equipo para que renombrar, desmontar o actualizar contenido no reescriba el pasado. Separa el registro técnico de la selección de recuerdos significativos. Al vender o reciclar en fases posteriores, protege piezas favoritas o históricas con confirmación y conserva su recuerdo.

## 6. Dirección artística e interacción

**Fantasía visual.** Juguete electrónico japonés de finales de los noventa en un taller pequeño y cálido. Madera, plástico usado, metal pintado, luz de ventana y un visor que parece vivo. Arena más fría y contrastada. Usa arte, siluetas, sonidos y personajes originales.

Referencias funcionales: Medabots para siluetas, Digimon World para convivencia, Pokémon Crystal para economía expresiva, Mega Man Battle Network para lenguaje tecnológico, Into the Breach para comunicar amenazas, Inscryption para objetos manipulables y Animal Crossing para el placer de habitar un lugar. De Magic toma el coste de reservar recursos, los efectos combinables y las respuestas. De Slay the Spire, la lectura del turno y la experimentación con mazos.

### El taller es la pantalla principal

- Coloca al robot sobre el escritorio como foco. Ventana con luz según hora local, cargador, herramientas, piezas, terminal, fotos, trofeos y espacio para una pieza favorita. El taller cambia por lo que pasó en la partida.
- Robot → convivir. Banco de herramientas → ensamblar y reparar. Terminal → rivales. Fotografías → recuerdos. Cargador → alimentación y descanso. Cada objeto tiene indicador accesible y una alternativa de navegación compacta.
- Equipar da una vista previa animada, comparación de silueta, pasivas, cartas entrantes y salientes, curva de costes y posibles sinergias. Confirmar o revertir sin perder el armado anterior. Permite guardar configuraciones.
- Distingue el martillo de la hoja y las orugas de las patas arácnidas incluso en silueta monocroma. Usa una cuadrícula de píxeles consistente, anclajes de articulaciones, capas de daño y escalado nítido. Comprueba mezclas extremas y evita recortes.

### La arena cuenta qué ocurrió

- Robots en tres cuartos enfrentados, separados por espacio para trayectorias. La amenaza conecta arma y objetivo. Cabeza, calor, energía, intención y mano permanecen visibles durante la decisión.
- Seleccionar una carta resalta su pieza de origen y objetivos legales. Elegir un objetivo inválido explica la causa. Daño estimado y consecuencias visibles antes de gastar. Ofrece historial compacto de la última ronda.
- Animar anticipación, movimiento de la articulación, proyectil o contacto, breve pausa de impacto, retroceso, reacción de ojos y recuperación. Una pieza rota se desprende o queda inerte. Humo y chispas proporcionales al daño. Sincronizar con sonido y cambio de cartas.
- Separar reproducción de eventos y simulación. Saltar animaciones, cambiar de pestaña o activar movimiento reducido debe producir el mismo resultado. Incluye mute, velocidad rápida, foco visible, contraste y señales independientes del color.
- Probar a 360 × 800, 390 × 844, 768 × 1024 y 1440 × 900. En móvil, mano compacta con detalle al tocar y objetivos táctiles cómodos. No depender de hover ni de desplazar la página entre amenaza y respuesta.

**Revisión de arte antes de multiplicar contenido.** Termina un individuo con reposo, mirada, contacto, caminar, ataque, impacto, daño, sueño y celebración. Revísalo en taller y arena. Captura el mismo robot con dos cuerpos y dos individuos con el mismo cuerpo. Deben distinguirse por identidad y equipamiento por separado. No cierres esta fase con rectángulos provisionales ni pantallas de estadísticas como sustitutos de interacción.

## 7. Rivales, carrera y economía

### Tres primeros rivales

| Rival | Enseña | Patrón y contrajuego |
|---|---|---|
| Chatarra Novata | Fuente, objetivo, defensa | Alterna preparación visible con misil guiado y ráfagas. Romper el lanzador, interferir o absorber. |
| Puño de Hierro | Control del cuerpo a cuerpo | Sujeta antes de aplastar. Desactivar martillo, desviar o romper su movilidad antes de la secuencia. |
| Fantasma Gris | Reserva de energía y lectura de patrones | Marca y prepara perforación. Proteger la pieza marcada, cancelar el disparo o forzar apagado. |

Implementa el lanzador enemigo como pieza con Misil ×2 y Ráfaga, 32 HP, pasiva que anuncia la trayectoria al preparar Misil. Si una táctica requiere preparación, comprueba sus prerrequisitos en datos y en la IA. Para Puño de Hierro, Aplastar potenciado requiere piernas activas y objetivo inmovilizado, con +6 en vez de cancelar el golpe base al perder la condición. Comunícalo en su ficha.

Los rivales recuerdan encuentros y evolucionan con reglas visibles. Conservan ojos, nombre y estilo. Tras perder dos veces por rotura del mismo brazo, un rival puede equipar protección y anunciarla en la previa. Mantén los fantasmas existentes como instantáneas reproducibles separadas de los rivales vivos. Internamente distingue semilla de generación, semilla de duelo, versión de reglas e historial de órdenes.

### Carrera completa tras validar el primer ciclo

1. **Liga de barrio.** Los tres primeros rivales, piezas recicladas, primer trofeo. Vencer a los tres abre la siguiente liga.
2. **Liga municipal.** Especialistas en calor, interferencia y precisión. Dos victorias distintas y una final de revancha.
3. **Liga profesional.** Rivales con combinaciones avanzadas y restricciones anunciadas de equipamiento. Al ganar una serie al mejor de tres se abre el campeonato.
4. **Torneos clandestinos.** Rama opcional desde la municipal. Rotar una regla por torneo, como enfriamiento reducido o ausencia de cobertura. Recompensar variantes laterales y cosméticos.
5. **Campeonato nacional.** Eliminatoria con rivales recurrentes evolucionados. Final contra un oponente con historia compartida. Trofeo, retrato del equipo y revancha libre tras los créditos.

Cada victoria normal ofrece elegir una de tres recompensas compatibles con la progresión. Prioriza descubrimientos. Identifica duplicados y ofrece conversión voluntaria en materiales para fabricar variantes. Derrotas permiten práctica, reparación y revancha sin coste. Ningún componente indispensable debe depender de una tirada excepcional. Implementa un camino de desbloqueo verificable para cada pieza.

### Ampliación de builds

Tras el primer conjunto de 12, completa los ocho arquetipos. Añade piezas originales con tres cartas, contrajuego y rival de prueba para cualquier estrategia aún incompleta.

| Arquetipo | Decisión característica | Respuesta rival |
|---|---|---|
| Berserker | Gastar integridad de un brazo para potenciar el golpe antes de perderlo | Interrumpirlo o protegerse del remate |
| Hacker | Elegir qué componente rival apagar y cuándo | Repartir amenazas entre varias fuentes |
| Sniper | Preparar marca y gastar energía en un disparo decisivo | Interferencia y escudos |
| Fortress | Convertir daño absorbido en contraataque | Perforar o apuntar a otro componente |
| Swarm | Invertir acciones en drones que atacan al cierre, máximo dos | Destruir el módulo de control |
| Vampire | Recuperar integridad según daño efectivo, sin revivir piezas | Escudos y cancelación |
| Overheat | Mantener la franja peligrosa sin apagarse | Forzar calor extra o enfriar al rival |
| Salvager | Consumir una vez restos de piezas rotas para improvisar una acción | Negar restos o presionar la cabeza |

## 8. Arquitectura y continuidad

Adapta los nombres a la tecnología existente. Mantén una única implementación de reglas. Reutiliza lo que funcione, incluidos inventario, generación, partidas y fantasmas. No presupongas framework, servidor ni esquema de persistencia.

| Entidad lógica | Datos imprescindibles |
|---|---|
| Núcleo | ID estable, nombre, nacimiento, identidad audiovisual, rasgos, preferencias, hitos y técnicas |
| Modelo de pieza | ID de catálogo, ranuras, HP, armadura, cartas, pasiva, arte y anclajes |
| Ejemplar | ID único, modelo, propietario, estado, historial, favorito, marcas cosméticas |
| Armado | Referencias a ejemplares por ranura. Un ejemplar nunca ocupa dos lugares |
| Duelo | Versión, semilla y estado RNG, fase, participantes, recursos, integridad, efectos, zonas de cartas, intenciones, respuestas y registro |
| Recuerdo | ID de evento, núcleo, fecha, tipo, datos del hecho, referencias e instantánea |
| Rival y carrera | Identidad estable, armado por encuentro, historial, adaptaciones, liga y desbloqueos |

- Flujo lógico: orden validada → resolución determinista → nuevo estado y eventos → persistencia → presentación. La UI no calcula daño ni otorga recompensas. La IA y el tutorial usan las mismas reglas que el jugador.
- Define eventos equivalentes a pieza rota, amenaza cancelada, turno terminado, duelo concluido, recompensa elegida, reparación y recuerdo creado. Valida que la misma orden o recarga no liquide dos veces un duelo.
- Guarda al cerrar cada decisión significativa, incluida una reacción pendiente. Si ya existe servidor autoritativo, conserva esa autoridad. No agregues infraestructura externa por defecto.
- Versiona los guardados. Crea fixtures del formato anterior, respaldo recuperable y migración idempotente. Conserva núcleo, afinidades, vínculo, inventario, historial y fantasmas disponibles. Mapea piezas antiguas a equivalentes y conserva datos desconocidos. Las partidas en curso incompatibles deben poder recuperarse o volver al taller sin penalización, con explicación.
- Comprueba que una reparación posterior no altere el informe del duelo. Si la recuperación fue automática, muestra antes y después. Separa el daño cosmético permanente del daño funcional.
- Usa el sistema de pruebas del repositorio. Controla reloj, entradas y RNG. No añadas telemetría remota para validar el prototipo. Guarda métricas locales de prueba sin nombres personales.

## 9. Orden de ejecución y criterios de salida

Mantén este checklist o una copia de trabajo en el repositorio. Para cada fase registra archivos modificados, comandos ejecutados, resultado, evidencia, decisiones y pendientes. Marca una tarea solo cuando funcione integrada. Si cambia el contexto, reanuda desde la primera casilla incompleta. No te detengas tras entregar un análisis del repositorio.

### F0 · Línea base y guardados

- [ ] Leer instrucciones locales, identificar stack, scripts, puntos de entrada, estado, render, IA y almacenamiento. Ejecutar el proyecto y las pruebas disponibles. Documentar fallos previos.
- [ ] Reproducir una partida, capturar taller, crianza, combate y resultado. Crear fixtures y migración antes de cambiar el modelo.
- [ ] Salida: cargar un guardado antiguo dos veces conserva identidad, piezas y progreso sin duplicar datos.

### F1 · Un robot al que mirar

- [ ] Construir el taller habitable, primer contacto, nombre, identidad independiente del chasis y animaciones base. Conectar los objetos a acciones reales.
- [ ] Salida: cambiar el cuerpo completo, recargar y reconocer ojos, sonido y saludo. La criatura responde al tocarla y hace algo espontáneo en reposo.

### F2 · Una pelea que merezca revancha

- [ ] Implementar motor puro, cartas, reacciones, intenciones, roturas, temperatura, Overclock y resolución con el mínimo de piezas para dos armados completos y Chatarra Novata.
- [ ] Integrar la arena, previsualización y resultado causal. Resolver todas las ramas del escenario Misil. Probar con movimiento reducido y controles táctiles.
- [ ] Salida: desde el taller se puede ganar, perder, reparar, modificar el mazo y volver a pelear sin reiniciar. Ninguna pantalla requiere herramientas de desarrollo.

### F3 · Primera versión jugable completa

- [ ] Completar las 12 piezas de jugador, los tres rivales, armado comparativo, entrenamiento, cuidados, rasgos, recuerdos, primera liga y recompensas.
- [ ] Salida: jugar desde una partida vacía hasta una revancha con una pieza diferente. Ver una consecuencia en el taller, volver a cargar y comprobar que el rival y el robot recuerdan lo ocurrido.
- [ ] Ejecutar simulaciones y playtests de la sección 10. Corregir problemas del ciclo antes de ampliar contenido. Si no hay participantes, documentar la validación humana pendiente sin inventar resultados y avanzar con pruebas reproducibles.

### F4 · Carrera y profundidad

- [ ] Completar las otras ligas, torneos, rivales persistentes, fantasmas, economía, configuraciones guardadas y ocho arquetipos. Añadir las piezas necesarias para que cada uno tenga un armado ejecutable.
- [ ] Salida: una partida de prueba alcanza el campeonato sin bloqueos. Cada arquetipo tiene al menos una sinergia y una respuesta rival demostradas en pruebas.

### F5 · Acabado y entrega

- [ ] Revisar audio, animaciones, accesibilidad, carga, tamaños de pantalla, tutorial, textos, migración y recuperación. Retirar controles de depuración de la experiencia pública.
- [ ] Ejecutar pruebas, lint, chequeo de tipos y build según los comandos reales del proyecto. Registrar cualquier verificación que no se pudo realizar.
- [ ] Entregar resumen de cambios, instrucciones para jugar, evidencia visual anterior y posterior, resultados de balance y riesgos pendientes. No desplegar en producción ni borrar datos sin autorización.

## 10. Cómo saber si funciona

### Regresión automatizada

- [ ] Cada armado válido aporta 15 cartas antes de roturas. Ninguna carta pertenece a una pieza ajena. Dos brazos del mismo modelo siguen siendo independientes.
- [ ] Cobertura con torso a 3 HP y golpe de 20 sin mitigación deja el torso roto y transmite 17 a la cabeza. Marcar evita la cobertura una sola vez.
- [ ] Destruir la fuente retira sus cartas de todas las zonas, cancela su amenaza y no elimina cartas idénticas de otra fuente. Desactivación temporal permite recuperar sus acciones al expirar.
- [ ] Probar calor en 49, 50, 79, 80, 99 y 100. Sobrecarga no se repite en la ronda. Overclock no se duplica tras recarga. Nunca hay energía negativa.
- [ ] Probar mano vacía, mazo agotado, reacción sin energía, doble KO, efectos simultáneos, desgaste y partida interrumpida. La previsualización no modifica el estado.
- [ ] Misma versión, semilla, estado inicial y órdenes producen el mismo registro. Acelerar animaciones no cambia el resultado.
- [ ] Reabrir Resultado no vuelve a conceder recompensas. Volver después de 30 días no daña al robot. Repetir Jugar no genera hitos duplicados.
- [ ] Flujo E2E completo desde huevo hasta recuerdo de revancha y recuperación de guardado. Verificar también un jugador migrado y una derrota sin recursos.

### Balance reproducible

Con un simulador sin render, ejecutar al menos 100 semillas por combinación de armado y rival para políticas de atacar cabeza, desarmar primero, conservar defensa y aprovechar sinergias. Registrar semillas problemáticas, mediana y percentiles de rondas, victorias, primera rotura, reacciones, apagados y causa de derrota. Comparar políticas usando las mismas semillas. Comprobar si cambiar una sola pieza vuelve irrelevante a otra.

Investigar si la mediana se aleja de 5–10 rondas, si son comunes las derrotas antes de poder responder, si una única apertura vence sistemáticamente a todos los rivales o si ninguna política tiene motivos para atacar extremidades. Ajustar una variable a la vez. Las simulaciones detectan desequilibrios, no demuestran diversión.

### Playtest con personas

Observar primero sin explicar las reglas. Registrar cuándo la persona duda, anticipa un resultado, improvisa o regresa al taller por iniciativa propia. Hacer estas preguntas sin sugerir la respuesta:

1. «¿Qué te hizo ganar o perder? ¿Qué cambiarías si volvieras a pelear?»
2. «¿Qué dos piezas te gustaría probar juntas?»
3. «¿Qué hace tu robot cuando lo dejas en paz?»
4. «Si te diera otro con las mismas piezas y estadísticas, ¿te daría igual cambiarlo? ¿Por qué?»

Repetir la última pregunta tras varias sesiones. Si el jugador recuerda una victoria pero no puede describir a su robot, priorizar conducta y memoria. Si lo quiere pero evita las peleas, revisar legibilidad y decisiones por turno. Si siempre arma lo mismo, revisar costos de oportunidad antes de agregar más piezas.
