import { useRef } from 'react';

// Canvas vacío para la pantalla de Combate.
// Sprint 0: solo se monta el <canvas>. Sin loop, sin render, sin sim.
// En un sprint posterior aquí se conecta render/ (que lee el estado del motor combate/).
export function CombatCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  return (
    <canvas
      ref={canvasRef}
      className="combat-canvas"
      width={360}
      height={640}
      aria-label="Campo de combate (vacío en Sprint 0)"
    />
  );
}
