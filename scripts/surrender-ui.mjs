import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--disable-gpu']});
mkdirSync('scripts/shots/surrender',{recursive:true});
try {
  for (const viewport of [{width:1280,height:820},{width:390,height:844}]) {
    const p = await browser.newPage({viewport, reducedMotion:'reduce'});
    const errors = [];
    p.on('pageerror', e=>errors.push(e.message));
    await p.clock.setFixedTime(1800000000152);
    await p.goto(process.env.URL);
    const click = name=>p.getByRole('button',{name}).first().click();
    for (const name of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Arena','Chatarra']) await click(name);
    // Create the end-game position using the actual persisted duel, then play
    // the last damaging card through the UI. Never replace the result itself.
    await p.locator('main[data-saving="false"]').waitFor();
    await p.evaluate(async ()=>{
      const db = await new Promise((resolve,reject)=>{
        const req=indexedDB.open('nucleo');
        req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
      });
      await new Promise((resolve,reject)=>{
        const tx=db.transaction('saves','readwrite'), store=tx.objectStore('saves');
        const req=store.get('active');
        req.onsuccess=()=>{
          const save=req.result, b=save.arena.b;
          for(const slot of ['leftArm','rightArm']){
            b.pieces[slot].hp=0;b.pieces[slot].broken=true;
            for(const zone of ['deck','hand','discard','reserved','prepared'])
              if(b[zone]) b[zone]=b[zone].filter(c=>c.source!==slot);
          }
          b.pieces.legs.hp=1;
          // Riko lost a weapon earlier in this match. This is a real damage
          // state so the post-fight reducer must persist it and the invitation.
          const a=save.arena.a;
          a.pieces.rightArm.hp=0;a.pieces.rightArm.broken=true;
          for(const zone of ['deck','hand','discard','reserved','prepared'])
            if(a[zone]) a[zone]=a[zone].filter(c=>c.source!=='rightArm');
          store.put(save,'active');
        };
        tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
      });
      db.close();
    });
    await p.reload();
    await click('Pulso básico');
    await click('Apuntar a Piernas');
    await click('Pasar turno');
    await p.getByText('Chatarra Novata se rinde · Sin armamento operativo').waitFor();
    assert.equal(await p.locator('.reward-btn').count(),3);
    assert.ok(await p.getByRole('button',{name:'Al taller'}).isVisible());
    assert.deepEqual(errors,[]);
    await p.screenshot({path:'scripts/shots/surrender/'+viewport.width+'.png'});
    await click('Omitir carta');
    await p.getByText(/Carta omitida/).waitFor();
    await click('Al taller');
    const invite=p.locator('.agency-invite');
    await invite.waitFor();
    assert.match(await invite.innerText(),/herramienta/);
    await p.screenshot({path:'scripts/shots/surrender/return-'+viewport.width+'.png'});
    await invite.click();
    await click('Reparar juntos');
    await click('Vamos');
    await p.getByRole('heading',{name:'Banco de reparación'}).waitFor();
    await p.screenshot({path:'scripts/shots/surrender/repair-'+viewport.width+'.png'});
    await click(/Ajustar/);
    assert.equal(await p.locator('.warning').count(),0);
    await p.locator('main[data-saving="false"]').waitFor();
    await p.reload();
    assert.equal(await invite.count(),0);
    assert.deepEqual(errors,[]);
    console.log('Rendición, recompensa y reparación compartida:',viewport.width,'OK');
    await p.close();
  }
} finally {await browser.close();}
