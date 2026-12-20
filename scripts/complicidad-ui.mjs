import { compareScene } from './visual.mjs';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--disable-gpu'],
});
const url = process.env.URL ?? pathToFileURL(resolve('Nucleo-Complicidad.html')).href;
mkdirSync('scripts/shots', { recursive: true });
try {
  for (const width of [360, 1280]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 360 ? 800 : 820 },
      hasTouch: width === 360,
      isMobile: width === 360,
    });
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    const click = (name) => p.getByRole('button', { name }).first().click();
    const shot = async (name) => {
      await p.evaluate(() => window.scrollTo(0, 0));
      assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth), name);
      const png = await p.screenshot({ path: 'scripts/shots/' + name + width + '.png' });
    if (width === 360 && name === 'armado') await compareScene(p, 'armado360', png);
    };
    await p.clock.setFixedTime(1800000000001);
    await p.goto(url);
    await click('Oso');
    await click('Escuchar su recuerdo');
    await click('Elegir a Oso');
    await p.locator('input').fill('Tuerca');
    await click(/^Es /);
    await p.locator('.meet').click();
    await p.locator('.talk').waitFor();
    for (const [w,h] of width===360 ? [[320,568],[844,390],[360,800]] : [[1280,820]]) {
      await p.setViewportSize({width:w,height:h});
      const robot=await p.locator('.pet .riko').boundingBox();
      const controls=await p.locator('.tray').boundingBox();
      assert.ok(robot.width>85 && robot.y>=0 && robot.y+robot.height<=h+1);
      assert.ok(robot.y+robot.height<=controls.y+1 || robot.x+robot.width<=controls.x+1);
      await p.screenshot({path:'scripts/shots/juego-'+w+'.png'});
    }
    for (let i = 1; i <= 3; i++) {
      const pattern = await p.locator('.notes span').allTextContents();
      assert.equal(pattern.length, i + 2);
      for (const c of pattern) await click(c);
      if (i === 1) {
        await p.getByLabel('Cómo quieres que te llame').fill('Emi');
        await click('Díselo a Tuerca');
      }
      await p.getByText('Vínculo ' + (10 + 8 * i), { exact: false }).waitFor();
      if (i === 1) await shot('ritmo');
    }
    await p.locator('.practice summary').click();
    await click('Puntería');
    await click('Volver al banco');
    await click('Armar');
    await p.getByText('Martillo hidráulico', { exact: true }).last().click();
    assert.match(await p.locator('.trade').innerText(),/Pierdes 1 reacción/);
    await click('Ver impacto');
    assert.match(await p.locator('.deck-delta .gain').innerText(), /2× Aplastar/);
    assert.ok(await p.locator('.deck-delta .loss .scene-art').count());
    await p.screenshot({path:'scripts/shots/impacto' + width + '.png'});
    assert.ok(!await p.locator('.kit-curve').isVisible());
    await p.locator('.kit-analysis summary').click();
    await p.locator('.kit-curve').waitFor();
    await p.locator('.kit-curve').scrollIntoViewIfNeeded();
    assert.ok(await p.locator('.bench-stage').evaluate(el=>el.getBoundingClientRect().bottom>0));
    await click('Ver piezas');
    await shot('armado');
    await click('Equipar');
    await click('Volver al banco');
    await click('Arena');
    await click('Chatarra');
    await click('Pasar turno');
    while (await p.locator('.reaction-bar').isVisible()) await click('Dejar pasar');
    await click('Cerrar ronda');
    await p.locator(".deal-layer .card-flight").first().waitFor({state:"attached"});
    assert.equal(await p.locator(".deal-layer").evaluate(el => getComputedStyle(el).pointerEvents),"none");
    await p.evaluate(() => Promise.all(document.getAnimations().filter(a=>a.effect.target.closest(".deal-layer, .drawn")).filter(a=>Number.isFinite(a.effect.getComputedTiming().endTime)).map(a=>a.finished.catch(()=>{}))));
    await p.locator('.guard-tip').waitFor();
    await shot('guardia');
    if (width === 360)
      assert.ok(
        await p
          .locator('.arena-controls button')
          .evaluate((el) => el.getBoundingClientRect().bottom <= window.innerHeight),
      );
    await p.locator('.card-tile:enabled').filter({ hasText: 'Aplastar' }).first().click();
    await p.locator('.target-btn').first().click();
    assert.match(await p.locator('.preview-list').innerText(), /bloquea 16/);
    await p.locator('.target-btn.opening').click();
    assert.match(await p.locator('.preview-list').innerText(), /Guardia abierta/);
    await shot('apertura');
    await click('Cancelar');
    await p.locator('.call').click();
    await p.locator('.offer').first().waitFor();
    await shot('senal');
    await p.locator('.signal-sheet header button').click();
    await p.locator('.call').click();
    const offered = await p.locator('.offer').first().innerText();
    await p.locator('.offer').first().click();
    await p.locator('.from-signal').waitFor();
    const signaled = p.locator('[data-uid]').filter({ has: p.locator('.from-signal') });
    const uid = await signaled.getAttribute('data-uid');
    assert.ok(uid);
    await p.locator('main[data-saving="false"]').waitFor();
    await p.reload();
    assert.equal(await signaled.getAttribute('data-uid'), uid);
    await p.locator('.from-signal').waitFor();
    assert.equal(await p.locator('.call').count(), 0);
    assert.deepEqual(errors, []);
    console.log('OK', width, offered);
    await p.close();
  }
} finally {
  await browser.close();
}
