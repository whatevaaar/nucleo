import { it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PIECE_MODELS } from '../duelo';
import { Riko } from './Riko';
import { DEFAULT_LOADOUT } from './gameState';
it.each(['leftArm', 'rightArm'] as const)('cada arma cambia la silueta en %s', (slot) => {
  const arms = PIECE_MODELS.filter((m) => m.kind === 'arm');
  function render(id: string, broken: boolean) {
    return renderToStaticMarkup(
      <Riko
        parts={{ ...DEFAULT_LOADOUT, [slot]: id }}
        seed={1}
        name="Riko"
        damage={broken ? [slot] : []}
      />,
    );
  }
  expect(new Set(arms.map((m) => render(m.id, false))).size).toBe(arms.length);
  expect(new Set(arms.map((m) => render(m.id, true))).size).toBe(1);
});

it('varía la silueta inicial sin depender del color ni del nombre', () => {
  const silhouettes = new Set<string>();
  for (let seed = 0; seed < 64; seed++) {
    const svg = renderToStaticMarkup(<Riko parts={DEFAULT_LOADOUT} seed={seed} name="Luz" />);
    expect(svg).not.toMatch(/<path(?![^>]*fill=)[^>]* d=/);
    silhouettes.add(svg.replace(/fill="[^"]*"/g, ''));
  }
  expect(silhouettes.size).toBeGreaterThan(50);
});

it('conserva el chasis al volver a montar y mantiene el aspecto del rival', () => {
  function render(seed: number, enemy = false) {
    return renderToStaticMarkup(
      <Riko parts={DEFAULT_LOADOUT} seed={seed} enemy={enemy} name="Luz" />,
    );
  }
  const first = render(5);
  expect(render(24)).not.toBe(first);
  expect(render(5)).toBe(first);
  expect(render(5, true)).toBe(render(24, true));
});

it('Remache conserva su paleta en la final y se distingue de Yunque', () => {
  const draw = (rivalId: string) => renderToStaticMarkup(
    <Riko parts={DEFAULT_LOADOUT} seed={0} name="" enemy rivalId={rivalId} />,
  );
  expect(draw('liga-remache')).toBe(draw('liga-final'));
  expect(draw('liga-remache')).not.toBe(draw('liga-yunque'));
  expect(draw('liga-yunque')).not.toBe(draw('puno-de-hierro'));
});

import { frames, assemble, modules } from '../duelo/frames';
import { plates } from './frameArt';
it('cada chasis tiene píxeles propios, dentro de la paleta y con armas desmontables', () => {
  for (const m of modules) expect(plates[m.id]).toMatch(/^[.#bscwyortd\n]+$/);
  const shapes = frames.map(frame => {
    const body = assemble(frame);
    const svg = renderToStaticMarkup(<Riko parts={body} seed={7} name="Sol" damage={['leftArm']} />);
    expect(svg).not.toContain('data-slot="leftArm"');
    expect(svg).toContain('data-slot="rightArm"');
    return svg.replace(/fill="[^"]*"/g,'');
  });
  expect(new Set(shapes).size).toBe(4);
});

it('keeps a visible mechanical frame connecting a broken torso and dims the destroyed head', () => {
  for (const frame of frames) {
    const parts = assemble(frame);
    const intact = renderToStaticMarkup(<Riko parts={parts} seed={7} name="Sol" />);
    const broken = renderToStaticMarkup(<Riko parts={parts} seed={7} name="Sol" damage={['torso', 'head']} />);
    expect(intact).not.toContain('data-exposed-frame');
    expect(broken).toContain('data-exposed-frame="true"');
    expect(broken).toMatch(/data-slot="head"[^>]* data-damaged="true"/);
    expect(broken).toMatch(/data-slot="torso"[^>]* data-damaged="true"/);
  }
});
