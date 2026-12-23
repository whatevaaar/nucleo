import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
mkdirSync('scripts/shots/habitat',{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
 for(const [width,height] of [[390,844],[393,713],[1280,820],[844,390],[320,568]]){
 const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
 await p.goto(process.env.URL);
 const click=name=>p.getByRole('button',{name}).first().click();
 for(const label of ['Gato','Escuchar su recuerdo','Elegir a Gato',/^Es /])await click(label);
 const art=p.locator('.habitat-art');await art.waitFor();
 assert.ok(await art.evaluate(c=>c.width>=160&&Math.abs(c.width/c.height-c.clientWidth/c.clientHeight)<.015));
 const colors=await p.locator('.hot.terminal > span').evaluate(el=>[getComputedStyle(el).color,getComputedStyle(el).backgroundColor]);
 assert.deepEqual(colors,['rgb(48, 35, 56)','rgb(248, 208, 123)']);
 assert.match(await p.locator('.meet').innerText(),/Ritmos/);
 const boxes=await p.locator('.scene .hot').evaluateAll(items=>items.map(i=>{const r=i.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}));
 for(const [l,t,r,b] of boxes)assert.ok(l>=0&&t>=0&&r<=width&&b<=height+1,'hotspot visible');
 if(width<680 && height>width) {
  const bed=await p.locator('.rest-place').boundingBox();
  const label=await p.locator('.rest-place > span').boundingBox();
  assert.ok(bed.x+bed.width-label.x-label.width<=8,'bed nameplate tucked at its outer edge');
  assert.ok(label.x>=bed.x && label.x+label.width<=bed.x+bed.width && label.y>=bed.y && label.y+label.height<=bed.y+bed.height,'bed label within furniture');
 }
 await p.screenshot({path:'scripts/shots/habitat/home-'+width+'.png'});
 const awake=await p.locator('.pet').boundingBox();
 await p.getByRole('button',{name:'Descansar juntos'}).click();
 await p.locator('.pet.nap').waitFor();
 const asleep=await p.locator('.pet').boundingBox();
 assert.ok(Math.abs(awake.width-asleep.width)<2,'no cambia escala al dormir');
 await p.screenshot({path:'scripts/shots/habitat/nap-'+width+'.png'});
 await click('Recuerdos');await p.locator('.photo-grid').waitFor();await click('Volver al banco');
 await click('Arena');await p.getByRole('button',{name:'Tutorial de combate'}).waitFor();await click('Volver al banco');
 await p.locator('.meet').click();await p.locator('.notes').waitFor();
 await p.screenshot({path:'scripts/shots/habitat/play-'+width+'.png'});
 await click('Volver al banco');await click('Jugar a la pelota');await p.locator('.court').waitFor();
 await p.screenshot({path:'scripts/shots/habitat/court-'+width+'.png'});await click('Volver');
 assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await p.close();console.log('Hábitat y cuatro interacciones, sin scroll horizontal',width,height);
 }
}finally{await browser.close()}
