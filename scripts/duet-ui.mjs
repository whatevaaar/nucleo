import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
mkdirSync('scripts/shots/duet',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
 for(const width of [390,1280]){
 const p=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
 await p.goto(process.env.URL);
 const click=name=>p.getByRole('button',{name}).first().click();
 for(const label of ['Abeja','Escuchar su recuerdo','Elegir a Abeja',/^Es /])await click(label);
 await p.locator('.meet').click();
 const seq=await p.locator('.notes span').allTextContents();
 await click(/Escuchar a /);
 await p.locator('.notes[data-playing=true]').waitFor();
 await p.screenshot({path:'scripts/shots/duet/listen-'+width+'.png'});
 await p.locator('.notes[data-playing=false]').waitFor();
 assert.equal((await p.locator('.notes span').allTextContents()).join(''),'···');
 for(const symbol of seq)await click(symbol);
 await p.getByLabel('Cómo quieres que te llame').fill('Emi');await p.getByRole('button',{name:/Díselo a/}).click();
 await click('Volver al banco');await click('Jugar a la pelota');
 await p.getByRole('button',{name:'Pasar pelota'}).press('Enter');
 await p.locator('.receive-ball[data-ready=true]').waitFor();
 await p.screenshot({path:'scripts/shots/duet/receive-'+width+'.png'});
 await p.locator('.receive-ball').click({force:true});
 assert.match(await p.locator('.courtbar').innerText(),/Recepciones · 1/);
 await click('Volver');await p.locator('.home').waitFor();
 assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await p.close();console.log('Ritmo audible + recepción en pelota',width);
 }
}finally{await browser.close()}
