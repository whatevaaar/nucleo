import { completePractice } from './complete-practice-ui.mjs';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
mkdirSync('scripts/shots/ratio',{recursive:true});
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--disable-gpu']});
try {
  for(const viewport of [{width:1280,height:820},{width:390,height:844}]) {
    const p=await browser.newPage({viewport,reducedMotion:'reduce'});
    p.setDefaultTimeout(7000);
    await p.clock.setFixedTime(1800000000005);
    await p.goto(process.env.URL);
    const click=name=>p.getByRole('button',{name}).first().click();
    for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /]) await click(label);
    await completePractice(p); await click('Armar'); await click('Mazos ·');
    const piston=p.locator('.program-grid .inspect').filter({hasText:'Pistón al rojo'});
    assert.match(await piston.innerText(),/Daño 8/i);
    await piston.click();
    await p.locator('.cart-expanded .metric-value').filter({hasText:'8+'}).waitFor();
    await p.screenshot({path:'scripts/shots/ratio/overclock-'+viewport.width+'.png'});
    await p.keyboard.press('Escape');
    for(let i=0;i<2;i++) await p.locator('.program-grid .add:enabled').first().click();
    await p.getByText('10 de equipo + 12 programas',{exact:true}).waitFor();
    assert.equal(await p.locator('.take-out').count(),12);
    await p.locator('.hardware-choice select').first().selectOption({index:0});
    await p.locator('.deck-trade').scrollIntoViewIfNeeded();
    await p.screenshot({path:'scripts/shots/ratio/deck-'+viewport.width+'.png'});
    await click('Actualizar y usar');
    await click('Volver al banco');
    await p.locator('main[data-saving=false]').waitFor();
    await p.reload();
    await click('Arena');
    await click('Chatarra');
    await p.locator('main[data-saving=false]').waitFor();
    const deck=await p.evaluate(async ()=>{
      const db=await new Promise((resolve,reject)=>{
        const req=indexedDB.open('nucleo');
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      const req=db.transaction('saves').objectStore('saves').get('active');
      const save=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
      db.close();
      const {a}=save.arena;
      return [...a.deck,...a.hand,...a.discard,...a.reserved];
    });
    assert.equal(deck.length,25);
    assert.equal(deck.filter(c=>c.sourceModelId==='medal').length,3);
    assert.equal(deck.filter(c=>c.sourceModelId==='program').length,12);
    await p.screenshot({path:'scripts/shots/ratio/arena-'+viewport.width+'.png'});
    const hand=()=>p.locator('.drawn [data-uid]').evaluateAll(nodes=>nodes.map(n=>n.dataset.uid));
    const original=await hand();
    await p.locator('.drawn [data-uid]:enabled').first().click();
    assert.equal(await p.getByRole('button',{name:/Cambiar [12]/}).count(),0);
    await p.screenshot({path:'scripts/shots/ratio/selection-'+viewport.width+'.png'});
    await p.locator('.socket[aria-pressed=true]').click();
    assert.deepEqual(await hand(),original);
    await p.locator('main[data-saving=false]').waitFor();
    await p.reload();
    await p.locator('.drawn [data-uid]').first().waitFor();
    assert.deepEqual(await hand(),original);
    await click('Pulso básico');
    await click('Apuntar a Cabeza');
    await p.locator('.fighter[data-side=player][data-pose=shot]').waitFor();
    console.log('10/12 saved, reloaded and played',viewport.width);
    await p.close();
  }
} finally {await browser.close();}
