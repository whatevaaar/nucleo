import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM_PATH || undefined,args:['--disable-gpu'] });
mkdirSync('scripts/shots/agency',{recursive:true});
try {
  for (const [width,height,animal] of [[1280,820,'Oso'],[390,844,'Abeja']]) {
    const p=await browser.newPage({viewport:{width,height},hasTouch:width<600,isMobile:width<600});
    p.setDefaultTimeout(6000);
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    const click=name=>p.getByRole('button',{name}).first().click();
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
    console.log('Companion invitation, decision and persistence',width,animal);
    await p.close();
  }
} finally {await browser.close()}
