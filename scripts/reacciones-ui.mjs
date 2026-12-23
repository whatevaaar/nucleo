import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu']});
try{
 for(const viewport of [{width:390,height:844},{width:844,height:390},{width:1280,height:820}]){
  const p=await browser.newPage({viewport,hasTouch:viewport.width<900,reducedMotion:'reduce'});
  await p.clock.setFixedTime(1800000000008); await p.goto(process.env.URL);
  const click=name=>p.getByRole('button',{name}).first().click();
  for(const name of ['Oso','Escuchar','Elegir a Oso',/^Es /,'Arena','Chatarra'])await click(name);
  const energy=p.locator('.player .identity span'), start=await energy.innerText();
  await p.locator('.drawn [data-card=esquivar]').first().click();
  await click('Preparar');
  assert.notEqual(await energy.innerText(),start);
  await p.locator('.prepared-tokens').waitFor();
  await click('Pulso básico'); await click('Apuntar a Cabeza');
  await p.locator('.fighter[data-pose=shot][data-side=player]').waitFor();
  await p.screenshot({path:'scripts/shots/reaccion-'+viewport.width+'.png'});
  await click('Pasar turno');
  if(await p.locator('.reaction-bar').isVisible()) await click('Dejar pasar');
  await p.locator('.keep-bar').waitFor();
  const first=p.locator('.keep-cards .chip').first();
  const uid=await first.getAttribute('data-uid');
  await first.click();await click('Cerrar ronda');
  assert.ok(await p.locator('.drawn [data-uid="'+uid+'"]').count());
  assert.equal(await p.locator('.reaction-bar,.keep-bar,.prepared-tokens').count(),0);
  assert.match(await p.locator('.rail').innerText(),/R2/);
  console.log('Prepared even when ineffective, attacked afterwards, kept at end of round',viewport.width);
  await p.close();
 }
}finally{await browser.close();}
