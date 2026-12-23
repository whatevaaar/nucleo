import { completePractice } from './complete-practice-ui.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
mkdirSync('scripts/shots/reader',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu']});
try {
  for(const viewport of [{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:1280,height:820}]){
    const p=await browser.newPage({viewport,reducedMotion:'reduce'});
    await p.clock.setFixedTime(1800000000005);
    await p.goto(process.env.URL);
    const click=name=>p.getByRole('button',{name}).first().click();
    for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /]) await click(label);
    await completePractice(p); await click('Arena'); await click('Mazos ·');
    await click('Ver Inyección');
    const face=p.locator('.cart-expanded');
    const get=()=>face.evaluate(el=>{const a=el.getBoundingClientRect(),b=el.querySelector('.art').getBoundingClientRect();return [a.width,a.height,b.width,b.height]});
    const model=await get();
    const hierarchy=await face.evaluate(el=>({
      numbers:[...el.querySelectorAll('.metric-value')].map(n=>n.textContent),
      size:Number.parseFloat(getComputedStyle(el.querySelector('.metric-value')).fontSize),
      labels:Number.parseFloat(getComputedStyle(el.querySelector('.metric-label')).fontSize)
    }));
    assert.deepEqual(hierarchy.numbers,['12','+30']);
    assert.ok(hierarchy.size>hierarchy.labels*1.6);
    if(viewport.height>600) assert.ok(hierarchy.size>=24);
    await p.screenshot({path:'scripts/shots/reader/metrics-'+viewport.width+'.png'});
    assert.ok(Math.abs(model[0]*1.8-model[1])<2);
    assert.ok(Math.abs(model[2]-model[3])<2);
    const verify=async()=>{
      assert.deepEqual(await get(),model);
      assert.equal(await p.locator('.cart-expanded .readout').evaluate(el=>(el.scrollHeight>el.clientHeight+1 || el.scrollWidth>el.clientWidth+1)),false,'rules overflow: '+await face.innerText());
      assert.equal(await p.locator('.cart-expanded').evaluate(el=>el.scrollHeight>el.clientHeight+1),false);
      assert.equal(await p.getByRole('button',{name:/Carta (anterior|siguiente)|^Elegir$/}).count(),0);
    };
    for(const name of ['Ver Pistón al rojo','Ver Refrigeración líquida','Ver Búnker','Ver Despiece voluntario']){
      await click('Cerrar carta');
      await click(name);
      await verify();
    }
    await p.screenshot({path:'scripts/shots/reader/deck-'+viewport.width+'.png'});
    await p.keyboard.press('Escape');
    await p.locator('.binder .deck-tools button').first().click();
    await click('Chatarra');
    await click('Pulso básico');
    await p.locator('.socket[aria-pressed=true]').press('i');
    assert.deepEqual(await get(),model);
    await verify();
    assert.equal(await p.locator('.lens button').count(),1);
    assert.equal(await p.locator('.lens').getByText(/MANO/).count(),0);
    await p.keyboard.press('ArrowRight');
    await p.locator('.lens [data-action=pulso-basico]').waitFor();
    await p.screenshot({path:'scripts/shots/reader/arena-'+viewport.width+'.png'});
    await p.mouse.click(8,8);
    assert.equal(await p.locator('.lens').count(),0);
    assert.equal(await p.locator('.socket[aria-pressed=true]').count(),1);
    await click('Apuntar a Cabeza');
    await p.locator('.fighter[data-side=player][data-pose=shot]').waitFor();
    console.log('shared card geometry',viewport.width,model);
    await p.close();
  }
} finally {await browser.close();}
