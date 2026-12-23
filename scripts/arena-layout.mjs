import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium, devices, webkit } from 'playwright';

const viewports = [[393,713],[440,796],[320,568],[844,390],[1280,820]];
const errors = [];
const check = (condition, message, context) => {
  if (!condition) errors.push(context + ': ' + message);
};
const fitsX = (inner, outer) => inner.x >= outer.x - 1 && inner.x + inner.width <= outer.x + outer.width + 1;
const fits = (inner, outer) => fitsX(inner,outer) && inner.y >= outer.y-1 && inner.y+inner.height <= outer.y+outer.height+1;
const overlaps = (a,b) => a.x < b.x+b.width-1 && b.x < a.x+a.width-1 && a.y < b.y+b.height-1 && b.y < a.y+a.height-1;
const engines = process.env.TEST_WEBKIT === '1' ? [webkit,chromium] : [chromium];
mkdirSync('scripts/shots/arena-layout', {recursive:true});

async function rootFits(page, context) {
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1), 'viewport has horizontal overflow',context);
}

async function verifyMenu(page, context, shot) {
  await shot('menu');
  const menu = page.locator('.tray');
  const scroll = await menu.locator('.tray-scroll').count() ? menu.locator('.tray-scroll') : menu;
  const menuBox = await menu.boundingBox();
  for(const panel of [menu,scroll]) {
    const metrics = await panel.evaluate(el=>({scroll:el.scrollWidth,client:el.clientWidth}));
    check(metrics.scroll<=metrics.client+1,'menu horizontal overflow '+JSON.stringify(metrics),context);
  }
  for(const button of await menu.locator('.league-ticket,.practice-ticket,.rival').all()) {
    const name = (await button.innerText()).split('\n')[0];
    check(fitsX(await button.boundingBox(),menuBox),'menu button clipped: '+name,context);
    check(await button.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'button text clipped: '+name,context);
  }
  await rootFits(page,context+' menu');
  await scroll.evaluate(el=>{el.scrollTop=el.scrollHeight; el.scrollLeft=9999;});
  check(await scroll.evaluate(el=>el.scrollLeft===0),'menu can scroll sideways',context);
  const close=menu.locator('.exit');
  check(await close.evaluate(el=>{
    const r=el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }), 'close button covered after scroll',context);
  await shot('menu-scrolled');
  await scroll.evaluate(el=>{el.scrollTop=0;el.scrollLeft=0;});
}

function verifyFighters(ring, player, enemy, controls, height, context) {
  const threshold=Math.min(ring.width*.29,height*.21);
  for(const [side,b] of [['player',player],['enemy',enemy]]) {
    check(Math.min(b.width,b.height)>=threshold-1,side+' robot tiny '+JSON.stringify(b)+' minimum '+threshold,context);
    check(Math.abs(b.width/b.height-64/60)<.12,side+' sprite distorted '+JSON.stringify(b),context);
    check(fits(b,ring),side+' robot outside arena',context);
    check(!overlaps(b,controls),side+' overlaps turn actions',context);
  }
  check(player.x+player.width/2<ring.x+ring.width*.42,'player not occupying left half',context);
  check(enemy.x+enemy.width/2>ring.x+ring.width*.58,'enemy not occupying right half',context);
  check(!overlaps(player,enemy),'fighters overlap',context);
  check(fits(controls,ring),'actions outside arena',context);
  check(controls.y>=Math.max(player.y+player.height,enemy.y+enemy.height)-1,'turn actions floating among fighters',context);
}

async function verifyCoreCards(page, width, height, context) {
  const cores=await page.locator('.backups .socket').all();
  assert.equal(cores.length,2,'both basic abilities must be present');
  const [a,b]=await Promise.all(cores.map(c=>c.boundingBox()));
  check(!overlaps(a,b),'core cards overlap',context);
  check(fitsX(a,{x:0,width})&&fitsX(b,{x:0,width}),'core cards outside viewport',context);
  if(width>=height) return; // Desktop and landscape use a different hand arrangement.
  for(const card of await page.locator('.drawn .socket').all()) {
    const rect=await card.boundingBox();
    check(!overlaps(a,rect)&&!overlaps(b,rect),'core card overlaps the hand',context);
  }
}

async function verifyDuel(page, context, state, shot) {
  const {width,height} = page.viewportSize();
  const box = selector => page.locator(selector).boundingBox();
  const [ring,player,enemy,controls] = await Promise.all([
    box('.ring'),box('.fighter[data-side=player] .riko'),box('.fighter[data-side=enemy] .riko'),box('.compact-actions'),
  ]);
  const label=context+' '+state;
  verifyFighters(ring,player,enemy,controls,height,label);
  await verifyCoreCards(page,width,height,label);
  for (const card of await page.locator('.drawn .socket .cart').all()) {
    check(await card.evaluate(el=>Number(getComputedStyle(el).opacity)>0 &&
      el.getBoundingClientRect().width > 10),'card face hidden or collapsed',label);
  }

  await rootFits(page,label);
  await shot(state);
}

