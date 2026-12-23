import { completePractice } from './complete-practice-ui.mjs';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
mkdirSync('scripts/shots/signatures',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--disable-gpu']});
try {
  const variants=[['Felino','Acecho felino'],['Tanque','Asedio tanque'],['Mantis','Caza mantis'],['Escarabajo','Caparazón']];
  for(const [i,[frame,signature]] of variants.entries()){
    const viewport=i%2?{width:390,height:844}:{width:1280,height:820};
    const p=await browser.newPage({viewport,reducedMotion:'reduce'});
    const errors=[];p.on('pageerror',e=>errors.push(e));
    await p.clock.setFixedTime(1800000000005);
    await p.goto(process.env.URL);
    const click=name=>p.getByRole('button',{name}).first().click();
    for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /]) await click(label);
    await completePractice(p); await click('Armar'); await click('Chasis'); await click(frame);
    await p.screenshot({path:'scripts/shots/signatures/kit-'+frame+'.png'});
    await click(/Equipar/);
    await click('Volver al banco');
    await click('Arena');
    await click('Chatarra');
    const badge=p.locator('.player .hardware-signature summary');
    await badge.waitFor();
    assert.ok((await badge.innerText()).includes(signature));
    await badge.click();
    await p.screenshot({path:'scripts/shots/signatures/hud-'+frame+'.png'});
    await badge.click();
    // Play a real action with each assembled robot.
    await click('Pulso básico');
    await click('Apuntar a Cabeza');
    await p.locator('.fighter[data-side=player][data-pose=shot]').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Chassis mounted, signature HUD and real shot',frame,viewport.width);
    await p.close();
  }
} finally {await browser.close();}
