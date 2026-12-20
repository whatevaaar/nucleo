import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
mkdirSync('scripts/shots/reader',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu']});
try {
  for(const viewport of [{width:390,height:844},{width:844,height:390},{width:1280,height:820}]){
    const p=await browser.newPage({viewport,reducedMotion:'reduce'});
    await p.clock.setFixedTime(1800000000005);
    await p.goto(process.env.URL);
    const click=name=>p.getByRole('button',{name}).first().click();
    for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Arena','Mazos ·']) await click(label);
    await click('Ver Inyección');
    const face=p.locator('.cart-expanded');
    const get=()=>face.evaluate(el=>{const a=el.getBoundingClientRect(),b=el.querySelector('.art').getBoundingClientRect();return [a.width,a.height,b.width,b.height]});
    const model=await get();
    const hierarchy=await face.evaluate(el=>({
      numbers:[...el.querySelectorAll('.metric-value')].map(n=>n.textContent),
      size:parseFloat(getComputedStyle(el.querySelector('.metric-value')).fontSize),
      labels:parseFloat(getComputedStyle(el.querySelector('.metric-label')).fontSize)
    }));
    assert.deepEqual(hierarchy.numbers,['12','+30']);
    assert.ok(hierarchy.size>hierarchy.labels*1.6);
    if(viewport.height>600) assert.ok(hierarchy.size>=24);
    await p.screenshot({path:'scripts/shots/reader/metrics-'+viewport.width+'.png'});
    assert.ok(Math.abs(model[0]*1.8-model[1])<2);
    assert.ok(Math.abs(model[2]-model[3])<2);
    for(let i=0;i<4;i++){await click('Carta siguiente'); assert.deepEqual(await get(),model);}
    await p.screenshot({path:'scripts/shots/reader/deck-'+viewport.width+'.png'});
    await p.keyboard.press('Escape');
    await p.locator('.binder .deck-tools button').first().click();
    await click('Chatarra');
    await click('Pulso básico');
    await click('Ampliar carta');
    assert.deepEqual(await get(),model);
    for(let i=0;i<6;i++){await click('Carta siguiente');assert.deepEqual(await get(),model);}
    await p.screenshot({path:'scripts/shots/reader/arena-'+viewport.width+'.png'});
    await click('Cerrar carta');
    console.log('shared card geometry',viewport.width,model);
    await p.close();
  }
} finally {await browser.close();}
