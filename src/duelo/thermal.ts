import type { Fighter } from './types';

export function tracksHeat(attacker: Fighter, defender: Fighter) {
  const legs = attacker.pieces.legs;
  return defender.heat >= 30 && !legs.broken && legs.disabledTtl === 0;
}
