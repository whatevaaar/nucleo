// definitionOfDone.test.ts — SUITE DE ACEPTACIÓN del slice v1 de NÚCLEO (S4-2).
//
// Valida 1:1 los 6 "Criterios de aceptación (Definition of Done)" del BUILD_SPEC
// (docs/BUILD_SPEC.md). Hay un `describe` por criterio, etiquetado con su número
// y el texto literal del spec. Se ejercitan SOLO las APIs públicas de los barrels
// (shared/nucleo/taller/crianza/combate/app); ningún dominio se modifica.
//
// Regla de integridad: cada criterio asierta comportamiento REAL. Si un dominio
// tuviera un bug, el test lo expone (rojo honesto), no se debilita para pasar.
//
// Comentarios en español; identificadores en inglés.

import { describe, it, expect } from 'vitest';

import type { Bot, Nucleo, Slot } from '../shared';
import { createNucleo, skipHatch } from '../nucleo';
import {
  buildBot,
  seedStarterInventory,
  addPart,
  findPart,
  partsForSlot,
} from '../taller';
import { feed, train, repairBot, applyEnergyDecay } from '../crianza';
import {
  simulateBattle,
  deriveEffectiveStats,
  deriveAction,
  computeDamage,
  LOW_ENERGY_THRESHOLD,
  energyPowerFactor,
  type BattleConfig,
  type ScriptedInput,
  type EffectiveAction,
} from '../combate';
import {
  rewardPartFromResult,
  verifyGhostReplay,
  SAMPLE_GHOSTS,
  makeOpponent,
} from '../app';

import {
  SLOTS,
  botFromSeed,
  withPartHp,
  withNucleoEnergy,
  withNucleoAffinity,
  battleConfig,
  fighterFromSeed,
} from './helpers';

// ---------------------------------------------------------------------------
// Criterio 1
// "Determinismo probado: mismo seed + mismos inputs ⇒ batalla idéntica
//  (test automatizado)."
// ---------------------------------------------------------------------------
describe('[DoD 1] Determinismo: mismo seed + mismos inputs ⇒ batalla idéntica', () => {
  const a = fighterFromSeed(0xa11ce, 'A');
  const b = fighterFromSeed(0xb0b, 'B');
  const config: BattleConfig = battleConfig(a.bot, a.nucleo, b.bot, b.nucleo, 0x1234abcd);

  // Un guion de inputs del jugador (lado 'a'): acciona cada parte temprano.
  const inputScript: ScriptedInput[] = [
    { tick: 0, input: { kind: 'attack', side: 'a', part: 'head', target: 'head' } },
    { tick: 0, input: { kind: 'attack', side: 'a', part: 'leftArm', target: 'rightArm' } },
    { tick: 0, input: { kind: 'attack', side: 'a', part: 'rightArm', target: 'leftArm' } },
    { tick: 200, input: { kind: 'attack', side: 'a', part: 'head', target: 'head' } },
  ];

  it('dos corridas con el MISMO (bots, seed, inputScript) producen un BattleResult idéntico (finalHp + log)', () => {
    const r1 = simulateBattle(config, { inputScript, aiSides: { a: false, b: true } });
    const r2 = simulateBattle(config, { inputScript, aiSides: { a: false, b: true } });

    // El resultado completo debe ser byte-idéntico (desenlace, ticks, finalHp, log).
    expect(r2).toEqual(r1);
    // Observables explícitos del criterio: finalHp y log.
    expect(r2.finalHp).toEqual(r1.finalHp);
    expect(r2.log).toEqual(r1.log);
    expect(r2.winner).toBe(r1.winner);
    // La batalla tuvo contenido real (no se vació por un no-op).
    expect(r1.log.length).toBeGreaterThan(0);
  });

  it('seeds distintas divergen (el combate depende del RNG seedeado)', () => {
    const base = simulateBattle(config, { inputScript, aiSides: { a: false, b: true } });
    const other = simulateBattle(
      { ...config, seed: config.seed ^ 0xdeadbeef },
      { inputScript, aiSides: { a: false, b: true } },
    );
    // Con misma composición pero distinta seed, el log NO debe ser idéntico.
    expect(other.log).not.toEqual(base.log);
  });
});