async function verifyCommands(page, expected, context) {
  const buttons = page.locator('.compact-actions button');
  check(await buttons.count() === 1,'redundant selection controls',context);
  check(expected.test(await buttons.first().innerText()),'incorrect primary command',context);
  check(await page.locator('.compact-actions').evaluate(el=>getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)'), 'command strip has a background',context);
  return buttons.first().boundingBox();
}

async function verifyChoices(page, selector, context) {
  const group = page.locator(selector);
  check(await group.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'choices require sideways scrolling',context);
  const bounds=await group.boundingBox();
  for (const button of await group.locator('button').all()) {
    check(fitsX(await button.boundingBox(),bounds),'choice clipped: '+await button.innerText(),context);
    check(await button.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'choice text clipped',context);
  }
}

async function playScenario(page, context, mobile) {
  const tap = name => {
    const button = page.getByRole('button',{name}).first();
    return mobile ? button.tap() : button.click();
  };
  const shot = state => page.screenshot({path:'scripts/shots/arena-layout/'+context.replace(' ','-')+'-'+state+'.png'});
  const verify = state => verifyDuel(page,context,state,shot);
  try {
    await page.goto(process.env.URL);
    await page.evaluate(()=>document.fonts.ready);
    for(const name of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Arena']) await tap(name);
    await verifyMenu(page,context,shot);
    await tap('Puño de hierro');
    await verify('duel-r1');
    const idleCommand=await verifyCommands(page,/Pasar turno/i,context+' idle');
    await tap('Pulso básico');
    await verify('duel-selected');
    const selectedCommand=await verifyCommands(page,/Pasar turno/i,context+' target');
    check(Math.abs(idleCommand.x-selectedCommand.x)<1 && Math.abs(idleCommand.y-selectedCommand.y)<1 && Math.abs(idleCommand.width-selectedCommand.width)<1,'turn command moves when targeting',context);
    await tap('Apuntar a Cabeza');
    await tap('Pasar turno');
    if(await page.getByRole('button',{name:'Dejar pasar'}).isVisible()) {
      await verifyChoices(page,'.reaction-cards',context+' reaction');
      await shot('reaction');
      await tap('Dejar pasar');
    }
    await page.locator('.keep-cards').waitFor();
    await verifyChoices(page,'.keep-cards',context+' keep');
    await shot('keep');
    const keep=page.locator('.keep-cards button').first();
    if(await keep.count()) {
      await (mobile ? keep.tap() : keep.click());
      check(await keep.getAttribute('aria-pressed')==='true','keep choice not selected',context);
      await (mobile ? keep.tap() : keep.click());
    }
    await tap('Cerrar ronda');
    assert.match(await page.locator('.rail').innerText(),/R2/);
    await verify('duel-r2');
    await tap('Enfriar');
    await verify('duel-r2-cool');
    await verifyCommands(page,/Jugar ·/i,context+' cooling');
    await tap('Enfriar');
    await verifyCommands(page,/Pasar turno/i,context+' deselected');
    check(await page.locator('.socket[aria-pressed=true]').count()===0,'card stays selected',context);
    await tap('Salir'); await tap('Abandonar'); await tap('Arena'); await tap('Tutorial de combate');
    await verify('tutorial');
    await tap('Pulso básico');
    await verify('tutorial-aim');
    await verifyCommands(page,/Pasar turno/i,context+' tutorial target');
    await tap('Apuntar a Cabeza');
    await tap('Pasar turno');
    await page.locator('.reaction-cards').waitFor();
    await verifyChoices(page,'.reaction-cards',context+' tutorial reaction');
    await shot('tutorial-reaction');
    // Pass through every reaction window; the tutorial teaches the end-of-round decision separately.
    for(let step=0; step<4 && await page.locator('.reaction-cards').isVisible(); step++) await tap('Dejar pasar');
    await page.locator('.keep-cards').waitFor();
    await verifyChoices(page,'.keep-cards',context+' tutorial keep');
    await shot('tutorial-keep');
    console.log(context+' · menú, duelo R1/R2, selección y tutorial');
  } catch (err) {
    errors.push(context+': '+err.message);
    await shot('error').catch(()=>{});
  }
}

async function testBrowser(engine) {
  const browser = await (engine === chromium
    ? engine.launch({executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox']})
    : engine.launch());
  try {
    for (const [width,height] of viewports) {
      const mobile = width < 1000;
      const page = await browser.newPage({
        ...(mobile ? devices['iPhone 15 Pro'] : {}),
        viewport:{width,height}, deviceScaleFactor:1, reducedMotion:'reduce',
      });
      page.setDefaultTimeout(7000);
      try { await playScenario(page,engine.name()+' '+width+'x'+height,mobile); }
      finally { await page.close(); }
    }
  } finally { await browser.close(); }
}

for (const engine of engines) await testBrowser(engine);
assert.equal(errors.length,0,errors.join('\n'));
