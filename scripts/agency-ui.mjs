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
    const inviteBox=await invite.boundingBox();
    for(const control of await p.locator('.scene .hot,.scene .rest-place,.scene .musicBox').all()){
      const b=await control.boundingBox();
      assert.ok(inviteBox.x+inviteBox.width<=b.x || b.x+b.width<=inviteBox.x ||
        inviteBox.y+inviteBox.height<=b.y || b.y+b.height<=inviteBox.y,'dialogue must not cover a room interaction');
    }
    await p.screenshot({path:'scripts/shots/agency/invite-'+width+'.png'});
    await invite.click();
    await p.locator('.agency-dialogue').waitFor();
    await p.screenshot({path:'scripts/shots/agency/dialogue-'+width+'.png'});
    await click(width===1280?'Que nos cuidemos':'Que descubramos');
    await click('Seguir hablando');
    await p.screenshot({path:'scripts/shots/agency/follow-'+width+'.png'});
    await click(width===1280?'Cuida de ti':'Pregunta y sigue');
    await click('Volver al taller');
    await p.locator('main[data-saving="false"]').waitFor();
    await p.reload();
    assert.equal(await invite.count(),0);
    await click('Recuerdos');
    await p.locator('.album-history summary').click();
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
      assert.match(await invite.innerText(),/Perdimos/);
      await invite.click();await click('Que nos atrevamos');
      await click('Seguir hablando');await click('Confía en tu propio juicio');
      await p.screenshot({path:'scripts/shots/agency/loss-refusal.png'});
      await click('Volver al taller');await p.locator('main[data-saving="false"]').waitFor();
      await p.reload();assert.equal(await invite.count(),0);
    }
    await p.close();
    console.log('Personalidad y diálogo de dos niveles',width);
  }
} finally {await browser.close();}
