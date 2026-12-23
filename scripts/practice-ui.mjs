import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
mkdirSync('scripts/shots/practice', {recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
try {
  for (const width of [390,1280]) {
    const p=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
    await p.goto(process.env.URL);
    const click=name=>p.getByRole('button',{name}).first().click();
    for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Arena','Tutorial de combate']) await click(label);
    assert.match(await p.locator('.practice-hint').innerText(),/Elige una carta/);
    await click('Pulso básico');
    assert.match(await p.locator('.practice-hint').innerText(),/pieza resaltada/);
    await p.screenshot({path:'scripts/shots/practice/aim-'+width+'.png'});
    await click('Apuntar a Cabeza');
    await click('Pasar turno');
    if(await p.getByRole('button',{name:'Dejar pasar'}).isVisible()) await click('Dejar pasar');
    await p.locator('.keep-bar,.keepbar,.practice-hint').first().waitFor();
    assert.match(await p.locator('.practice-hint').innerText(),/Conserva/);
    await click('Cerrar ronda');
    assert.match(await p.locator('.rail').innerText(),/R2/);
    await click('Salir'); await click('Abandonar');
    await p.locator('.home').waitFor();
    await click('Arena'); await click('Tutorial de combate');
    assert.match(await p.locator('.rail').innerText(),/R1/);
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
    await p.close();
    console.log('Práctica real: ataque, reacción/cierre, reinicio',width);
  }
} finally {await browser.close();}
