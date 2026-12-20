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
    const attacker = p.locator('.fighter[data-side=player][data-pose=shot]');
    await attacker.waitFor();
    assert.equal(await p.locator('.strike.shot').first().getAttribute('data-intensity'),'light');
    assert.equal(await attacker.locator('.riko').evaluate(el=>getComputedStyle(el).animationName),'gun-recoil');
    await p.locator('.strike.shot').first().waitFor({state:'attached'});
    await p.evaluate(()=>document.getAnimations().forEach(a=>{ a.pause(); a.currentTime=290; }));
    await p.screenshot({path:'scripts/shots/feel/shot-'+viewport.width+'.png'});
    await p.evaluate(()=>document.getAnimations().forEach(a=>a.play()));
    await click('Enfriar');
    await click('Jugar');
    const cooling = p.locator('.fighter[data-side=player][data-pose=cool]');
    await cooling.waitFor();
    assert.equal(await cooling.locator('.riko').evaluate(el=>getComputedStyle(el).animationName),'cool-down');
    await p.evaluate(()=>document.getAnimations().forEach(a=>{ a.pause(); a.currentTime=245; }));
    await p.screenshot({path:'scripts/shots/feel/cooling-'+viewport.width+'.png'});
    assert.deepEqual(errors,[]);
    console.log('Choreography shot/cooling',viewport.width,'OK');
    await p.close();
    const heavy=await browser.newPage({viewport,reducedMotion:'no-preference'});
    await heavy.clock.setFixedTime(1800000000008);
    await heavy.goto(process.env.URL);
    const tap=name=>heavy.getByRole('button',{name}).first().click();
    for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Arena','Chatarra']) await tap(label);
    await heavy.locator('.drawn [data-card=ignicion]').first().click();
    await tap('Apuntar a Brazo der.');
    await heavy.locator('.strike[data-intensity=heavy]').waitFor({state:'attached'});
    await heavy.evaluate(()=>document.getAnimations().forEach(a=>{a.pause();a.currentTime=300;}));
    await heavy.screenshot({path:'scripts/shots/feel/heavy-'+viewport.width+'.png'});
    await heavy.close();

  }
} finally { await browser.close(); }
