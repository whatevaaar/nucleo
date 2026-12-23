import { chromium } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
const server=await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']});
const phase=process.env.PHASE||'4';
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
    await p.clock.setFixedTime(1800000000152);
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
    await p.locator('.socket[aria-pressed=true]').waitFor();
    await shot('aim');
    await p.locator('.enemy .target-btn').first().click();
    await click('Pasar turno');
    await shot('after-pass');
    if (Number(phase)>=3) {
      for (let i=0; i<90 && !await p.locator('.arena-result').isVisible(); i++) {
        if(await p.locator('.keep-bar').isVisible()) await click('Cerrar ronda');
        else if(await p.locator('.reaction-bar').isVisible()) await p.locator('.btn--react').first().click();
        else await click('Pasar turno');
      }
      await p.locator('.arena-result').waitFor();
      await click('Al taller');
      await p.locator('.warning').click();
      await p.locator('.repair-gesture').waitFor();
      await shot('repair');
      await p.locator('.tray').getByText('Reparar gratis',{exact:true}).click();
      await p.locator('main[data-saving="false"]').waitFor();
      await p.reload();
      await click('Recuerdos');
    await p.locator('.album-history summary').click();
      await p.getByText(/Banco de reparación.*ajustaron/).waitFor();
      await shot('repair-memory');
      await click('Volver al banco');
      await click('Jugar a la pelota');
      await p.locator('.court').waitFor();
      await shot('court');
      await click('Volver');
    }
    if (Number(phase)>=4) {
      await click('Armar');
      await click(/^Chasis$/);
      await click('Tanque');
      await p.locator('.chassis-combos').waitFor();
      await shot('chassis');
      await click(/Descartar/);
      assert.ok(await p.locator('.taller-actions .btn--primary').isDisabled());
      await click('Tanque');
      await click(/Equipar/);
      await click('Mazos ·');
      await shot('decks');
      if (width<500) await click('Mi mazo ·');
      const n=await p.locator('.take-out').count();
      await p.locator('.take-out').first().click();
      await p.locator('.program-grid .add:enabled').first().click();
      assert.equal(await p.locator('.take-out').count(),n);
      await click('Actualizar y usar');
      await click('Volver al banco');
    }
    assert.deepEqual(errors,[]);
    await p.close();
    console.log('Cohesion',phase,width,'first encounter, league, aimed attack and enemy turn OK');
  }
} finally { await browser.close(); await server.close(); }
