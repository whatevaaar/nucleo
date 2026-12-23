import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']});
mkdirSync('scripts/shots/favorite',{recursive:true});
try {
  for(const viewport of [{width:390,height:844},{width:1280,height:820}]){
    const p=await browser.newPage({viewport,reducedMotion:'reduce'});
    p.setDefaultTimeout(7000);
    const click=name=>p.getByRole('button',{name}).first().click();
    await p.clock.setFixedTime(1800000000005);
    await p.goto(process.env.URL);
    for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /]) await click(label);
    await p.locator('.meet').click();
    await p.locator('.notes span').first().waitFor();
    for(const note of await p.locator('.notes span').allTextContents()) await click(note);
    await p.getByLabel('Cómo quieres que te llame').fill('Emi');
    await click(/Díselo a /);
    await click('Volver al banco');
    await p.locator('main[data-saving=false]').waitFor();
    // Fixture: a loaded companion who has already used Inyección in two completed duels.
    // The battle below uses the normal UI, real engine and actual persisted signal.
    await p.evaluate(async ()=>{
      const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('nucleo');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
      const tx=db.transaction('saves','readwrite'),store=tx.objectStore('saves'),req=store.get('active');
      req.onsuccess=()=>{
        const save=req.result,n=save.nucleos[0];
        n.bond=26;n.practice='shoot';n.life??={affection:0,catches:0,sides:{left:0,right:0,center:0},pressure:0,spaceUntil:0,sadUntil:0,misses:0,memories:[]};n.life.keepsakes??={};
        n.life.keepsakes.battles={rivals:{},uses:{},fusions:0,cardUses:{inyeccion:2},favoriteCard:'inyeccion'};
        store.put(save,'active');
      };
      await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onerror=reject;tx.onabort=()=>reject(tx.error??new Error("fixture aborted"))});db.close();
    });
    await p.reload();
    await p.locator('.home').waitFor();
    await click('Recuerdos');
    await p.locator('.album-history summary').click();
    await p.getByText(/Inyección · Su técnica favorita/).waitFor();
    await p.screenshot({path:'scripts/shots/favorite/memory-'+viewport.width+'.png'});
    await click('Volver al banco');
    await click('Arena');await click('Chatarra');
    await p.locator('.call').click();
    const favorite=p.locator('.offer').first();
    assert.match(await favorite.innerText(),/Inyección.*Favorita de/is);
    await p.screenshot({path:'scripts/shots/favorite/signal-'+viewport.width+'.png'});
    await favorite.click();
    await p.locator('.from-signal').waitFor();
    await p.locator('main[data-saving=false]').waitFor();
    await p.reload();
    await p.locator('.from-signal').waitFor();
    assert.equal(await p.locator('.call').count(),0);
    console.log('Favorite technique and one-use signal persisted',viewport.width);
    await p.close();
  }
} finally {await browser.close()}
