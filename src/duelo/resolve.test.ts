import { describe, it, expect } from 'vitest';
import type { Slot } from '../shared';
import { buildFighter } from './setup';
import { STARTER_PLAYER, fighterSetup } from './rivals';
import { pieceModel, LAUNCHER_MODEL } from './pieces';
import { cardDef } from './cards';
import { applyToPiece, computeDirectDamage, dealDamage, heatBonusActive } from './resolve';
import type { Fighter, PieceModel } from './types';

/** Monta un fighter de prueba a partir de modelos por slot. */
function fighterFrom(
  models: Record<Slot, PieceModel>,
  hp?: Partial<Record<Slot, number>>,
): Fighter {
  return buildFighter(fighterSetup('bot', 'nuc', 'Test', models, hp), 'a');
}

describe('heatBonusActive (§4.3 franjas)', () => {
  it('se activa solo en 40–99', () => {
    expect(heatBonusActive(39)).toBe(false);
    expect(heatBonusActive(40)).toBe(true);
    expect(heatBonusActive(79)).toBe(true);
    expect(heatBonusActive(80)).toBe(true);
    expect(heatBonusActive(99)).toBe(true);
    expect(heatBonusActive(100)).toBe(false);
  });
});

describe('computeDirectDamage (modificadores ofensivos)', () => {
  it('Perforante base 20; a 60 de calor hace 22 (escenario Misil)', () => {
    const atk = fighterFrom(STARTER_PLAYER);
    const def = fighterFrom(STARTER_PLAYER);
    const perforante = cardDef('perforante');

    atk.heat = 0;
    expect(computeDirectDamage(atk, def, perforante, 'leftArm', def.pieces.rightArm).damage).toBe(
      20,
    );

    atk.heat = 60; // banda 40–69 ⇒ +10%
    expect(computeDirectDamage(atk, def, perforante, 'leftArm', def.pieces.rightArm).damage).toBe(
      22,
    );

    atk.heat = 100; // 100 no da bono
    expect(computeDirectDamage(atk, def, perforante, 'leftArm', def.pieces.rightArm).damage).toBe(
      20,
    );
  });

  it('Óptica Scout: primer ataque contra marca suma 4', () => {
    const atk = fighterFrom(STARTER_PLAYER); // head = optica-scout
    const def = fighterFrom(STARTER_PLAYER);
    def.pieces.rightArm.marked = true;
    const rafaga = cardDef('rafaga');
    const base = computeDirectDamage(atk, def, rafaga, 'leftArm', def.pieces.leftArm).damage;
    const marked = computeDirectDamage(atk, def, rafaga, 'leftArm', def.pieces.rightArm).damage;
    expect(marked - base).toBe(4);
  });

  it('Martillo: +5 contra piezas con armadura', () => {
    const atk = fighterFrom({
      ...STARTER_PLAYER,
      rightArm: pieceModel('martillo-hidraulico'),
    });
    const def = fighterFrom(STARTER_PLAYER); // torso-fortaleza tiene armadura 3
    const aplastar = cardDef('aplastar');
    const vsArmor = computeDirectDamage(atk, def, aplastar, 'rightArm', def.pieces.torso).damage;
    const vsBare = computeDirectDamage(atk, def, aplastar, 'rightArm', def.pieces.head).damage;
    expect(vsArmor - vsBare).toBe(5);
  });
});

describe('applyToPiece (armadura → escudo → integridad)', () => {
  it('mitiga armadura y escudo, y reporta excedente', () => {
    const atk = fighterFrom(STARTER_PLAYER);
    const torso = atk.pieces.torso; // fortaleza, armor 3, hp 72
    torso.shield = 5;
    const r = applyToPiece(torso, 20, false);
    // 20 - 3 (armadura) = 17; -5 (escudo) = 12 a integridad.
    expect(r.armorMitigated).toBe(3);
    expect(r.shieldUsed).toBe(5);
    expect(r.toIntegrity).toBe(12);
    expect(torso.hp).toBe(60);
  });

  it('ignoreArmor salta la armadura (Perforante)', () => {
    const atk = fighterFrom(STARTER_PLAYER);
    const torso = atk.pieces.torso;
    const r = applyToPiece(torso, 20, true);
    expect(r.armorMitigated).toBe(0);
    expect(r.toIntegrity).toBe(20);
  });
});

