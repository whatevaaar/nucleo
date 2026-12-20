import { signatureDamage } from './signatures';
// duelo/resolve.ts — RESOLUTOR de daño y efectos (NUCLEO_PLAN §4.2).
//
// Orden de daño: base → modificadores ofensivos → reacción → reparto por cobertura
// → armadura de cada destino → escudo → integridad → roturas → efectos derivados.
// Redondea hacia abajo salvo indicación. Ninguna integridad baja de cero. Un
// impacto reflejado no vuelve a reflejarse. El MISMO resolutor sirve para
// previsualizar y ejecutar: el motor le pasa una COPIA del estado (ver engine).
//
// Estas funciones MUTAN los Fighter/DuelPiece que reciben: el motor garantiza que
// trabaja sobre clones (preview) o sobre el estado real (ejecución). Puro respecto
// al exterior: no toca reloj/DOM/IO.

import type { CardDef, CardEffect, DuelPiece, Fighter } from './types';
import type { Slot } from '../shared';
import { cardDef } from './cards';

/** Banda de calor con bono ofensivo (por tramos directo): 40–99. */
export function heatBonusActive(heat: number): boolean {
  return heat >= 40 && heat <= 99;
}

/** ¿La pieza puede cubrir (torso vivo y funcional)? */
function torsoCovers(defender: Fighter): boolean {
  const torso = defender.pieces.torso;
  return !!torso && !torso.broken && torso.hp > 0;
}

/**
 * Daño directo tras MODIFICADORES OFENSIVOS: bonos planos de pasivas + bono de
 * calor (por tramos). `sourceSlot` identifica la pieza fuente (para pasivas por-pieza).
 * Muta `attacker` solo para consumir banderas de pasiva (bladeBonusReady) y
 * contar ataques; el calor extra de pasivas se devuelve aparte (lo aplica el motor).
 */
export function computeDirectDamage(
  attacker: Fighter,
  defender: Fighter,
  card: CardDef,
  sourceSlot: Slot | 'core',
  targetPiece: DuelPiece | undefined,
): { damage: number; extraSelfHeat: number; extraRivalHeat: number; hardware: ReturnType<typeof signatureDamage> } {
  const eff = card.effect;
  if (!eff || eff.damage == null) {
    return { damage: 0, extraSelfHeat: 0, extraRivalHeat: 0, hardware: [] };
  }

  let dmg = eff.damage;
  let extraSelfHeat = 0;
  let extraRivalHeat = 0;

  // Rama condicional de la carta (Combustión ≥50 calor rival; Emboscar tras movilidad).
  if (eff.conditional) {
    const c = eff.conditional;
    const ok =
      c.when === 'rivalHeatAtLeast'
        ? defender.heat >= (c.threshold ?? 0)
        : c.when === 'selfMobilityUsed'
          ? attacker.mobilityUsedThisRound
          : false;
    if (ok && c.bonus.damage != null) dmg = c.bonus.damage;
  }

  // --- Pasivas ofensivas por pieza fuente (bonos planos) ---
  const source = sourceSlot !== 'core' ? attacker.pieces[sourceSlot] : undefined;
  const headPassive = attacker.pieces.head?.passive;

  const hardware = signatureDamage(attacker,source?.passive,!!source && !source.disabledTtl && !source.broken);
  dmg += hardware.reduce((sum,b)=>sum+b.damage,0);
  // Óptica Scout: primer ataque contra marca suma 4 (la cabeza debe estar viva).
  if (headPassive === 'scout-mark-bonus' && !attacker.pieces.head.broken && targetPiece?.marked) {
    dmg += 4;
  }
  // Visor de guerra: primer ataque de cada ronda +2 daño (+5 calor, lo añade abajo).
  if (
    headPassive === 'warhead-first-strike' &&
    !attacker.pieces.head.broken &&
    attacker.attacksThisRound === 0
  ) {
    dmg += 2;
    extraSelfHeat += 5;
  }
  // Blaster MkI: segundo ataque DEL BRAZO en la ronda suma 4.
  if (
    source?.passive === 'blaster-second-shot' &&
    (sourceSlot === 'leftArm' || sourceSlot === 'rightArm')
  ) {
    if (attacker.armAttacks[sourceSlot] === 1) dmg += 4;
  }
  // Hoja: tras esquivar, el próximo Corte del duelo suma 5 (sin acumular).
  if (card.id === 'corte' && attacker.bladeBonusReady) {
    dmg += 5;
    attacker.bladeBonusReady = false;
  }
  // Martillo: +5 contra piezas con armadura.
  if (source?.passive === 'hammer-vs-armor' && targetPiece && targetPiece.armor > 0) {
    dmg += 5;
  }
  // Lanzallamas: Incinerar añade 5 de calor extra al rival.
  if (source?.passive === 'flamer-extra-heat' && card.id === 'incinerar') {
    extraRivalHeat += 5;
  }
  // Orugas: Embestir genera 5 de calor extra propio.
  if (source?.passive === 'tracks-armor-charge' && card.id === 'embestir') {
    extraSelfHeat += 5;
  }

  // --- Bono de calor: por tramos directo, redondeo hacia abajo. Usa el calor PREVIO. ---
  if (heatBonusActive(attacker.heat)) {
    dmg = Math.floor((dmg * (attacker.heat >= 90 ? 140 : attacker.heat >= 70 ? 125 : 110)) / 100);
  }

  return { damage: Math.max(0, dmg), extraSelfHeat, extraRivalHeat, hardware };
}

