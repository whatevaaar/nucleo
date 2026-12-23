import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
mkdirSync('scripts/shots/album',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
try {
 for(const width of [390,1280]){
  const p=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
  await p.goto(process.env.URL);
  const click=name=>p.getByRole('button',{name}).first().click();
  for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Recuerdos'])await click(label);
  await p.locator('.photo-grid .snapshot-picture svg').waitFor();
  await p.screenshot({path:'scripts/shots/album/grid-'+width+'.png'});
  await click('Ver foto: El día que nos conocimos');
  await p.getByRole('dialog',{name:'Fotografía'}).waitFor();
  await p.screenshot({path:'scripts/shots/album/print-'+width+'.png'});
  await click('Cerrar foto');
  await p.locator('.album-history summary').click();
  assert.match(await p.locator('.album-history').innerText(),/Primer encuentro/);
  await click('Volver al banco');
  await p.locator('main[data-saving="false"]').waitFor();
  await p.reload();await click('Recuerdos');
  assert.equal(await p.locator('.photo-grid button').count(),1);
  assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
  await p.close();
  console.log('Fotos, visor, historia y recarga',width);
 }
} finally{await browser.close()}