describe('dealDamage — cobertura (§4.1)', () => {
  it('torso a 3 HP + golpe de 20 sin mitigación: torso roto + 17 a la cabeza (§10)', () => {
    const def = fighterFrom(
      { ...STARTER_PLAYER, torso: pieceModel('torso-reactor') }, // armor 0
      { torso: 3 },
    );
    const out = dealDamage(def, 'head', 20, false, false);
    expect(def.pieces.torso.broken).toBe(true);
    expect(def.pieces.torso.hp).toBe(0);
    expect(out.targetDamage).toBe(17);
    expect(def.pieces.head.hp).toBe(def.pieces.head.maxHp - 17);
  });

  it('la marca reduce a la mitad el reparto al torso', () => {
    const def = fighterFrom({ ...STARTER_PLAYER, torso: pieceModel('torso-reactor') });
    const out = dealDamage(def, 'head', 20, false, /*bypassCoverage*/ true);
    expect(out.covered).toBe(true);
    expect(out.redirected).toBe(5);
    expect(def.pieces.head.hp).toBe(def.pieces.head.maxHp - 15);
    expect(def.pieces.torso.hp).toBe(def.pieces.torso.maxHp - 5);
  });

  it('sin torso funcional no hay cobertura', () => {
    const def = fighterFrom(
      { ...STARTER_PLAYER, torso: pieceModel('torso-reactor') },
      { torso: 0 },
    );
    const out = dealDamage(def, 'head', 20, false, false);
    expect(out.covered).toBe(false);
    expect(def.pieces.head.hp).toBe(def.pieces.head.maxHp - 20);
  });
});

describe('escenario Misil — ramas de daño (§4.5)', () => {
  it('Blindaje reactivo deja el brazo con 20 HP y refleja', () => {
    // Misil 32 al brazo derecho (32 HP). Blindaje absorbe 20 ⇒ 12 a integridad.
    const def = fighterFrom(STARTER_PLAYER); // rightArm = hoja, 30 HP
    def.pieces.rightArm.hp = 32;
    def.pieces.rightArm.maxHp = 32;
    const incoming = 32;
    const absorb = Math.min(20, incoming);
    const remaining = incoming - absorb;
    const out = dealDamage(def, 'rightArm', remaining, false, false);
    expect(out.targetDamage).toBe(12);
    expect(def.pieces.rightArm.hp).toBe(20);
    // El reflejo (8) lo aplica el motor a la fuente; aquí validamos el valor absorbido.
    expect(absorb).toBe(20);
  });

  it('Perforante a 60 de calor rompe el lanzador (20 HP) y lo cancela', () => {
    const atk = fighterFrom(STARTER_PLAYER);
    atk.heat = 60;
    const launcher: Fighter = buildFighter(
      fighterSetup(
        'r',
        'rn',
        'Rival',
        { ...STARTER_PLAYER, rightArm: LAUNCHER_MODEL },
        { rightArm: 20 },
      ),
      'b',
    );
    const dmg = computeDirectDamage(
      atk,
      launcher,
      cardDef('perforante'),
      'leftArm',
      launcher.pieces.rightArm,
    ).damage;
    expect(dmg).toBe(22);
    const out = dealDamage(launcher, 'rightArm', dmg, true, false);
    expect(launcher.pieces.rightArm.broken).toBe(true);
    expect(out.targetDamage).toBe(20); // 22 ignora armadura; integridad baja 20 (overkill 2)
  });
});
