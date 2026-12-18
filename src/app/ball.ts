import { habit, initialLife, type Side } from './companion';
import type { Nucleo } from '../shared';
export function ready(robot = 50) {
  return {
    travel: 0,
    impact: 0,
    x: 50,
    y: 87,
    vx: 0,
    vy: 0,
    robot,
    side: 'center' as Side,
    phase: 'ready' as 'ready' | 'flight' | 'return' | 'miss',
    elapsed: 0,
  };
}
export type Ball = ReturnType<typeof ready>;
export function launch(robot: number, dx: number, dy: number): Ball {
  return {
    ...ready(robot),
    phase: 'flight',
    vx: Math.max(-135, Math.min(135, dx * 2)),
    vy: -Math.max(104, Math.min(142, Math.abs(dy) * 2.1)),
  };
}
// Coordinates in hundredths of court dimensions. Step at most 1/120 s.
export function step(b: Ball, n: Nucleo, dt: number) {
  const l = n.life ?? initialLife;
  b.elapsed += dt;
  b.impact = Math.max(0, b.impact - dt);
  if (b.phase === 'ready') {
    b.robot +=
      Math.sign(50 + habit(l) * 21 - b.robot) *
      Math.min(30 * dt, Math.abs(50 + habit(l) * 21 - b.robot));
    return;
  }
  if (b.phase === 'return' || b.phase === 'miss') {
    const t = Math.min(1, b.elapsed / 0.72);
    b.x += (50 - b.x) * Math.min(1, dt / (0.72 - b.elapsed + dt) || 1);
    b.y = b.phase === 'return' ? 44 + 43 * t - 28 * Math.sin(Math.PI * t) : 94 - 7 * t;
    if (t >= 1) Object.assign(b, ready(b.robot));
    return;
  }
  b.travel += Math.hypot(b.vx, b.vy) * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.vy += 166 * dt;
  if (b.x < 4 || b.x > 96) {
    b.side = b.x < 4 ? 'left' : 'right';
    b.x = b.x < 4 ? 8 - b.x : 192 - b.x;
    b.impact = 0.09;
    b.vx *= -0.94;
  }
  const speed =
    { Oso: 43, Gato: 55, Abeja: 60 }[n.medal ?? 'Oso'] + Math.min(25, l.catches * 2) + l.misses * 9;
  const lead = Math.min(0.2, 0.045 + l.catches * 0.015);
  const delta = b.x + b.vx * lead - b.robot;
  b.robot = Math.max(
    12,
    Math.min(88, b.robot + Math.sign(delta) * Math.min(speed * dt, Math.abs(delta))),
  );
  if (b.vy > 0 && b.y >= 44 && b.y < 58 && Math.abs(b.robot - b.x) < 10 + l.misses * 2) {
    b.phase = 'return';
    b.elapsed = 0;
    return 'catch';
  }
  if (b.y > 94) {
    b.phase = 'miss';
    b.elapsed = 0;
    return 'miss';
  }
}
