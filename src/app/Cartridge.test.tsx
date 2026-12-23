import { it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CARDS } from '../duelo';
import { Cartridge, category, stats, expression } from './Cartridge';
import { animals } from './medals';
import { ownerOfMedalCard } from '../duelo/medalCards';
import { programs } from '../duelo/programs';
it('muestra coste, arte y acción para todo el catálogo, incluso los programas especiales', () => {
  for (const d of Object.values(CARDS)) {
    const html = renderToStaticMarkup(<Cartridge id={d.id} />);
    expect(html).toContain(d.name);
    expect(html).toContain('px-card');
    expect(html).toContain(d.cost + ' de energía');
    expect(stats(d.id)[0], d.id).toBeTruthy();
    expect(stats(d.id)).not.toContain('Programa');
    expect(html.includes('Se exilia')).toBe(!!d.exhaust);
  }
});
it('distingue reacción, defensa, respaldo, ataque y apoyo', () => {
  expect(['esquivar', 'guardia', 'enfriar', 'corte', 'analizar'].map(category)).toEqual([
    'Reacción',
    'Defensa',
    'Núcleo',
    'Ataque',
    'Apoyo',
  ]);
  expect(stats('inyeccion')).toEqual(['Daño 12', '+30 calor']);
  expect(stats('piston')).toEqual(['Daño 8+', '+3 / 20 calor']);
  expect(stats('ignicion')).toEqual(['Daño 24','Penetra ≥90']);
  expect(stats('disipador')).toEqual(['−25 calor','Roba 1']);
  expect(stats('arranque')).toEqual(['+35 calor', 'Roba 1']);
  expect(stats('latido')[0]).toBe('60% calor');
  expect(stats('analizar')).toEqual(['Roba 2', 'Descarta 1']);
});
it('un coste reducido de cero prevalece y la rareza depende del catálogo', () => {
  expect(renderToStaticMarkup(<Cartridge id="replegarse" cost={0} />)).toContain('0 de energía');
  for (const p of programs)
    expect(renderToStaticMarkup(<Cartridge id={p.id} />).includes('★')).toBe(p.rare);
});
it('las tres medallas reaccionan de forma distinta al peligro y a la selección', () => {
  for (const mood of ['alert', 'look', 'joy'] as const)
    expect(new Set(animals.map((a) => expression(a, mood))).size).toBe(3);
});
it('cada carta ocupa una celda propia dentro del atlas de 9 × 6', () => {
  const cells = Object.keys(CARDS).filter(id=>!ownerOfMedalCard(id)).map((id) => {
    const html = renderToStaticMarkup(<Cartridge id={id} />);
    expect(html).toContain('data-action="' + id + '"');
    const position = /background-position:([\d.]+)% ([\d.]+)%/.exec(html);
    expect(position, id).toBeTruthy();
    const x = Number(position![1]) / 12.5;
    const y = Number(position![2]) / 20;
    expect(Number.isInteger(x) && x < 9 && Number.isInteger(y) && y < 6, id).toBe(true);
    return y * 9 + x;
  });
  expect(new Set(cells).size).toBe(cells.length);
});

it('every expanded card exposes structured effects or a meaningful rule', async () => {
  const { expandedFace } = await import('./cardFace');
  for(const d of Object.values(CARDS)) {
    const {metrics,rule}=expandedFace(d.id);
    expect(metrics.length > 0 || !!rule,d.id).toBe(true);
    if(d.effect?.damage) expect(metrics.some(m=>m.tone==='damage'),d.id).toBe(true);
    if(d.effect?.shield) expect(metrics.some(m=>m.tone==='shield'),d.id).toBe(true);
    expect(renderToStaticMarkup(<Cartridge id={d.id} expanded />).includes('>Exilia<')).toBe(!!d.exhaust);
  }
  expect(expandedFace('inyeccion').metrics.map(m=>m.value)).toEqual(['12','+30']);
  expect(expandedFace('guardia').metrics[0]).toMatchObject({value:'16',label:'Escudo'});
  expect(expandedFace('combustion').metrics.map(m=>m.value)).toEqual(['16/28','−20']);
  expect(expandedFace('piston').rule).toBe('+3 por cada 20 calor.');
  expect(expandedFace('esquivar').rule).toContain('esta ronda');
});
