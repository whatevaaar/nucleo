import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

// Sample the rendered PNG, not the DOM. Average small tiles to tolerate font antialiasing.
export async function compareScene(page, name, png) {
  const reference = new URL('./visual/'+name+'.txt',import.meta.url);
  const sample = await page.evaluate(async encoded => {
    const image = new Image();
    image.src = 'data:image/png;base64,'+encoded;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 48;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image,0,0,32,48);
    return Array.from(ctx.getImageData(0,0,32,48).data).filter((_,i)=>i%4!==3);
  },png.toString('base64'));
  if (process.env.UPDATE_VISUAL === '1' && !process.env.CI) {
    writeFileSync(reference,Buffer.from(sample).toString('base64')+'\n');
    return;
  }
  const baseline = Buffer.from(readFileSync(reference,'utf8'),'base64');
  assert.equal(baseline.length,sample.length);
  const delta = sample.map((value,i)=>Math.abs(value-baseline[i]));
  const mean = delta.reduce((sum,d)=>sum+d,0)/delta.length;
  const changed = delta.filter(d=>d>30).length/delta.length;
  console.log(name,'Δ',mean.toFixed(2),'· canales modificados', (100*changed).toFixed(2)+'%');
  assert.ok(mean < 5 && changed < .035,'Revisar captura '+name);
}
