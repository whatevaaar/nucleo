import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import {chromium} from 'playwright';
mkdirSync('scripts/shots/repair',{recursive:true});
const rotate=m=>((m<<1)|(m>>3))&15;
const directions=[-4,1,4,-1];
const solve=masks=>{
 const required=masks.filter(Boolean).length;
 function search(i,entry,visited,solution){
  if(visited.includes(i)||!masks[i])return;
  const path=[...visited,i];
  for(let m=masks[i],turn=0;turn<4;turn++,m=rotate(m)){
   if(!(m&(1<<entry)))continue;
   const exit=[0,1,2,3].find(d=>d!==entry&&(m&(1<<d)));
   const goals={...solution,[i]:m};
   if(i===7&&exit===1&&path.length===required)return goals;
   if(exit===1&&i%4===3||exit===3&&i%4===0)continue;
   const next=search(i+directions[exit],(exit+2)%4,path,goals);
   if(next)return next;
  }
 }
 return search(4,3,[],{});
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
 for(const width of [390,1280]){
 const p=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
 const click=name=>p.getByRole('button',{name}).first().click();
 await p.clock.setFixedTime(1800000000005);
 await p.goto(process.env.URL);
 for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Arena','Chatarra'])await click(label);
 for(let turn=0;turn<100&&!await p.locator('.arena-result').isVisible();turn++){
   if(await p.locator('.reaction-bar').isVisible())await click('Dejar pasar');
   else if(await p.locator('.keep-bar').isVisible())await click('Cerrar ronda');
   else await click('Pasar turno');
 }
 await p.locator('.arena-result').waitFor();await click('Al taller');await p.locator('.warning').click();
 await p.locator('.circuit-grid').waitFor();
 await p.screenshot({path:'scripts/shots/repair/initial-'+width+'.png'});
 const cells=p.locator('.circuit-tile');
 const masks=await cells.evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.mask)));
 const desired=solve(masks);assert.ok(desired,'Solvable with visible tiles');
 for(const [i,mask] of Object.entries(desired)){
   const cell=cells.nth(Number(i));
   for(let turns=0;Number(await cell.getAttribute('data-mask'))!==mask&&turns<4;turns++)await cell.click();
 }
 await p.locator('.circuit-out[data-connected=true]').waitFor();
 await p.screenshot({path:'scripts/shots/repair/connected-'+width+'.png'});
 await click('Comprobar circuito');
 await p.getByText(/Calibración fina/).waitFor();
 await p.screenshot({path:'scripts/shots/repair/result-'+width+'.png'});
 await click('Volver al taller');await click('Arena');
 await click('Chatarra');await p.locator('.calibration-badge').waitFor();
 assert.match(await p.locator('.calibration-badge').innerText(),/6 escudo/);
 await p.screenshot({path:'scripts/shots/repair/boost-'+width+'.png'});
 assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await p.close();console.log('Derrota, circuito resuelto, escudo en siguiente duelo',width);
 }
}finally{await browser.close()}
