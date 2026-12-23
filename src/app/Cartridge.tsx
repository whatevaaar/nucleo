import { medalCards, ownerOfMedalCard } from '../duelo/medalCards';
import { expandedFace } from './cardFace';
import { cardDef } from '../duelo';
import { catalog, RETALES } from '../duelo/programs';
import { medals, type Medal } from './medals';

const special: Record<string, string[]> = {
  'gato-reflejo': ['Esquiva','Preparar'],
  'gato-acecho': ['Daño 8/16','Movilidad'],
  'abeja-rastro': ['Marca','Roba 1'],
  latido: ['60% calor', 'Fusión'],
  fusible: ['Antifusión', '→ 40 calor'],
  fortin: ['Escudo 8', 'Cada pieza'],
  retales: ['Escudo '+RETALES.base, '+'+RETALES.perBroken+' / rota'],
  grua: ['Recupera 1', 'Cementerio'],
  despiece: ['Roba 2', 'Rompe brazo'],
  liquida: ['Escudo 9+', 'Enfría a 50'],
  arco: ['Daño 8', '×2 si ≥70'],
  ignicion: ['Daño 24', 'Penetra ≥90'],
  piston: ['Daño 8+', '+3 / 20 calor'],
  frecuencia: ['Daño 12+', '+20 calor'],
  ariete: ['Daño 8+', '½ escudo'],
  asedio: ['Daño 17', '+7 con escudo'],
  rebote: ['Daño 9', 'Escudo 6'],
  catapulta: ['Daño 16+', 'Usa escudo'],
  metralla: ['Daño 9+', '+3 / rota'],
  reciclaje: ['Roba 2', '+1 si rota'],
  iman: ['Daño 7+', '+1 / exilio'],
  vertedero: ['Daño 20+', '+6 / rota'],
  compactar: ['Daño 7+', 'Exilia ≤3'],
  fundicion: ['Daño 16+', '+15 calor'],
  'blindaje-reactivo': ['Absorbe 20', 'Devuelve 8'],
  desviar: ['Reduce 15', 'Devuelve 5'],
  interferencia: ['Cancela', 'Guiado'],
  esquivar: ['Esquiva', 'Preparar'],
  senuelo: ['Cancela', 'Guiado'],
  marcar: ['Marca', '↓ Cobertura'],
  sujetar: ['Inmoviliza', '1 ronda'],
  'pulso-em': ['Desactiva', '2 rondas'],
  incinerar: ['Daño 8', '+15 rival'],
  combustion: ['Daño 16/28', '−20 rival'],
  emboscar: ['Daño 9/16', 'Movilidad'],
};
export function stats(id: string) {
  const e = cardDef(id).effect;
  if (special[id]) return special[id];
  return [
    e?.damage && 'Daño ' + e.damage,
    e?.shield && 'Escudo ' + e.shield.amount,
    e?.energyGain && 'Energía +' + e.energyGain,
    e?.selfCool && '−' + e.selfCool + ' calor',
    e?.selfHeat && '+' + e.selfHeat + ' calor',
    e?.draw && 'Roba ' + e.draw,
    e?.discard && 'Descarta ' + e.discard,
  ].filter(Boolean) as string[];
}
export function category(id: string) {
  const d = cardDef(id);
  if (['pulso-basico', 'enfriar'].includes(id)) return 'Núcleo';
  if (d.reaction) return 'Reacción';
  if (d.effect?.damage) return 'Ataque';
  if (d.effect?.shield || ['fortin', 'retales'].includes(id)) return 'Defensa';
  return 'Apoyo';
}
// Each block is a 3×2 sheet. The atlas packs three sheets across and three down.
const sheets = [
  ['corte', 'guardia', 'esquivar', 'analizar', 'inyeccion', 'frecuencia'],
  ['marcar', 'perforante', 'rafaga', 'aplastar', 'sujetar', 'incinerar'],
  ['combustion', 'emboscar', 'embestir', 'blindaje-reactivo', 'desviar', 'interferencia'],
  ['pulso-em', 'sobrecarga', 'ventilar', 'replegarse', 'misil', 'pulso-basico'],
  ['enfriar', 'senuelo', 'arranque', 'piston', 'liquida', 'arco'],
  ['disipador', 'ignicion', 'fusible', 'latido', 'bunker', 'ariete'],
  ['placa', 'vigia', 'asedio', 'muro', 'fortin', 'rebote'],
  ['catapulta', 'trinchera', 'despiece', 'metralla', 'reciclaje', 'iman'],
  ['vertedero', 'escoria', 'retales', 'grua', 'compactar', 'fundicion'],
];
const scenes = new Map(
  sheets.flatMap((sheet, i) =>
    sheet.map((id, j) => {
      const col = (i % 3) * 3 + (j % 3);
      const row = Math.floor(i / 3) * 2 + Math.floor(j / 3);
      return [id, `${col * 12.5}% ${row * 20}%`] as const;
    }),
  ),
);
export function ActionArt({ id }: { id: string }) {
  const owner=ownerOfMedalCard(id);
  const position = scenes.get(id) ?? scenes.get(medalCards.find(c=>c.id===id)?.art ?? '');
  if (!position) throw new Error('Sin ilustración para ' + id);
  return (
    <span
      aria-hidden="true"
      className="px-card scene-art"
      data-action={id}
      style={{ backgroundPosition: position, ...(owner ? { boxShadow: 'inset 0 0 0 2px '+medals[owner].color } : {}) }}
    />
  );
}
const shortTitle: Record<string, string> = {
  liquida: 'Refrig. líquida',
  interferencia: 'Interf.',
};

