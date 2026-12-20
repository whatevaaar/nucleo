// Keep the model's fractional charge for regeneration; only round the display.
export function energyPercent(energy: number): number {
  return Math.max(0, Math.min(100, Math.floor(energy)));
}