// ---------------------------------------------------------------------------
// Criterio 2
// "Cabeza destruida termina la batalla; pieza rota no puede accionar."
// ---------------------------------------------------------------------------
describe('[DoD 2] Cabeza destruida termina la batalla; pieza rota no acciona', () => {
  it('destruir la cabeza del enemigo termina la batalla con ESE ganador', () => {
    // Escenario forzado: el jugador (lado 'a') pega fuerte; el enemigo (lado 'b')
    // tiene una cabeza frágil (hp=1) para que caiga pronto. El jugador apunta
    // SIEMPRE a la cabeza enemiga; se le dan todas las afinidades al tope para
    // garantizar daño letal en pocos impactos.
    const a = fighterFromSeed(0x5151, 'Atacante');
    const player: Nucleo = {
      ...a.nucleo,
      affinities: { shoot: 100, aim: 100, melee: 100, defense: 50 },
      energy: 100,
    };

    const b = fighterFromSeed(0x9999, 'Victima');
    // Cabeza enemiga frágil; además bajamos piernas para que su evasión no estorbe.
    const fragileEnemyBot = withPartHp(b.bot, 'head', 1, 1);

    // El jugador martillea la cabeza enemiga con las 3 partes, repetidamente.
    const inputScript: ScriptedInput[] = [];
    for (let tick = 0; tick < 2000; tick += 10) {
      inputScript.push({ tick, input: { kind: 'attack', side: 'a', part: 'head', target: 'head' } });
      inputScript.push({ tick, input: { kind: 'attack', side: 'a', part: 'leftArm', target: 'head' } });
      inputScript.push({ tick, input: { kind: 'attack', side: 'a', part: 'rightArm', target: 'head' } });
    }

    const config = battleConfig(a.bot, player, fragileEnemyBot, b.nucleo, 0x0b0b0b);
    const result = simulateBattle(config, { inputScript, aiSides: { a: false, b: true } });

    // La batalla terminó por derrota (no por timeout).
    expect(result.timedOut).toBe(false);
    // El ganador es el jugador; el perdedor, el enemigo de cabeza frágil.
    expect(result.winner).toBe('a');
    expect(result.loser).toBe('b');
    // La cabeza enemiga quedó en 0 HP (destruida).
    expect(result.finalHp.b.head).toBe(0);
    // El log registra la rotura de la cabeza y la derrota del lado 'b'.
    const headBroken = result.log.find((e) => e.type === 'piece_broken' && e.side === 'b' && e.target === 'head');
    const defeat = result.log.find((e) => e.type === 'defeat' && e.side === 'b');
    expect(headBroken).toBeDefined();
    expect(defeat).toBeDefined();
  });

  it('una pieza con hp=0 no produce acción efectiva (deriveAction / deriveEffectiveStats)', () => {
    // Observable PURO y sólido: la derivación de stats. Una pieza rota no debe
    // aportar acción accionable alguna; el motor usa exactamente este observable
    // para decidir qué partes pueden accionar.
    const nucleo = createNucleo(0x4242, 'Probeta');
    const bot = botFromSeed(nucleo, 0x4242, 'Probeta');

    // Caso base: la pieza viva SÍ produce acción.
    const liveAction = deriveAction(bot.parts.leftArm, bot.parts.legs, nucleo.energy);
    expect(liveAction).toBeDefined();

    // Rompemos el brazo izquierdo (hp=0).
    const brokenBot = withPartHp(bot, 'leftArm', 0);
    const brokenAction = deriveAction(brokenBot.parts.leftArm, brokenBot.parts.legs, nucleo.energy);
    expect(brokenAction).toBeUndefined();

    // Y en los stats efectivos completos, el slot roto queda sin acción.
    const stats = deriveEffectiveStats(brokenBot, nucleo);
    expect(stats.actions.leftArm).toBeUndefined();
    // Los otros slots accionables siguen produciendo acción.
    expect(stats.actions.head).toBeDefined();
    expect(stats.actions.rightArm).toBeDefined();
  });

  it('en batalla, un lado con la cabeza intacta pero los brazos rotos nunca acciona esos brazos', () => {
    // Observable a nivel de motor (log): si un brazo arranca roto (hp=0), el log
    // NO debe contener NINGÚN charge_start/release/hit de ese brazo para ese lado.
    const a = fighterFromSeed(0x7777, 'Mocho');
    // El lado 'a' entra con ambos brazos rotos (hp=0). Lo controla la IA para que,
    // si pudiese accionarlos, lo intentaría; demostramos que no puede.
    let crippled: Bot = withPartHp(a.bot, 'leftArm', 0);
    crippled = withPartHp(crippled, 'rightArm', 0);

    const b = fighterFromSeed(0x8888, 'Rival');
    const config = battleConfig(crippled, a.nucleo, b.bot, b.nucleo, 0xc0ffee);
    const result = simulateBattle(config, { aiSides: { a: true, b: true }, maxTicks: 600 });

    const brokenArmEvents = result.log.filter(
      (e) =>
        e.side === 'a' &&
        (e.part === 'leftArm' || e.part === 'rightArm') &&
        (e.type === 'charge_start' || e.type === 'release' || e.type === 'hit'),
    );
    expect(brokenArmEvents).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Criterio 3
// "`energy < 30` ralentiza visiblemente la carga y baja el poder; alimentar lo
//  restaura."
// ---------------------------------------------------------------------------
describe('[DoD 3] energy<30 ralentiza la carga y baja el poder; alimentar restaura', () => {
  const nucleoFull = createNucleo(0x3333, 'Energico');
  const bot = botFromSeed(nucleoFull, 0x3333, 'Energico');

  it('con energía baja (<30): menor poder y mayor charge/cooldown que con energía llena', () => {
    const lowEnergy = withNucleoEnergy(nucleoFull, 10); // < LOW_ENERGY_THRESHOLD
    const fullEnergy = withNucleoEnergy(nucleoFull, 100);
    expect(lowEnergy.energy).toBeLessThan(LOW_ENERGY_THRESHOLD);

    const lowStats = deriveEffectiveStats(bot, lowEnergy);
    const fullStats = deriveEffectiveStats(bot, fullEnergy);

    expect(lowStats.lowEnergy).toBe(true);
    expect(fullStats.lowEnergy).toBe(false);

    // Comparamos el mismo slot accionable (head).
    const low = lowStats.actions.head as EffectiveAction;
    const full = fullStats.actions.head as EffectiveAction;

    // Poder MENOR con energía baja.
    expect(low.power).toBeLessThan(full.power);
    // El factor de poder coincide con la fórmula del spec: power*(0.7+0.3*energy/100).
    expect(low.power).toBeCloseTo(full.power * energyPowerFactor(10), 5);

    // Carga y enfriamiento MAYORES (más lentos) con energía baja.
    expect(low.charge).toBeGreaterThan(full.charge);
    expect(low.cooldown).toBeGreaterThan(full.cooldown);
  });

  it('alimentar (crianza.feed) saca al núcleo de la penalización y restaura poder/charge', () => {
    // Partimos de energía baja; alimentamos hasta cruzar el umbral.
    const starving = withNucleoEnergy(nucleoFull, 10);
    const fed = feed(starving); // FEED_AMOUNT = 25 ⇒ 10 + 25 = 35 ≥ 30

    expect(starving.energy).toBeLessThan(LOW_ENERGY_THRESHOLD);
    expect(fed.energy).toBeGreaterThanOrEqual(LOW_ENERGY_THRESHOLD);

    const starvingStats = deriveEffectiveStats(bot, starving);
    const fedStats = deriveEffectiveStats(bot, fed);

    expect(starvingStats.lowEnergy).toBe(true);
    expect(fedStats.lowEnergy).toBe(false);

    const before = starvingStats.actions.head as EffectiveAction;
    const after = fedStats.actions.head as EffectiveAction;

    // Alimentar sube el poder y baja (acelera) la carga respecto al estado hambriento.
    expect(after.power).toBeGreaterThan(before.power);
    expect(after.charge).toBeLessThan(before.charge);
    expect(after.cooldown).toBeLessThan(before.cooldown);

    // Y restaura a los valores sin penalización (energía ≥ umbral ⇒ factor 1).
    const full = deriveEffectiveStats(bot, withNucleoEnergy(nucleoFull, 100)).actions.head as EffectiveAction;
    expect(after.power).toBeCloseTo(full.power, 5);
    expect(after.charge).toBeCloseTo(full.charge, 5);
  });

  it('la penalización es TEMPORAL y recuperable: decaimiento la provoca, alimentar la revierte', () => {
    // Simula el acople suave real: decae con el tiempo hasta caer bajo el umbral,
    // y alimentar lo revierte (nunca permanente).
    const start = withNucleoEnergy(nucleoFull, 32);
    // 10 horas de decaimiento (~1 pt/h) ⇒ ~22 de energía (bajo umbral).
    const now = 10 * 3_600_000;
    const decayed = applyEnergyDecay(start, 0, now);
    expect(decayed.energy).toBeLessThan(LOW_ENERGY_THRESHOLD);
    expect(deriveEffectiveStats(bot, decayed).lowEnergy).toBe(true);

    const restored = feed(feed(decayed)); // dos comidas ⇒ muy por encima del umbral
    expect(deriveEffectiveStats(bot, restored).lowEnergy).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Criterio 4
// "Entrenar sube una afinidad y eso sube el daño de ese tipo de ataque."
// ---------------------------------------------------------------------------
describe('[DoD 4] Entrenar sube una afinidad y eso sube el daño de ese tipo', () => {
  it('train(nucleo, "melee") sube la afinidad melee', () => {
    const base = createNucleo(0x4004, 'Aprendiz');
    const trained = train(base, 'melee');
    expect(trained.affinities.melee).toBeGreaterThan(base.affinities.melee);
    // Entrenar consume energía (acople suave): invariante del dominio crianza.
    expect(trained.energy).toBeLessThan(base.energy);
  });

  it('subir la afinidad del tipo sube el daño de ESE tipo (computeDamage)', () => {
    const base = createNucleo(0x4004, 'Aprendiz');
    // Entrenamos melee varias veces para una diferencia clara y observable.
    let trained = base;
    for (let i = 0; i < 6; i += 1) trained = train(trained, 'melee');
    expect(trained.affinities.melee).toBeGreaterThan(base.affinities.melee);

    const bot = botFromSeed(base, 0x4004, 'Aprendiz');
    const baseStats = deriveEffectiveStats(bot, withNucleoEnergy(base, 100));
    const trainedStats = deriveEffectiveStats(bot, withNucleoEnergy(trained, 100));

    // La acción melee vive en el brazo derecho (catálogo: rightArm = melee).
    const meleeAction = baseStats.actions.rightArm as EffectiveAction;
    expect(meleeAction.type).toBe('melee');

    // Daño sin crítico, mismo action, misma energía: SOLO cambia la afinidad.
    const dmgBase = computeDamage(meleeAction, baseStats.affinities, false);
    const dmgTrained = computeDamage(meleeAction, trainedStats.affinities, false);

    expect(dmgTrained).toBeGreaterThan(dmgBase);
  });

  it('el efecto es específico del tipo entrenado: entrenar melee NO sube el daño de aim', () => {
    const base = withNucleoAffinity(createNucleo(0x4040, 'Especialista'), 'aim', 40);
    let trained = base;
    for (let i = 0; i < 6; i += 1) trained = train(trained, 'melee');

    const bot = botFromSeed(base, 0x4040, 'Especialista');
    const baseStats = deriveEffectiveStats(bot, withNucleoEnergy(base, 100));
    const trainedStats = deriveEffectiveStats(bot, withNucleoEnergy(trained, 100));

    const aimAction = baseStats.actions.head as EffectiveAction; // head = aim
    expect(aimAction.type).toBe('aim');

    const aimBase = computeDamage(aimAction, baseStats.affinities, false);
    const aimTrained = computeDamage(aimAction, trainedStats.affinities, false);
    // La afinidad aim no cambió ⇒ el daño aim es idéntico.
    expect(aimTrained).toBe(aimBase);
  });

  it('el efecto se propaga al desenlace: un atacante melee entrenado pega más fuerte en batalla', () => {
    // Observable de extremo a extremo. Variando SOLO la afinidad melee del
    // atacante (mismo bot, misma seed, mismos inputs), queremos ver MÁS daño.
    //
    // Clave de diseño del test: apuntamos a una pieza "tanque" que NO se rompe en
    // la ventana (cabeza con HP enorme). Si apuntáramos a una pieza frágil, el
    // exceso de daño se perdería contra el piso de HP (0) y ambos desenlaces
    // empatarían — eso NO es un bug del dominio, sino un artefacto del escenario.
    const attackerNucleoBase = withNucleoAffinity(createNucleo(0x4444, 'Bruto'), 'melee', 20);
    const attackerNucleoTrained = withNucleoAffinity(attackerNucleoBase, 'melee', 95);
    const attackerBot = botFromSeed(attackerNucleoBase, 0x4444, 'Bruto');

    const defender = fighterFromSeed(0x5555, 'Blanco');
    // Cabeza inrompible dentro de la ventana: absorbe y acumula el daño sin cap.
    const TANK_HP = 100_000;
    const tankyDefender = withPartHp(defender.bot, 'head', TANK_HP, TANK_HP);

    // El atacante martillea la cabeza tanque SOLO con el brazo melee.
    const inputScript: ScriptedInput[] = [];
    for (let tick = 0; tick < 1200; tick += 5) {
      inputScript.push({ tick, input: { kind: 'attack', side: 'a', part: 'rightArm', target: 'head' } });
    }
    const opts = { inputScript, aiSides: { a: false, b: false } as const, maxTicks: 1200 };

    const weak = simulateBattle(
      battleConfig(attackerBot, attackerNucleoBase, tankyDefender, defender.nucleo, 0xfeed01),
      opts,
    );
    const strong = simulateBattle(
      battleConfig(attackerBot, attackerNucleoTrained, tankyDefender, defender.nucleo, 0xfeed01),
      opts,
    );

    // Daño acumulado en la cabeza tanque: mayor con afinidad entrenada.
    const damageToHead = (finalHeadHp: number) => TANK_HP - finalHeadHp;
    expect(damageToHead(strong.finalHp.b.head)).toBeGreaterThan(damageToHead(weak.finalHp.b.head));

    // Observable alterno y redundante: suma de daño infligido en el log.
    const dealt = (r: typeof weak) =>
      r.log.filter((e) => e.type === 'hit' && e.side === 'a').reduce((s, e) => s + (e.damage ?? 0), 0);
    expect(dealt(strong)).toBeGreaterThan(dealt(weak));
  });
});

// ---------------------------------------------------------------------------
// Criterio 5
// "Bucle completo jugable: hatch → armar → pelear → ganar pieza → reparar →
//  pelear de nuevo."
// ---------------------------------------------------------------------------
describe('[DoD 5] Bucle completo: hatch → armar → pelear → ganar pieza → reparar → pelear', () => {
  it('ejecuta el bucle entero asertando la postcondición de CADA paso', () => {
    const seed = 0xd00d;

    // --- Paso 1: HATCH (createNucleo + skipHatch) ---
    const egg = createNucleo(seed, 'Heroe');
    expect(egg.stage).toBe('egg');
    const hatched = skipHatch(egg);
    expect(hatched.stage).toBe('hatched'); // postcondición: nació.

    // --- Paso 2: ARMAR (seedStarterInventory + buildBot) ---
    const inventory = seedStarterInventory(seed);
    // Postcondición: hay al menos una pieza por cada slot.
    for (const slot of SLOTS) {
      expect(partsForSlot(inventory, slot).length).toBeGreaterThanOrEqual(1);
    }
    const chosen = {} as Record<Slot, (typeof inventory)[number]>;
    for (const slot of SLOTS) {
      chosen[slot] = partsForSlot(inventory, slot)[0];
    }
    const bot: Bot = buildBot(hatched, chosen);
    // Postcondición: bot válido con los 4 slots correctos.
    for (const slot of SLOTS) {
      expect(bot.parts[slot].slot).toBe(slot);
    }
    expect(bot.nucleoId).toBe(hatched.id);

    // --- Paso 3: PELEAR (simulateBattle) contra un oponente real ---
    const opponent = makeOpponent(0xbad5eed, 'Rival-1');
    const config1 = battleConfig(bot, hatched, opponent.bot, opponent.nucleo, 0xabc123);
    // Guion del jugador: ataca la cabeza del rival con todo, repetidamente.
    const script: ScriptedInput[] = [];
    for (let tick = 0; tick < 4000; tick += 8) {
      script.push({ tick, input: { kind: 'attack', side: 'a', part: 'head', target: 'head' } });
      script.push({ tick, input: { kind: 'attack', side: 'a', part: 'leftArm', target: 'rightArm' } });
      script.push({ tick, input: { kind: 'attack', side: 'a', part: 'rightArm', target: 'head' } });
    }
    const result1 = simulateBattle(config1, { inputScript: script, aiSides: { a: false, b: true } });
    // Postcondición: la batalla produjo un resultado real (log con eventos).
    expect(result1.log.length).toBeGreaterThan(0);
    // El bot del jugador salió dañado (precondición útil para el paso de reparar).
    const playerTotalAfterFight = SLOTS.reduce((s, slot) => s + result1.finalHp.a[slot], 0);
    const playerTotalMax = SLOTS.reduce((s, slot) => s + bot.parts[slot].maxHp, 0);

    // --- Paso 4: GANAR PIEZA (rewardPartFromResult añade una pieza al inventario) ---
    const reward = rewardPartFromResult(result1);
    expect(reward.id).toBeTruthy();
    const invBefore = inventory.length;
    const invAfter = addPart(inventory, reward);
    // Postcondición: el inventario creció en 1 y contiene la pieza recompensa.
    expect(invAfter.length).toBe(invBefore + 1);
    expect(findPart(invAfter, reward.id)).toBeDefined();

    // --- Paso 5: REPARAR (crianza.repairBot restaura hp) ---
    // Construimos un bot "dañado" aplicando el finalHp de la pelea a sus piezas.
    let damagedBot: Bot = bot;
    for (const slot of SLOTS) {
      damagedBot = withPartHp(damagedBot, slot, result1.finalHp.a[slot]);
    }
    const repaired = repairBot(damagedBot);
    // Postcondición: cada pieza quedó a maxHp (reparación completa).
    for (const slot of SLOTS) {
      expect(repaired.parts[slot].hp).toBe(repaired.parts[slot].maxHp);
    }
    const repairedTotal = SLOTS.reduce((s, slot) => s + repaired.parts[slot].hp, 0);
    expect(repairedTotal).toBe(playerTotalMax);
    // Si la pelea causó algún daño, reparar realmente subió el HP.
    if (playerTotalAfterFight < playerTotalMax) {
      expect(repairedTotal).toBeGreaterThan(playerTotalAfterFight);
    }

    // --- Paso 6: PELEAR DE NUEVO (con el bot reparado) ---
    const opponent2 = makeOpponent(0x1234567, 'Rival-2');
    const config2 = battleConfig(repaired, hatched, opponent2.bot, opponent2.nucleo, 0xdef456);
    const result2 = simulateBattle(config2, { inputScript: script, aiSides: { a: false, b: true } });
    // Postcondición: la segunda pelea corrió y produjo su propio resultado.
    expect(result2.log.length).toBeGreaterThan(0);
    // Entró reparado: su HP inicial total era el máximo (no arrastró daño previo).
    expect(repairedTotal).toBe(playerTotalMax);
  });
});

// ---------------------------------------------------------------------------
// Criterio 6
// "Un fantasma guardado se re-pelea idéntico desde su seed."
// ---------------------------------------------------------------------------
describe('[DoD 6] Un fantasma guardado se re-pelea idéntico desde su seed', () => {
  const player = fighterFromSeed(0xfa11, 'Jugador');
  const ghost = SAMPLE_GHOSTS[0];

  const inputScript: ScriptedInput[] = [
    { tick: 0, input: { kind: 'attack', side: 'a', part: 'head', target: 'head' } },
    { tick: 0, input: { kind: 'attack', side: 'a', part: 'rightArm', target: 'rightArm' } },
    { tick: 300, input: { kind: 'attack', side: 'a', part: 'leftArm', target: 'leftArm' } },
  ];

  it('verifyGhostReplay confirma que el replay es idéntico con mismos inputs+seed', () => {
    const { result, identical } = verifyGhostReplay(player.bot, player.nucleo, ghost, inputScript);
    expect(identical).toBe(true);
    expect(result.seed).toBe(ghost.seed >>> 0);
    expect(result.log.length).toBeGreaterThan(0);
  });

  it('el replay sin inputs (IA pura del fantasma) también es determinista e idéntico', () => {
    const { identical } = verifyGhostReplay(player.bot, player.nucleo, ghost);
    expect(identical).toBe(true);
  });

  it('con inputs distintos el replay DIVERGE (el guion sí importa)', () => {
    const withInputs = verifyGhostReplay(player.bot, player.nucleo, ghost, inputScript).result;
    const passive = verifyGhostReplay(player.bot, player.nucleo, ghost, []).result;
    // Mismo fantasma y misma seed, pero inputs distintos ⇒ logs distintos.
    expect(passive.log).not.toEqual(withInputs.log);
  });

  it('dos fantasmas distintos (seeds distintas) divergen entre sí', () => {
    const g0 = SAMPLE_GHOSTS[0];
    const g1 = SAMPLE_GHOSTS[1];
    expect(g0.seed).not.toBe(g1.seed);
    const r0 = verifyGhostReplay(player.bot, player.nucleo, g0).result;
    const r1 = verifyGhostReplay(player.bot, player.nucleo, g1).result;
    expect(r1.log).not.toEqual(r0.log);
    expect(r1.finalHp).not.toEqual(r0.finalHp);
  });
});
