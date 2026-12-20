import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--disable-gpu'],
});
const url = process.env.URL ?? pathToFileURL('Nucleo-Complicidad.html').href;
try {
  for (const [width, height, seed] of [
    [1024, 400, 5],
    [844, 390, 2],
    [932, 340, 5],
    [390, 844, 2],
    [1366, 768, 5],
    [768, 302, 2],
    [1024, 472, 5],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 1100,
      isMobile: width < 1100,
      reducedMotion: 'reduce',
    });
    p.setDefaultTimeout(4000);
    await p.clock.setFixedTime(1800000000000 + seed);
    await p.goto(url);
    const click = (name) => p.getByRole('button', { name }).first().click();
    for (const name of ['Oso', 'Escuchar', 'Elegir a Oso', /^Es /, 'Arena', 'Chatarra'])
      await click(name);
    await p.evaluate(() => document.fonts.ready);
    const initial = await p.locator('.identity').first().textContent();
    const card = (id) => p.locator('.drawn [data-card="' + id + '"]').first();
    const inspect = async (id) => {
      const c = card(id);
      await c.click();
      assert.equal(await c.getAttribute('aria-pressed'), 'true');
      assert.equal(await p.locator('.identity').first().textContent(), initial);
      const result = await c.evaluate((el) => {
        const frame = el.querySelector('.cart'),
          box = frame.getBoundingClientRect(),
          hand = el.closest('.drawn').getBoundingClientRect();
        const outline = parseFloat(getComputedStyle(frame).outlineWidth) || 0;
        return {
          top: box.top - outline - hand.top,
          bottom: hand.bottom - box.bottom - outline,
          space:
            box.top - outline - document.querySelector('.decision').getBoundingClientRect().bottom,
          overflow: document.documentElement.scrollWidth - innerWidth,
          font: getComputedStyle(frame.querySelector('.title')).fontFamily,
          collisions: [...document.querySelectorAll('.part,.drawn .title,.drawn .readout')]
            .filter((n) => n.scrollWidth > n.clientWidth + 2 || n.scrollHeight > n.clientHeight + 3)
            .map((n) => n.textContent),
        };
      });
      assert.ok(
        result.top >= -1 && result.bottom >= -1 && result.space >= -1 && result.overflow <= 0,
        width + ' ' + JSON.stringify(result),
      );
      assert.match(result.font, /Nucleo/);
      assert.deepEqual(result.collisions, [], width + ' ' + JSON.stringify(result));
    };
    if (seed === 5) {
      await inspect('marcar');
      await click('Cancelar');
      await inspect('esquivar');
      assert.match(await p.locator('.reaction-advice').textContent(), /Sin ataques compatibles/);
      await click('Cancelar');
    }
    await inspect(seed === 5 ? 'blindaje-reactivo' : 'esquivar');
    assert.equal(await p.locator('.boost,.confirm,.target-btn').count(), 0);
    assert.match(
      await p.locator('.reaction-advice').textContent(),
      seed === 5 ? /Misil/ : /Ráfaga/,
    );
    await p.screenshot({path:'scripts/shots/reaccion-'+width+'.png'});
    if (width === 390) {
      await click('Pasar y usar Esquivar');
      await p.locator('.keep-bar').waitFor();
      await p.close();
      continue;
    }
    await click('Decidir al pasar');
    const option = p.locator('.btn--react');
    assert.equal(await option.count(), 1);
    assert.match(await option.textContent(), seed === 5 ? /Blindaje/ : /Esquivar/);
    await option.click();
    await p.locator('.keep-bar').waitFor();
    assert.notEqual(await p.locator('.identity').first().textContent(), initial);
    console.log('OK', width, height);
    await p.close();
  }
} finally {
  await browser.close();
}
