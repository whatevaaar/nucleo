import { completePractice } from './complete-practice-ui.mjs';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--disable-gpu'],
});
const url = process.env.URL ?? pathToFileURL(resolve('Nucleo-Mazos.html')).href;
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
      await p.screenshot({ path: 'scripts/shots/' + name + width + '.png' });
    };
    await p.clock.setFixedTime(1800000000001);
    await p.goto(url);
    await click('Oso');
    await click('Escuchar su recuerdo');
    await click('Elegir a Oso');
    await p.locator('input').fill('Tuerca');
    await click(/^Es /);
    await p.locator('.meet').click();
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
    await completePractice(p);
    await click('Armar');
    await click('Mazos ·');
    await p.getByLabel('Cargar mazo').selectOption('Chatarrero');
    await p.getByLabel('Nombre del mazo').fill('Mi taller');
    if (width === 360) await click('Mi mazo ·');
    await click('Ver Guardia');
    await p.locator('.magnify [data-action=guardia]').waitFor();
    await p.locator('.close-gallery').click();
    await click('Ver Metralla');
    await p.locator('.close-gallery').click();
    assert.equal(await p.locator('.take-out').count(),10);
    await click('Quitar Metralla');
    await p.locator('.program-grid .add:enabled').first().click();
    await shot('mazos');
    await click('Guardar y usar');
    await click(/^Chasis$/);
    await shot('chasis');
    await click('Felino');
    await click(/^Piezas$/);
    assert.equal(await p.locator('.slot-opt--active').count(),1);
    await click(/^Chasis$/);
    assert.match(await p.locator('.frames [aria-pressed=true]').innerText(),/Felino/i);
    await click('Equipar · Mi taller');
    await click('Mazos ·');
    const choose = name => p.getByLabel('Cargar mazo').selectOption(name);
    await choose('Fortaleza');
    await click('Actualizar y usar');
    await click(/^Chasis$/);
    await click('Tanque');
    await click('Equipar · Fortaleza');
    await p.locator('main[data-saving="false"]').waitFor();
    await p.reload();
    await click('Armar');
    await click('Mazos ·');
    await choose('Mi taller');
    await p.getByText(/Este mazo equipa Radar de lince/).waitFor();
    await click('Actualizar y usar');
    await click(/^Chasis$/);
    await p.locator('.frames button[aria-pressed=true]').filter({hasText:'Felino'}).waitFor();
    await shot('felino');
    await click('Volver al banco');
    await p.locator('main[data-saving="false"]').waitFor();
    await p.reload();
    await click('Arena');
    await p.getByText('Mazos · Mi taller', { exact: false }).waitFor();
    await click('Chatarra');
    await p.locator('.piles summary').click();
    await shot('pilas');
    await p.locator('.piles summary').click();
    await click('Pasar turno');
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
