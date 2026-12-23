import { cardDef } from '../duelo';
import { RETALES } from '../duelo/programs';

type Tone = 'damage' | 'shield' | 'heat' | 'energy' | 'neutral';
export type Metric = { value: string; label: string; tone: Tone };
const metric = (value: string | number, label: string, tone: Tone = 'neutral'): Metric =>
  ({value: String(value), label, tone});

// Rules describe conditions and targets; ordinary numeric effects come from the engine.
const rules: Record<string,string> = {
  'oso-instinto':'Una pieza propia.',
  'oso-abrazo':'Escudo a cabeza.',
  'abeja-rastro':'Marca: cobertura del torso al 25% en el próximo impacto.',
  'abeja-aguijon':'Guiado. Ignora armadura.',
  'gato-salto':'Movilidad. Escudo a cabeza.',
  'gato-acecho':'Daño máximo tras movilidad esta ronda.',
  'gato-reflejo':'Cancela el próximo ataque esquivable esta ronda.',
  marcar:'Hasta el fin de la próxima ronda. Próximo impacto: cobertura al 25%; Óptica Scout suma 4 daño.',
  perforante:'Guiado. Ignora armadura.',
  rafaga:'A distancia. Esquivable.',
  corte:'Cuerpo a cuerpo.',
  aplastar:'Cuerpo a cuerpo. Esquivable.',
  sujetar:'Inmoviliza esta ronda: bloquea evasión y movilidad.',
  combustion:'Daño máximo si el rival tiene ≥50 calor.',
  emboscar:'Daño máximo tras movilidad esta ronda.',
  embestir:'Movilidad. Cuerpo a cuerpo. Esquivable.',
  guardia:'Una pieza propia esta ronda.',
  'blindaje-reactivo':'Próximo impacto esta ronda. Devuelve si absorbió daño.',
  desviar:'Próximo golpe cuerpo a cuerpo esta ronda.',
  interferencia:'Cancela el próximo ataque guiado esta ronda.',
  'pulso-em':'Desactiva pieza rival esta ronda y la próxima: cartas, pasiva y amenazas.',
  sobrecarga:'Una vez por ronda.',
  esquivar:'Cancela el próximo ataque esquivable esta ronda. Movilidad.',
  replegarse:'Cabeza esta ronda. Movilidad.',
  misil:'Guiado. Anuncia su trayectoria al preparar.',
  'pulso-basico':'Siempre disponible.',
  enfriar:'Siempre disponible.',
  senuelo:'Cancela el próximo ataque guiado esta ronda.',
  piston:'+3 por cada 20 calor.',
  frecuencia:'+1 daño por cada 4 calor.',
  liquida:'Cabeza. Baja a 50 calor si lo superas; suma la mitad eliminada.',
  arco:'Dos impactos con ≥70 calor.',
  ignicion:'Desde 90 calor ignora escudo y armadura.',
  fusible:'Evita la próxima fusión; vuelve a 40 calor.',
  latido:'Provoca fusión.',
  bunker:'Cabeza.',
  ariete:'+ Mitad del escudo de cabeza (máx. +12).',
  placa:'Cabeza.',
  vigia:'Cabeza.',
  asedio:'+7 si la cabeza tiene escudo.',
  muro:'Cabeza.',
  fortin:'Cada pieza intacta.',
  rebote:'Escudo a cabeza.',
  catapulta:'Consume escudo de cabeza; suma hasta 24 daño.',
  trinchera:'Cabeza.',
  despiece:'Destruye un brazo propio.',
  metralla:'+3 por pieza propia rota.',
  reciclaje:'+1 energía si tienes una pieza rota.',
  iman:'+1 por carta exiliada (máx. +9).',
  vertedero:'+6 por pieza propia rota.',
  retales:'Cabeza. +'+RETALES.perBroken+' por pieza propia rota.',
  grua:'Recupera la última carta del cementerio.',
  compactar:'Exilia hasta 3 cartas del cementerio; +3 daño por cada una.',
  fundicion:'+2 por carta exiliada (máx. +18).',
};
const variableDamage = new Set(['piston','frecuencia','ariete','asedio','catapulta','metralla','iman','vertedero','compactar','fundicion']);
export function expandedFace(id:string) {
  const {effect:e,reaction:r}=cardDef(id);
  const metrics:Metric[]=[];
  const add=(v:number|undefined,label:string,tone:Tone,sign='')=>{
    if(v) metrics.push(metric(sign+v,label,tone));
  };
  if(id==='latido') metrics.push(metric('60%','Calor → daño','damage'));
  else if(e?.damage) {
    const max=e.conditional?.bonus.damage;
    metrics.push(metric(max ? e.damage+'/'+max : e.damage+(variableDamage.has(id)?'+':''),'Daño','damage'));
  }
  if (id==='liquida') metrics.push(metric('9+','Escudo','shield'));
  else if(id==='retales') metrics.push(metric(RETALES.base+'+','Escudo','shield'));
  else if(id==='fortin') metrics.push(metric(8,'Escudo','shield'));
  else if(id==='rebote') metrics.push(metric(6,'Escudo','shield'));
  else add(e?.shield?.amount,'Escudo','shield');
  if(id!=='latido') add(e?.selfHeat,'Calor','heat','+');
  add(e?.selfCool,'Calor','heat','−');
  add(e?.rivalHeat,'Calor rival','heat','+');
  add(e?.rivalCool,'Calor rival','heat','−');
  add(e?.energyGain,'Energía','energy','+');
  add(e?.draw,'Roba','neutral');
  add(e?.discard,'Descarta','neutral');
  add(r?.absorb,'Absorbe','shield');
  add(r?.reduce,'Reduce','shield');
  add(r?.reflect ?? r?.damageToSource,'Devuelve','damage');
  return {metrics,rule:rules[id]??''};
}