/** Resultado de aplicar un monto a una pieza (tras armadura+escudo). */
interface PieceApply {
  /** Daño efectivamente restado a la integridad. */
  toIntegrity: number;
  /** Excedente que la pieza no pudo absorber (sobra sobre su HP). */
  excess: number;
  /** true si la pieza se rompió con este golpe. */
  brokeNow: boolean;
  /** Escudo consumido. */
  shieldUsed: number;
  /** Armadura mitigada. */
  armorMitigated: number;
}

/**
 * Aplica `amount` a UNA pieza: armadura (salvo ignoreArmor) → escudo → integridad.
 * Devuelve el excedente (lo que sobrepasa el HP). Muta la pieza. No reflejado aquí.
 */
export function applyToPiece(piece: DuelPiece, amount: number, ignoreArmor: boolean): PieceApply {
  if (amount <= 0 || piece.broken) {
    return { toIntegrity: 0, excess: 0, brokeNow: false, shieldUsed: 0, armorMitigated: 0 };
  }
  const armorMitigated = ignoreArmor ? 0 : Math.min(piece.armor, amount);
  let remaining = amount - armorMitigated;

  const shieldUsed = Math.min(piece.shield, remaining);
  piece.shield -= shieldUsed;
  remaining -= shieldUsed;

  const toIntegrity = Math.min(piece.hp, remaining);
  const excess = remaining - toIntegrity;
  piece.hp -= toIntegrity;
  const brokeNow = piece.hp <= 0 && !piece.broken;
  if (piece.hp <= 0) {
    piece.hp = 0;
    piece.broken = true;
  }
  return { toIntegrity, excess, brokeNow, shieldUsed, armorMitigated };
}

/** Resultado de un golpe completo (con cobertura). */
export interface HitOutcome {
  /** Daño que acabó en la integridad del objetivo primario. */
  targetDamage: number;
  /** Daño redirigido al torso por cobertura (0 si no aplicó). */
  redirected: number;
  /** Slots que se rompieron por este golpe. */
  broken: Slot[];
  /** true si la cobertura actuó. */
  covered: boolean;
}

/**
 * Reparte `amount` sobre el `target` del `defender` aplicando COBERTURA cuando el
 * objetivo es la cabeza y el torso funciona (la marca reduce el reparto). Redirige
 * ceil(amount/2) al torso; el excedente que el torso no absorba vuelve a la cabeza.
 * `bypassCoverage` = la marca reduce la cobertura esta vez (se consume fuera).
 * Muta las piezas del defender. Devuelve el desglose para el log/preview.
 */
