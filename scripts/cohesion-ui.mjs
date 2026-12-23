import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']});
const phase=process.env.PHASE||'1';
const directory='scripts/shots/cohesion-'+phase;
mkdirSync(directory,{recursive:true});
try {
  for(const [width,height] of [[390,844],[1280,800]]) {
    const p=await browser.newPage({viewport:{width,height},hasTouch:width<500,isMobile:width<500,reducedMotion:'reduce'});
    p.setDefaultTimeout(8000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const click=name=>p.getByRole('button',{name}).first().click();
    async function shot(name) {
      assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'horizontal overflow');
      await p.screenshot({path:directory+'/'+width+'-'+name+'.png'});
    }
    await p.goto(server.resolvedUrls.local[0]);
    for(const label of ['Gato','Escuchar su recuerdo','Elegir a Gato',/^Es /,'Arena']) await click(label);
    await p.getByText(/Tu primera meta/).waitFor();
    await shot('arena-entry');
    await click('Liga del Barrio');
    await p.locator('.first-duel summary').click();
    await p.getByText(/La cabeza a cero/).waitFor();
    await shot('first-duel');
    await p.locator('.first-duel summary').click();
    await click(/Pelear/);
    await p.locator('.match').waitFor();
    await shot('combat');
    await click('Pulso básico');
    await p.locator('.brief').waitFor();
    await shot('aim');
    await p.locator('.enemy .target-btn').first().click();
    await click('Pasar turno');
    await shot('after-pass');
    assert.deepEqual(errors,[]);
    await p.close();
    console.log('Cohesion',phase,width,'first encounter, league, aimed attack and enemy turn OK');
  }
} finally { await browser.close(); await server.close(); }
