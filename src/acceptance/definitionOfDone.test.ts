// definitionOfDone.test.ts — SUITE DE ACEPTACIÓN del slice v1 de NÚCLEO.
//
// Valida 1:1 los 6 "Criterios de aceptación (Definition of Done)" del BUILD_SPEC,
// RE-ADAPTADOS al combate POR TURNOS v2 (ver docs/COMBAT_V2.md). Hay un `describe`
// por criterio. Se ejercitan SOLO las APIs públicas de los barrels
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
  type CombatInput,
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

/**
 * Construye un guion que, en CADA turno hasta `turns`, encola los ataques de las
 * piezas del lado 'a' contra `target`. El motor ignora los inputs cuyo lado no
 * sea el activo, así que esto garantiza que el jugador actúe en TODOS sus turnos
 * sin depender de la iniciativa. Determinista (sin reloj/RNG).
 */
function hammerScript(target: Slot, turns = 120): ScriptedInput[] {
  const out: ScriptedInput[] = [];
  const parts: Slot[] = ['head', 'leftArm', 'rightArm'];
  for (let tick = 0; tick < turns; tick += 1) {
    for (const slot of parts) {
      const input: CombatInput = { kind: 'ability', side: 'a', slot, target };
      out.push({ tick, input });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Criterio 1
// "Determinismo probado: mismo seed + mismos inputs ⇒ batalla idéntica."
// ---------------------------------------------------------------------------
describe('[DoD 1] Determinismo: mismo seed + mismos inputs ⇒ batalla idéntica', () => {
  const a = fighterFromSeed(0xa11ce, 'A');
  const b = fighterFromSeed(0xb0b, 'B');
  const cfg: BattleConfig = battleConfig(a.bot, a.nucleo, b.bot, b.nucleo, 0x1234abcd);

  const inputScript: ScriptedInput[] = [
    { tick: 0, input: { kind: 'ability', side: 'a', slot: 'head', target: 'head' } },
    { tick: 0, input: { kind: 'ability', side: 'a', slot: 'leftArm', target: 'rightArm' } },
    { tick: 2, input: { kind: 'ability', side: 'a', slot: 'rightArm', target: 'leftArm' } },
    { tick: 4, input: { kind: 'ability', side: 'a', slot: 'head', target: 'head' } },
  ];

  it('dos corridas con el MISMO (bots, seed, inputScript) producen un BattleResult idéntico (finalHp + log)', () => {
    const r1 = simulateBattle(cfg, { inputScript, aiSides: { a: false, b: true } });
    const r2 = simulateBattle(cfg, { inputScript, aiSides: { a: false, b: true } });

    expect(r2).toEqual(r1);
    expect(r2.finalHp).toEqual(r1.finalHp);
    expect(r2.log).toEqual(r1.log);
    expect(r2.winner).toBe(r1.winner);
    expect(r1.log.length).toBeGreaterThan(0);
  });

  it('seeds distintas divergen (el combate depende del RNG seedeado)', () => {
    const base = simulateBattle(cfg, { inputScript, aiSides: { a: false, b: true } });
    const other = simulateBattle(
      { ...cfg, seed: cfg.seed ^ 0xdeadbeef },
      { inputScript, aiSides: { a: false, b: true } },
    );
    expect(other.log).not.toEqual(base.log);
  });
});

// ---------------------------------------------------------------------------
// Criterio 2
// "Cabeza destruida termina la batalla; pieza rota no puede accionar."
// ---------------------------------------------------------------------------
describe('[DoD 2] Cabeza destruida termina la batalla; pieza rota no acciona', () => {
  it('destruir la cabeza del enemigo termina la batalla con ESE ganador', () => {
    const a = fighterFromSeed(0x5151, 'Atacante');
    const player: Nucleo = {
      ...a.nucleo,
      affinities: { shoot: 100, aim: 100, melee: 100, defense: 50 },
      energy: 100,
    };

    const b = fighterFromSeed(0x9999, 'Victima');
    // Cabeza enemiga frágil; además bajamos piernas para que su evasión no estorbe.
    let fragileEnemyBot = withPartHp(b.bot, 'head', 1, 1);
    fragileEnemyBot = withPartHp(fragileEnemyBot, 'legs', 1, 1);

    // El jugador martillea la cabeza enemiga en todos sus turnos.
    const inputScript = hammerScript('head', 150);

    const cfg = battleConfig(a.bot, player, fragileEnemyBot, b.nucleo, 0x0b0b0b);
    const result = simulateBattle(cfg, { inputScript, aiSides: { a: false, b: true } });

    expect(result.timedOut).toBe(false);
    expect(result.winner).toBe('a');
    expect(result.loser).toBe('b');
    expect(result.finalHp.b.head).toBe(0);
    const headBroken = result.log.find((e) => e.type === 'piece_broken' && e.side === 'b' && e.target === 'head');
    const defeat = result.log.find((e) => e.type === 'defeat' && e.side === 'b');
    expect(headBroken).toBeDefined();
    expect(defeat).toBeDefined();
  });

  it('una pieza con hp=0 no produce acción efectiva (deriveAction / deriveEffectiveStats)', () => {
    const nucleo = createNucleo(0x4242, 'Probeta');
    const bot = botFromSeed(nucleo, 0x4242, 'Probeta');

    const liveAction = deriveAction(bot.parts.leftArm, bot.parts.legs, nucleo.energy);
    expect(liveAction).toBeDefined();

    const brokenBot = withPartHp(bot, 'leftArm', 0);
    const brokenAction = deriveAction(brokenBot.parts.leftArm, brokenBot.parts.legs, nucleo.energy);
    expect(brokenAction).toBeUndefined();

    const stats = deriveEffectiveStats(brokenBot, nucleo);
    expect(stats.actions.leftArm).toBeUndefined();
    expect(stats.actions.head).toBeDefined();
    expect(stats.actions.rightArm).toBeDefined();
  });

  it('en batalla, un lado con los brazos rotos nunca usa la habilidad de esos brazos', () => {
    const a = fighterFromSeed(0x7777, 'Mocho');
    // El lado 'a' entra con ambos brazos rotos (hp=0), controlado por IA.
    let crippled: Bot = withPartHp(a.bot, 'leftArm', 0);
    crippled = withPartHp(crippled, 'rightArm', 0);

    const b = fighterFromSeed(0x8888, 'Rival');
    const cfg = battleConfig(crippled, a.nucleo, b.bot, b.nucleo, 0xc0ffee);
    const result = simulateBattle(cfg, { aiSides: { a: true, b: true }, maxTicks: 120 });

    const brokenArmEvents = result.log.filter(
      (e) =>
        e.side === 'a' &&
        (e.part === 'leftArm' || e.part === 'rightArm') &&
        (e.type === 'ability' || e.type === 'hit'),
    );
    expect(brokenArmEvents).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Criterio 3
// "`energy < 30` penaliza visiblemente (poder + ritmo) y alimentar lo restaura."
// En v2 la penalización de ritmo se re-expresa como −1 Cycle/turno (ver DoD 3b),
// pero los stats puros (poder + tiempos de diseño) siguen siendo el observable.
// ---------------------------------------------------------------------------
describe('[DoD 3] energy<30 penaliza poder/ritmo; alimentar restaura', () => {
  const nucleoFull = createNucleo(0x3333, 'Energico');
  const bot = botFromSeed(nucleoFull, 0x3333, 'Energico');

  it('con energía baja (<30): menor poder y mayor charge/cooldown (dato de diseño)', () => {
    const lowEnergy = withNucleoEnergy(nucleoFull, 10);
    const fullEnergy = withNucleoEnergy(nucleoFull, 100);
    expect(lowEnergy.energy).toBeLessThan(LOW_ENERGY_THRESHOLD);

    const lowStats = deriveEffectiveStats(bot, lowEnergy);
    const fullStats = deriveEffectiveStats(bot, fullEnergy);

    expect(lowStats.lowEnergy).toBe(true);
    expect(fullStats.lowEnergy).toBe(false);

    const low = lowStats.actions.head as EffectiveAction;
    const full = fullStats.actions.head as EffectiveAction;

    expect(low.power).toBeLessThan(full.power);
    expect(low.power).toBeCloseTo(full.power * energyPowerFactor(10), 5);
    expect(low.charge).toBeGreaterThan(full.charge);
    expect(low.cooldown).toBeGreaterThan(full.cooldown);
  });

  it('alimentar (crianza.feed) saca al núcleo de la penalización y restaura poder/ritmo', () => {
    const starving = withNucleoEnergy(nucleoFull, 10);
    const fed = feed(starving);

    expect(starving.energy).toBeLessThan(LOW_ENERGY_THRESHOLD);
    expect(fed.energy).toBeGreaterThanOrEqual(LOW_ENERGY_THRESHOLD);

    const starvingStats = deriveEffectiveStats(bot, starving);
    const fedStats = deriveEffectiveStats(bot, fed);

    expect(starvingStats.lowEnergy).toBe(true);
    expect(fedStats.lowEnergy).toBe(false);

    const before = starvingStats.actions.head as EffectiveAction;
    const after = fedStats.actions.head as EffectiveAction;

    expect(after.power).toBeGreaterThan(before.power);
    expect(after.charge).toBeLessThan(before.charge);
    expect(after.cooldown).toBeLessThan(before.cooldown);

    const full = deriveEffectiveStats(bot, withNucleoEnergy(nucleoFull, 100)).actions.head as EffectiveAction;
    expect(after.power).toBeCloseTo(full.power, 5);
    expect(after.charge).toBeCloseTo(full.charge, 5);
  });

  it('la penalización es TEMPORAL y recuperable: decaimiento la provoca, alimentar la revierte', () => {
    const start = withNucleoEnergy(nucleoFull, 32);
    const now = 10 * 3_600_000;
    const decayed = applyEnergyDecay(start, 0, now);
    expect(decayed.energy).toBeLessThan(LOW_ENERGY_THRESHOLD);
    expect(deriveEffectiveStats(bot, decayed).lowEnergy).toBe(true);

    const restored = feed(feed(decayed));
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
    expect(trained.energy).toBeLessThan(base.energy);
  });

  it('subir la afinidad del tipo sube el daño de ESE tipo (computeDamage)', () => {
    const base = createNucleo(0x4004, 'Aprendiz');
    let trained = base;
    for (let i = 0; i < 6; i += 1) trained = train(trained, 'melee');
    expect(trained.affinities.melee).toBeGreaterThan(base.affinities.melee);

    const bot = botFromSeed(base, 0x4004, 'Aprendiz');
    const baseStats = deriveEffectiveStats(bot, withNucleoEnergy(base, 100));
    const trainedStats = deriveEffectiveStats(bot, withNucleoEnergy(trained, 100));

    const meleeAction = baseStats.actions.rightArm as EffectiveAction;
    expect(meleeAction.type).toBe('melee');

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

    const aimAction = baseStats.actions.head as EffectiveAction;
    expect(aimAction.type).toBe('aim');

    const aimBase = computeDamage(aimAction, baseStats.affinities, false);
    const aimTrained = computeDamage(aimAction, trainedStats.affinities, false);
    expect(aimTrained).toBe(aimBase);
  });

  it('el efecto se propaga al desenlace: un atacante melee entrenado pega más fuerte en batalla', () => {
    const attackerNucleoBase = withNucleoAffinity(createNucleo(0x4444, 'Bruto'), 'melee', 20);
    const attackerNucleoTrained = withNucleoAffinity(attackerNucleoBase, 'melee', 95);
    const attackerBot = botFromSeed(attackerNucleoBase, 0x4444, 'Bruto');

    const defender = fighterFromSeed(0x5555, 'Blanco');
    // Cabeza inrompible dentro de la ventana: absorbe y acumula el daño sin cap.
    const TANK_HP = 100_000;
    const tankyDefender = withPartHp(defender.bot, 'head', TANK_HP, TANK_HP);

    // El atacante martillea la cabeza tanque SOLO con el brazo melee, cada turno.
    const inputScript: ScriptedInput[] = [];
    for (let tick = 0; tick < 150; tick += 1) {
      inputScript.push({ tick, input: { kind: 'ability', side: 'a', slot: 'rightArm', target: 'head' } });
    }
    const opts = { inputScript, aiSides: { a: false, b: false } as const, maxTicks: 160 };

    const weak = simulateBattle(
      battleConfig(attackerBot, attackerNucleoBase, tankyDefender, defender.nucleo, 0xfeed01),
      opts,
    );
    const strong = simulateBattle(
      battleConfig(attackerBot, attackerNucleoTrained, tankyDefender, defender.nucleo, 0xfeed01),
      opts,
    );

    const damageToHead = (finalHeadHp: number) => TANK_HP - finalHeadHp;
    expect(damageToHead(strong.finalHp.b.head)).toBeGreaterThan(damageToHead(weak.finalHp.b.head));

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

    const egg = createNucleo(seed, 'Heroe');
    expect(egg.stage).toBe('egg');
    const hatched = skipHatch(egg);
    expect(hatched.stage).toBe('hatched');

    const inventory = seedStarterInventory(seed);
    for (const slot of SLOTS) {
      expect(partsForSlot(inventory, slot).length).toBeGreaterThanOrEqual(1);
    }
    const chosen = {} as Record<Slot, (typeof inventory)[number]>;
    for (const slot of SLOTS) {
      chosen[slot] = partsForSlot(inventory, slot)[0];
    }
    const bot: Bot = buildBot(hatched, chosen);
    for (const slot of SLOTS) {
      expect(bot.parts[slot].slot).toBe(slot);
    }
    expect(bot.nucleoId).toBe(hatched.id);

    const opponent = makeOpponent(0xbad5eed, 'Rival-1');
    const config1 = battleConfig(bot, hatched, opponent.bot, opponent.nucleo, 0xabc123);
    const script = hammerScript('head', 160);
    const result1 = simulateBattle(config1, { inputScript: script, aiSides: { a: false, b: true } });
    expect(result1.log.length).toBeGreaterThan(0);
    const playerTotalAfterFight = SLOTS.reduce((s, slot) => s + result1.finalHp.a[slot], 0);
    const playerTotalMax = SLOTS.reduce((s, slot) => s + bot.parts[slot].maxHp, 0);

    const reward = rewardPartFromResult(result1);
    expect(reward.id).toBeTruthy();
    const invBefore = inventory.length;
    const invAfter = addPart(inventory, reward);
    expect(invAfter.length).toBe(invBefore + 1);
    expect(findPart(invAfter, reward.id)).toBeDefined();

    let damagedBot: Bot = bot;
    for (const slot of SLOTS) {
      damagedBot = withPartHp(damagedBot, slot, result1.finalHp.a[slot]);
    }
    const repaired = repairBot(damagedBot);
    for (const slot of SLOTS) {
      expect(repaired.parts[slot].hp).toBe(repaired.parts[slot].maxHp);
    }
    const repairedTotal = SLOTS.reduce((s, slot) => s + repaired.parts[slot].hp, 0);
    expect(repairedTotal).toBe(playerTotalMax);
    if (playerTotalAfterFight < playerTotalMax) {
      expect(repairedTotal).toBeGreaterThan(playerTotalAfterFight);
    }

    const opponent2 = makeOpponent(0x1234567, 'Rival-2');
    const config2 = battleConfig(repaired, hatched, opponent2.bot, opponent2.nucleo, 0xdef456);
    const result2 = simulateBattle(config2, { inputScript: script, aiSides: { a: false, b: true } });
    expect(result2.log.length).toBeGreaterThan(0);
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
    { tick: 0, input: { kind: 'ability', side: 'a', slot: 'head', target: 'head' } },
    { tick: 0, input: { kind: 'ability', side: 'a', slot: 'rightArm', target: 'rightArm' } },
    { tick: 2, input: { kind: 'ability', side: 'a', slot: 'leftArm', target: 'leftArm' } },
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