export function Cartridge({
  id,
  cost,
  source,
  reason,
  signal,
  expanded = false,
}: {
  id: string;
  cost?: number;
  source?: string;
  reason?: string;
  signal?: boolean;
  expanded?: boolean;
}) {
  const d = cardDef(id),
    p = catalog[id],
    [main, sub] = stats(id);
  const face = expanded ? expandedFace(id) : undefined;
  return (
    <span className={expanded ? "cart cart-expanded" : "cart"} data-kind={category(id)} data-rare={!!p?.rare}>
      <span className="art">
        <ActionArt id={id} />
        <b className="charge" aria-label={(cost ?? d.cost) + ' de energía'}>
          {cost ?? d.cost}
        </b>
        {d.exhaust && (
          <b className="exile" title="Se exilia">
            {expanded ? 'Exilia' : '×'}
          </b>
        )}
        {signal && <b className="from-signal">Señal</b>}
      </span>
      <strong className="title" data-compact={d.name.split(" ").some(word => word.length > 8)}>
        {shortTitle[id] ? (
          <>
            <span className="full-name">{d.name}</span>
            <span className="short-name" aria-hidden="true">{shortTitle[id]}</span>
          </>
        ) : d.name}
      </strong>
      <span className="readout">
        {face ? <>
          {face.metrics.length > 0 && <span className="face-metrics">{face.metrics.map(m =>
            <span className="face-metric" data-tone={m.tone} key={m.label}>
              <b className="metric-value">{m.value}</b>
              <span className="metric-label">{m.label}</span>
            </span>)}</span>}
          {face.rule && <span className="rule-text">{face.rule}</span>}
        </> : <><b>{main}</b><small>{sub || (d.exhaust ? 'Exiliar' : category(id))}</small></>}
      </span>
      <small className="origin">
        {p?.rare ? '★ ' : ''}
        {p
          ? { Overclock: 'ϟ ', Fortaleza: '◆ ', Chatarrero: '⚙ ' }[p.family] + p.family
          : ownerOfMedalCard(id) ?? source ?? category(id)}
      </small>
      {reason && <span className="lock">{reason}</span>}
    </span>
  );
}
export function expression(medal: Medal = 'Oso', mood: 'alert' | 'look' | 'joy') {
  if (mood === 'joy') return medals[medal].smile;
  if (mood === 'alert') return { Oso: '(ó.ò)', Abeja: '!! >.<', Gato: '(=>.<=)' }[medal];
  return { Oso: '(o.o)', Abeja: 'o.o!', Gato: '(=^.^=)' }[medal];
}
