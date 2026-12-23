import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
mkdirSync('scripts/shots/practice', {recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
try {
  for (const [width,height] of [[390,844],[1280,844],[320,568],[844,390]]) {
    const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
    await p.goto(process.env.URL);
    const click=name=>p.getByRole('button',{name}).first().click();
    for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Arena','Tutorial de combate']) await click(label);
    const coach=p.locator('.practice-hint');
    const rail=p.locator('.rail');
    const fighters=p.locator('.fighter');
    async function verifyLayout(){
      const [c,r,ring]=await Promise.all([coach.boundingBox(),rail.boundingBox(),p.locator('.ring').boundingBox()]);
      assert.ok(r.height<=38,'rail no longer wraps');
      assert.ok(c.y>=r.y+r.height-1 && c.y+c.height<=ring.y,'coach outside combat');
      for(const f of await fighters.all()){
        const b=await f.locator('.riko').boundingBox();
        assert.ok(Math.min(b.width,b.height)>=Math.min(width*.29,height*.21), 'robots remain visible '+JSON.stringify(b));
        assert.ok(b.y>=ring.y && b.y+b.height<=ring.y+ring.height+1,'robot inside ring');
      }
    }
    assert.match(await coach.innerText(),/Elige una carta/);
    await verifyLayout();
    await p.screenshot({path:'scripts/shots/practice/start-'+width+'.png'});
    const top=(await coach.boundingBox()).y;

    await click('Pulso básico');
    assert.match(await coach.innerText(),/pieza resaltada/);
    assert.equal((await coach.boundingBox()).y,top,'coach does not move');
    await verifyLayout();
    await p.screenshot({path:'scripts/shots/practice/aim-'+width+'.png'});
    await click('Apuntar a Cabeza');
    await click('Pasar turno');
    if(await p.getByRole('button',{name:'Dejar pasar'}).isVisible()) await click('Dejar pasar');
    await p.locator('.keep-bar,.keepbar,.practice-hint').first().waitFor();
    assert.match(await p.locator('.practice-hint').innerText(),/Conserva/);
    await p.screenshot({path:'scripts/shots/practice/keep-'+width+'.png'});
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
