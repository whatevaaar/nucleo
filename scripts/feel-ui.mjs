import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

mkdirSync('scripts/shots/feel', {recursive:true});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--disable-gpu']});
try {
  for (const viewport of [{width:1363,height:936},{width:390,height:844}]) {
    const p = await browser.newPage({viewport, reducedMotion:'no-preference'});
    const errors = [];
    p.on('pageerror', e=>errors.push(e));
    await p.clock.setFixedTime(1800000000005);
    await p.goto(process.env.URL);
    const click = name=>p.getByRole('button',{name}).first().click();
    for (const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Arena','Chatarra']) await click(label);
    await click('Pulso básico');
    await click('Apuntar a Cabeza');
    await click('Confirmar');
    const attacker = p.locator('.fighter[data-side=player][data-pose=shot]');
    await attacker.waitFor();
    assert.equal(await attacker.locator('.riko').evaluate(el=>getComputedStyle(el).animationName),'gun-recoil');
    await p.locator('.strike.shot').first().waitFor({state:'attached'});
    await p.evaluate(()=>document.getAnimations().forEach(a=>{ a.pause(); a.currentTime=290; }));
    await p.screenshot({path:'scripts/shots/feel/shot-'+viewport.width+'.png'});
    await p.evaluate(()=>document.getAnimations().forEach(a=>a.play()));
    await click('Enfriar');
    await click('Confirmar');
    const cooling = p.locator('.fighter[data-side=player][data-pose=cool]');
    await cooling.waitFor();
    assert.equal(await cooling.locator('.riko').evaluate(el=>getComputedStyle(el).animationName),'cool-down');
    await p.evaluate(()=>document.getAnimations().forEach(a=>{ a.pause(); a.currentTime=245; }));
    await p.screenshot({path:'scripts/shots/feel/cooling-'+viewport.width+'.png'});
    assert.deepEqual(errors,[]);
    console.log('Choreography shot/cooling',viewport.width,'OK');
    await p.close();
  }
} finally { await browser.close(); }
