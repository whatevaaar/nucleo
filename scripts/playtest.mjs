import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const mobile = process.env.MOBILE === '1';
const directory = mobile ? 'scripts/shots/mobile' : 'scripts/shots';
const viewport = mobile ? { width: 360, height: 800 } : { width: 1280, height: 820 };
mkdirSync(directory, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: process.env.CHROMIUM_PATH ? ['--disable-gpu'] : [],
});
async function test(seed, reload) {
  const p = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e));
  const click = (name) => p.getByRole('button', { name }).first().click();
  const shot = async (name) => {
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= window.innerWidth));
    await p.screenshot({ path: directory + '/' + name + '.png' });
  };
  await p.clock.setFixedTime(seed);
  await p.goto(process.env.URL || 'http://127.0.0.1:4173/');
  await p.waitForSelector('.coins');
  await p.evaluate(() => document.fonts.ready);
  await shot('incubadora');
  await click('Oso');
  await click('Escuchar su recuerdo');
  await click('Elegir a Oso');
  await p.getByRole('textbox').fill('Riko');
  await shot('nombre');
  await click(/^Es /);
  await p.waitForSelector('.pet');
  await shot('casa');
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [360, 800],
  ]) {
    await p.setViewportSize({ width, height });
    const controls = await p.locator('.scene .hot').all();
    for (const control of controls) {
      const rect = await control.boundingBox();
      assert.ok(rect && rect.height >= 44 && rect.x >= 0 && rect.x + rect.width <= width);
    }
    await shot(width === 360 ? 'cel' : 'cel' + width);
  }
  await p.setViewportSize(viewport);
  await click('Armar');
  await p.waitForSelector('.slot-opt');
  await p.evaluate(() => document.fonts.ready);
  await shot('taller');
  await p.setViewportSize({ width: 360, height: 800 });
  await shot('tallerMovil');
  await p.setViewportSize(viewport);
  await p.getByText('Martillo hidráulico', { exact: true }).last().click();
  await click('Equipar');
  await click('Volver al banco');
  await shot('banco');
  await click('Arena');
  await p.waitForSelector('.rival');
  await shot('liga');
  await click('Chatarra');
  await p.waitForSelector('.match');
  await shot('arena');
  await p.setViewportSize({ width: 360, height: 800 });
  await shot('movil');
  const firstPlayable = p.locator('.card-tile:enabled').first();
  await firstPlayable.click();
  await p.waitForSelector('.chosen');
  await shot('accion');
  await click('Cancelar');
  for (const width of [320, 390, 768]) {
    await p.setViewportSize({ width, height: 844 });
    await shot('arena' + width);
    assert.ok(
      await p
        .locator('.card-name')
        .evaluateAll((names) =>
          names.every(
            (n) => n.scrollWidth <= n.clientWidth + 1 && n.scrollHeight <= n.clientHeight + 1,
          ),
        ),
    );
  }
  await p.setViewportSize(viewport);
  const visible = (c) => p.locator(c).first().isVisible();
  let reaction = false;
  for (let i = 0; i < 40; i++) {
    if (await visible('.arena-result')) break;
    if (await visible('.keep-bar')) {
      await click('Cerrar ronda');
      continue;
    }
    if (await visible('.reaction-bar')) {
      if (!reaction) {
        const t = await p.locator('.intention-banner').innerText();
        await p.reload();
        await p.waitForSelector('.reaction-bar');
        if (t !== (await p.locator('.intention-banner').innerText())) throw Error('reaction lost');
        reaction = true;
      }
      await p.locator('.btn--react').first().click();
      continue;
    }
    let card;
    for (const text of ['Aplastar', 'Perforante', 'Ráfaga', 'Pulso básico']) {
      card = p.locator('.card-tile:enabled').filter({ hasText: text }).first();
      if (await card.isVisible()) break;
    }
    if (!(await card.isVisible()) || (reload && !reaction && i === 0)) {
      await click('Pasar turno');
      continue;
    }
    await card.click();
    await p.locator('.target-btn').first().click();
    await click('Confirmar');
  }
  await shot(reload ? 'derrota' : 'premios');
  console.log('reactionReload', reaction, await p.locator('.arena-result').innerText());
  const win = await visible('.reward-btn');
  if (win) await click('Interceptor');
  await click('Al taller');
  await p.waitForSelector('.home');
  await p.reload();
  await p.waitForSelector('.home');
  if (await visible('.warning')) {
    await p.locator('.warning').click();
    await p.locator('.tray').getByText('Reparar gratis').click();
  }
  await click('Recuerdos');
  console.log(await p.locator('.tray').innerText());
  assert.deepEqual(errors, []);
  if (reload) assert.ok(reaction);
  if (win) {
    await click('Volver al banco');
    await click('Armar');
    await p.getByText('Interceptor', { exact: true }).first().click();
    await click('Equipar');
    await click('Volver al banco');
    await click('Arena');
    await click('Chatarra');
    await p.waitForSelector('.match');
  }
  await p.close();
  return win;
}
try {
  await test(1800000000000, true);
  assert.ok(await test(1800000000001, false));
} finally {
  await browser.close();
}
