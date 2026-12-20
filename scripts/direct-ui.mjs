import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

mkdirSync('scripts/shots/direct', {recursive:true});
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined, args:['--disable-gpu']});
try {
  for(const viewport of [{width:1363,height:936},{width:390,height:844},{width:844,height:390}]) {
    const p = await browser.newPage({viewport,reducedMotion:'reduce'});
    await p.clock.setFixedTime(1800000000005);
    await p.goto(process.env.URL);
    const click = name=>p.getByRole('button',{name}).first().click();
    for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Arena','Chatarra']) await click(label);
    await p.locator('.direct-mode').click();
    assert.equal(await p.locator('.direct-mode').getAttribute('aria-pressed'),'true');
    await p.screenshot({path:'scripts/shots/direct/mode-'+viewport.width+'.png'});
    await click('Pulso básico');
    await p.screenshot({path:'scripts/shots/direct/aim-'+viewport.width+'.png'});
    await click('Apuntar a Cabeza');
    await p.locator('.fighter[data-side=player][data-pose=shot]').waitFor();
    assert.equal(await p.locator('.confirm').count(),0);
    await click('Enfriar');
    await p.locator('.fighter[data-side=player][data-pose=cool]').waitFor();
    assert.equal(await p.locator('.confirm').count(),0);
    assert.ok(await p.evaluate(()=>document.body.scrollWidth <= innerWidth));
    console.log('Direct mode shot + cooling: 3 plays clicks instead of 5',viewport.width);
    await p.close();
  }
} finally { await browser.close(); }
