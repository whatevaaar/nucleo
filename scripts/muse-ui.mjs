import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { completePractice } from './complete-practice-ui.mjs';
mkdirSync('scripts/shots/muse',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try {
  for(const [width,height] of [[390,844],[1280,820]]) for(const [medal,card] of [['Oso','Instinto'],['Abeja','Aguijón'],['Gato','Acecho']]){
    const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const click=name=>p.getByRole('button',{name}).first().click();
    await p.goto(process.env.URL);
    await click(medal);
    const kit=p.locator('.medal-kit');
    assert.match(await kit.innerText(),new RegExp(card));
    assert.equal(await kit.locator('p').count(),3);
    await p.screenshot({path:'scripts/shots/muse/'+medal+'-selection-'+width+'.png'});
    await click('Escuchar su recuerdo');await click('Elegir a '+medal);await click(/^Es /);
    assert.ok(await p.locator('.hot.arm').isDisabled());
    await completePractice(p);
    await p.locator('main[data-saving=false]').waitFor();
    await p.reload();
    await p.locator('.hot.arm:enabled').waitFor();
    await p.emulateMedia({reducedMotion:'no-preference'});
    await click('Arena');await click('Chatarra');
    assert.ok(await p.locator('.drawn [data-uid^=a-medal-]').count()>0);
    await p.screenshot({path:'scripts/shots/muse/'+medal+'-opening-'+width+'.png'});
    await click('Pulso básico');
    const coverage=p.locator('.enemy .coverage-readout');
    assert.ok(await coverage.count());
    assert.match(await coverage.getAttribute('aria-label'),/Cobertura (25|50)%/);
    await click('Apuntar a Cabeza');await click('Pasar turno');
    const close=p.getByRole('button',{name:'Cerrar ronda'});
    const react=p.getByRole('button',{name:'Dejar pasar'});
    for(let i=0;i<4;i++){await close.or(react).first().waitFor(); if(await close.isVisible())break; await react.click();}
    await click('Cerrar ronda');
    for(const c of await p.locator('.drawn .cart').all()) {
      assert.ok(await c.evaluate(el=>Number(getComputedStyle(el).opacity)>0&&el.getBoundingClientRect().width>10));
    }
    assert.deepEqual(errors,[]);
    await p.close();
    console.log('Muse onboarding, medal, coverage and animated draw',medal,width);
  }
}finally{await browser.close();}
