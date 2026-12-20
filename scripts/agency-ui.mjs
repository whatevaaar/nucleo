import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH || undefined,args:['--disable-gpu'] });
mkdirSync('scripts/shots/agency',{recursive:true});
try {
  for (const [width,height,animal] of [[1280,820,'Oso'],[390,844,'Abeja']]) {
    const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',hasTouch:width<600,isMobile:width<600});
    p.setDefaultTimeout(6000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const click=name=>p.getByRole('button',{name}).first().click();
    await p.clock.setFixedTime(1800000000005);
    await p.goto(process.env.URL);
    await click(animal);await click('Escuchar su recuerdo');await click('Elegir a '+animal);
    await p.locator('input').fill('Tuerca');await click(/^Es /);
    await p.locator('.meet').click();
    for (const symbol of await p.locator('.notes span').allTextContents()) await click(symbol);
    await p.getByLabel('Cómo quieres que te llame').fill('Emi');await click('Díselo a Tuerca');
    await click('Volver al banco');
    const invite=p.locator('.agency-invite');
    await invite.waitFor();
    assert.match(await invite.innerText(),/quiere hablar/);
    await p.screenshot({path:'scripts/shots/agency/invite-'+width+'.png'});
    await invite.click();
    await p.locator('.agency-dialogue').waitFor();
    await p.screenshot({path:'scripts/shots/agency/dialogue-'+width+'.png'});
    await click(width===1280?'Sentarnos juntos':'Proponer jugar');
    if (width!==1280) {
      assert.match(await p.locator('.agency-dialogue blockquote').innerText(),/Hagamos eso/);
      await click('Vamos');await p.locator('.notes').waitFor();await click('Volver al banco');
    }
    await p.locator('main[data-saving="false"]').waitFor();
    await p.reload();
    assert.equal(await invite.count(),0);
    await click('Recuerdos');
    assert.match(await p.locator('.agency-memories').innerText(),/Tuerca/);
    assert.deepEqual(errors,[]);
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
    await p.screenshot({path:'scripts/shots/agency/memory-'+width+'.png'});
    if(width===1280) {
      await click('Volver al banco');
      await click('Arena');await click('Chatarra');await p.locator('.match').waitFor();
      for(let turn=0;turn<100 && !await p.locator('.arena-result').isVisible();turn++){
        if(await p.locator('.reaction-bar').isVisible()) await click('Dejar pasar');
        else if(await p.locator('.keep-bar').isVisible()) await click('Cerrar ronda');
        else await click('Pasar turno');
      }
      await p.locator('.arena-result').waitFor();
      assert.equal(await p.locator('.reward-btn').count(),0);
      await click('Al taller');
      await invite.waitFor();
      assert.match(await invite.innerText(),/pesan los brazos/);
      await invite.click();await click('Proponer entrenar');
      assert.match(await p.locator('.agency-dialogue blockquote').innerText(),/descansar primero/);
      await p.screenshot({path:'scripts/shots/agency/loss-refusal.png'});
      await click('Volver al taller');await p.locator('main[data-saving="false"]').waitFor();
      await p.reload();assert.equal(await invite.count(),0);
      await click('Recuerdos');
      assert.match(await p.locator('.agency-memories').innerText(),/descansar primero/);
      console.log('Real defeat, autonomous refusal, persisted dialogue',width);
    }
    console.log('Companion invitation, decision and persistence',width,animal);
    await p.close();
  }
} finally {await browser.close()}