export function dealDamage(
  defender: Fighter,
  target: Slot,
  amount: number,
  ignoreArmor: boolean,
  bypassCoverage: boolean,
): HitOutcome {
  const broken: Slot[] = [];
  const targetPiece = defender.pieces[target];
  if (!targetPiece || amount <= 0) {
    return { targetDamage: 0, redirected: 0, broken, covered: false };
  }

  const coverageApplies = target === 'head' && torsoCovers(defender);

  if (!coverageApplies) {
    const r = applyToPiece(targetPiece, amount, ignoreArmor);
    if (r.brokeNow) broken.push(target);
    return { targetDamage: r.toIntegrity, redirected: 0, broken, covered: false };
  }

  // Cobertura: la mitad (hacia arriba) va al torso; el resto a la cabeza.
  const torso = defender.pieces.torso;
  const torsoShare = Math.ceil(amount / (bypassCoverage ? 4 : 2));
  let headBound = amount - torsoShare;

  const tr = applyToPiece(torso, torsoShare, ignoreArmor);
  if (tr.brokeNow) broken.push('torso');
  // El excedente que el torso no absorbió vuelve a la cabeza.
  headBound += tr.excess;

  const hr = applyToPiece(targetPiece, headBound, ignoreArmor);
  if (hr.brokeNow) broken.push('head');

  return {
    targetDamage: hr.toIntegrity,
    redirected: tr.toIntegrity,
    broken,
    covered: true,
  };
}

/** Aplica daño reflejado a una pieza fuente SIN re-reflejar (impacto plano). */
export function reflectToSource(source: DuelPiece | undefined, amount: number): boolean {
  if (!source || amount <= 0 || source.broken) return false;
  const r = applyToPiece(source, amount, false);
  return r.brokeNow;
}

/** Fija el calor de un lado, sin bajar de 0 (el tope 100 lo gestiona el motor). */
export function addHeat(fighter: Fighter, delta: number): void {
  fighter.heat = Math.max(0, fighter.heat + delta);
}

/**
 * Aplica los efectos NO-DAÑO de una carta de acción (escudo, calor, energía,
 * marca, inmovilizar, desactivar, robar/descartar). El daño se resuelve aparte
 * (dealDamage), porque necesita cobertura/reacción. Muta attacker/defender.
 * `chosenTarget` = pieza elegida (para escudo 'chosen'/marca/desactivar).
 * Devuelve efectos de robo/descarte para que el motor mueva cartas de zona.
 */
export interface NonDamageOutcome {
  draw: number;
  discard: number;
  marked?: Slot;
  immobilized: boolean;
  disabled?: Slot;
}

export function applyNonDamage(
  attacker: Fighter,
  defender: Fighter,
  effect: CardEffect,
  chosenTarget: Slot | undefined,
): NonDamageOutcome {
  const out: NonDamageOutcome = { draw: 0, discard: 0, immobilized: false };

  if (effect.selfHeat) addHeat(attacker, effect.selfHeat);
  if (effect.selfCool) addHeat(attacker, -effect.selfCool);
  if (effect.rivalHeat) addHeat(defender, effect.rivalHeat);
  if (effect.rivalCool) addHeat(defender, -effect.rivalCool);
  if (effect.energyGain) attacker.energy += effect.energyGain;

  if (effect.shield) {
    const slot: Slot = effect.shield.target === 'head' ? 'head' : (chosenTarget ?? 'head');
    const piece = attacker.pieces[slot];
    if (piece && !piece.broken) piece.shield += effect.shield.amount;
  }

  if (effect.mark && chosenTarget) {
    const piece = defender.pieces[chosenTarget];
    if (piece && !piece.broken) {
      piece.marked = true;
      // Dura hasta el final de la ronda SIGUIENTE (2 cierres de ronda).
      piece.markTtl = 2;
      out.marked = chosenTarget;
    }
  }

  if (effect.immobilize) {
    // Arácnidas ignora la primera inmovilización del duelo.
    if (!defender.immobilizeIgnoredUsed && hasPassive(defender, 'spider-ignore-immobilize')) {
      defender.immobilizeIgnoredUsed = true;
    } else {
      defender.immobilized = true;
      out.immobilized = true;
    }
  }

  if (effect.disableComponent && chosenTarget) {
    const piece = defender.pieces[chosenTarget];
    if (piece && !piece.broken && piece.disabledTtl === 0) {
      // Esta ronda y la próxima (2). No renovar mientras esté activo lo gestiona el guard.
      piece.disabledTtl = 2;
      out.disabled = chosenTarget;
    }
  }

  if (effect.draw) out.draw = effect.draw;
  if (effect.discard) out.discard = effect.discard;

  return out;
}

/** ¿Algún slot vivo del fighter tiene la pasiva dada? */
export function hasPassive(fighter: Fighter, passive: DuelPiece['passive']): boolean {
  return Object.values(fighter.pieces).some((p) => p.passive === passive && !p.broken && !p.disabledTtl);
}

/** Helper: la definición de carta por id (re-export cómodo para el motor). */
export { cardDef };
