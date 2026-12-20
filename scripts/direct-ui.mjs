import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

mkdirSync('scripts/shots/direct', {recursive:true});
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined, args:['--disable-gpu','--no-sandbox']});
try {
  for(const viewport of [{width:1363,height:936},{width:390,height:844},{width:844,height:390}]) {
    const p = await browser.newPage({viewport,reducedMotion:'reduce',hasTouch:viewport.width<900});
    await p.clock.setFixedTime(1800000000005);
    await p.goto(process.env.URL);
    const click = name=>p.getByRole('button',{name}).first().click();
    for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Arena','Chatarra']) await click(label);
    const ring = p.locator('.ring'), before = await ring.boundingBox();
    assert.equal(await p.locator('.direct-mode,.hint,.break-warning,[data-recommended=true]').count(),0);
    assert.equal(await ring.evaluate(e=>getComputedStyle(e).userSelect),'none');
    await p.screenshot({path:'scripts/shots/direct/idle-'+viewport.width+'.png'});
    await click('Pulso básico');
    const during=await ring.boundingBox();
    assert.deepEqual(during,before,'Stage must not reflow');
    await p.screenshot({path:'scripts/shots/direct/aim-'+viewport.width+'.png'});
    await click('Apuntar a Cabeza');
    await p.locator('.fighter[data-side=player][data-pose=shot]').waitFor();
    assert.equal(await p.locator('.confirm,.decision').count(),0);
    await click('Enfriar');
    await click('Jugar');
    await p.locator('.fighter[data-side=player][data-pose=cool]').waitFor();
    assert.ok(await p.evaluate(()=>document.body.scrollWidth <= innerWidth));
    const core = await p.locator('.backups button').first().boundingBox(), pass = await p.locator('.arena-controls .btn').boundingBox();
    assert.ok(core.y > pass.y+pass.height+8 || core.x>pass.x+pass.width+8);
    console.log('Single grammar / stable stage / no banners / core separated',viewport.width,before);
    await p.close();
  }
} finally { await browser.close(); }
