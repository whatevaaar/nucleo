import { compareScene } from './visual.mjs';
import { checkTypography } from './typography.mjs';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
async function dragPulse(page) {
  const session = await page.context().newCDPSession(page);
  const center = async selector => {
    const box = await page.locator(selector).first().boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const start = await center('.backups button');
  const end = await center('.enemy .part');
  const touch = (type, touchPoints) => session.send('Input.dispatchTouchEvent', {type, touchPoints});
  await touch('touchStart', [start]);
  for (let step = 1; step <= 12; step++) {
    await touch('touchMove', [{
      x: start.x + (end.x - start.x) * step / 12,
      y: start.y + (end.y - start.y) * step / 12,
    }]);
  }
  await touch('touchEnd', []);
  await session.detach();
}

async function checkInspection(page, fits, width, height) {
  const core = page.locator('.backups button').first();
  await core.dispatchEvent('pointerdown', { pointerType: 'touch' });
  await page.locator('dialog.lens:modal').waitFor();
  await core.dispatchEvent('pointerup', {pointerType:'touch'});
  await fits('.lens');
  await fits('.lens footer');
  assert.match(await page.locator('.lens b').innerText(), /Cabeza/);
  if ([320,390,844,1366].includes(width)) {
    const png = await page.screenshot({path:'scripts/shots/lectura-'+width+'.png'});
    if (width === 320) await compareScene(page, 'lectura320', png);
  }
  await page.getByRole('button',{name:'Cerrar carta'}).click();
  assert.equal(await page.locator('.lens,.brief').count(), 0);
}

async function checkExit(page, click, fits, width, height) {
  await click('Salir');
  const dialog = page.locator('dialog.quit:modal');
  await dialog.waitFor();
  await fits('.quit');
  const box = await dialog.boundingBox();
  assert.ok(Math.abs(box.x * 2 + box.width - width) < 3);
  assert.ok(Math.abs(box.y * 2 + box.height - height) < 3);
  for (const button of await dialog.getByRole('button').all()) {
    const rect = await button.boundingBox();
    assert.ok(rect.height >= 44 && rect.x >= 0 && rect.x + rect.width <= width);
  }
  await click('Seguir');
  assert.equal(await dialog.count(), 0);
  await click('Salir');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--disable-gpu'],
});
const url = process.env.URL ?? pathToFileURL('Nucleo-Complicidad.html').href;
try {
  for (const [width, height] of [
    [1366, 768],
    [844, 390],
    [320, 568],
    [360, 640],
    [375, 812],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 900,
      isMobile: width < 900,
      reducedMotion: 'reduce',
    });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(3000);
    await p.clock.setFixedTime(1800000000001);
    await p.goto(url);
    const click = (name) => p.getByRole('button', { name }).first().click();
    const fits = async (selector) => {
      const rect = await p.locator(selector).first().boundingBox();
      assert.ok(
        rect &&
          rect.x >= -1 &&
          rect.y >= -1 &&
          rect.width + rect.x <= width + 1 &&
          rect.height + rect.y <= height + 1,
        width + ' ' + selector + ' ' + JSON.stringify(rect),
      );
    };
    await click('Oso');
    await click('Escuchar su recuerdo');
    await click('Elegir a Oso');
    await click(/^Es /);
    await fits('.pet');
    const tapStyle = await p.locator('.pet').evaluate(el => getComputedStyle(el).webkitTapHighlightColor);
    assert.equal(tapStyle, 'rgba(0, 0, 0, 0)');
    await click('Arena');
    assert.ok(await p.locator('.scene').evaluate(el => el.inert));
    await p.locator('.tray').evaluate(el => { el.scrollTop = el.scrollHeight; });
    await fits('.tray .exit');
    await p.locator('.tray').evaluate(el => { el.scrollTop = 0; });
    await click('Mazos ·');
    await fits('dialog.binder');
    const filters = p.locator('.collection .deck-tools button');
    await filters.nth(1).click();
    await p.mouse.move(0, 0);
    const colors = await filters.evaluateAll(nodes => nodes.map(el => getComputedStyle(el).backgroundColor));
    assert.notEqual(colors[0], colors[1], 'El filtro activo se confunde con los demás');
    await filters.first().click();
    await click('Ver Inyección');
    await fits('.magnify .cart');
    if (width === 390) {
      await p.screenshot({path:'scripts/shots/galeria.png'});
      await click('Carta siguiente');
      assert.equal(await p.locator('.magnify [data-action=inyeccion]').count(),0);
      await click('Carta anterior');
      await p.locator('.magnify [data-action=inyeccion]').waitFor();
      await p.keyboard.press('Escape');
      await p.locator('.magnify').waitFor({state:'hidden'});
      await fits('dialog.binder');
      await click('Ver Inyección');
    }
    await checkTypography(p);
    if (width === 1366) {
      const unique = await p.locator('.magnify .scene-art').evaluate(async (el) => {
        const style = getComputedStyle(el);
        if (style.backgroundSize !== '900% 600%') throw Error('Escala del atlas incorrecta');
        const image = new Image();
        image.src = style.backgroundImage.slice(5, -2);
        await image.decode();
        if (image.width !== 2304 || image.height !== 1536) throw Error('Atlas incompleto');
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 32;
        const ctx = canvas.getContext('2d');
        const cells = new Set();
        for (let y = 0; y < 6; y++)
          for (let x = 0; x < 9; x++) {
            ctx.drawImage(image, x * 256, y * 256, 256, 256, 0, 0, 32, 32);
            cells.add(canvas.toDataURL());
          }
        return cells.size;
      });
      assert.equal(unique, 54, 'Ilustraciones repetidas');
    }
    await p.locator('.close-gallery').click();
    await p.getByLabel('Coste', { exact: true }).selectOption('0');
    assert.ok(await p.locator('.inspect').count());
    assert.ok((await p.locator('.inspect .charge').allTextContents()).every((v) => v === '0'));
    await p.locator('.binder .deck-tools button').first().click();
    await click('Chatarra');
    await fits('.arena-controls button');
    assert.ok(await p.locator('.pass-quiet').isVisible());
    if (await p.locator('.player [data-critical=true]').count())
      assert.match(await p.locator('.break-warning').innerText(),/En riesgo/);
    await checkExit(p, click, fits, width, height);
    await checkInspection(p, fits, width, height);
    if (width === 1366) {
      await p.locator('.backups button').first().focus();
      await p.keyboard.down('i');
      await fits('.lens');
      await p.keyboard.up('i');
      await fits('.lens');
      await p.keyboard.press('Escape');
      assert.equal(await p.locator('.lens,.brief').count(), 0);
    }
    await fits('.drawn button:last-child');
    await fits('.backups button:last-child');
    if (width === 390) {
      const buttons = p.locator('.drawn button');
      const core = p.locator(".backups button").first();
      await core.dispatchEvent('pointerdown',{pointerType:'touch'});
      await core.dispatchEvent('pointercancel',{pointerType:'touch'});
      await buttons.first().dispatchEvent('pointerdown',{pointerType:'touch'});
      await buttons.first().dispatchEvent('pointermove',{pointerType:'touch',clientX:80});
      await buttons.first().dispatchEvent('pointerup',{pointerType:'touch',clientX:80});
      await p.waitForTimeout(400);
      assert.equal(await p.locator('.lens,.brief').count(),0);
    }
    if(width===390) await p.screenshot({path:"scripts/shots/prevencion.png"});
    assert.ok(await p.locator('.enemy .hp[data-quiet=true]').count());
    assert.equal(await p.locator('.part[data-threat=true] .hp[data-quiet=true]').count(),0);
    await click('Pulso básico');
    assert.equal(await p.locator('.enemy .hp[data-quiet=true]').count(),0);
    if(width===390) await p.screenshot({path:"scripts/shots/riesgo.png"});
    await fits('.ring .fighter');
    assert.ok(await p.locator('.aim .riko [data-accent=legal]').count());
    await click('Apuntar a Cabeza');
    assert.equal(await p.locator('.aim .riko [data-accent=focus]').getAttribute('data-slot'), 'head');
    assert.match(await p.locator('.preview-list').innerText(), /52→/);
    await fits('.decision .confirm');
    await fits('.read-card .scene-art');
    assert.ok((await p.locator('.read-card').boundingBox()).width>=40);
    if (width === 390) {
      const other = p.locator('.backups button').last();
      const session = await p.context().newCDPSession(p);
      const box = await other.boundingBox();
      const point = {x:box.x+box.width/2,y:box.y+box.height/2};
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      await p.locator('dialog.lens:modal').waitFor();
      await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await session.detach();
      assert.match(await p.locator('#reader-name').innerText(),/Enfriar/i);
      assert.equal(await p.locator('.socket[aria-pressed=true]').count(),0);
      await click('Carta anterior');
      assert.match(await p.locator('#reader-name').innerText(),/Pulso básico/i);
      await click('Cerrar carta');
      assert.equal(await p.locator('.spot[aria-pressed=true]').getAttribute('data-slot'),'head');
      await click('Ampliar carta');
      await click('Carta siguiente');
      await p.locator('.lens footer .btn--primary').click();
      assert.equal(await p.locator('.backups button').last().getAttribute('aria-pressed'),'true');
      await click('Pulso básico');
      await click('Apuntar a Cabeza');
    }
    if ([390,844,1366].includes(width)) {
      const aim = await p.screenshot({path: 'scripts/shots/apuntar-' + width + '.png'});
      if (width === 390) await compareScene(p,'apuntar390',aim);
    }
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth), "ancho al apuntar "+width);
    assert.ok(await p.locator('.aim-line path').getAttribute('d'));
    assert.ok(
      await p
        .locator('.decision')
        .evaluate(
          (e) =>
            e.getBoundingClientRect().bottom <=
            document.querySelector('.drawn button').getBoundingClientRect().top + 1,
        ),
      'decisión ' + width,
    );
    await fits('.backups button:last-child');
    await fits('.ring');
    assert.ok(
      await p
        .locator('.enemy .hp')
        .first()
        .innerText()
        .then((t) => t.includes('→')),
    );
    assert.ok(
      await p.locator('.ring').evaluate((e) => {
        const a = e.getBoundingClientRect(),
          b = document.querySelector('.dock').getBoundingClientRect();
        return a.bottom <= b.top + 1 || a.right <= b.left + 1;
      }),
      'solapamiento ' + width,
    );
    const hp = (await p.locator('.enemy .hp').first().innerText()).split('→')[1];
    await click('Cancelar');
    assert.equal(await p.locator('.enemy .hp').first().innerText(), '52/52');
    if (width > 900)
      await p.locator('.backups button').first().dragTo(p.locator('.enemy .part').first());
    else if (width === 390) await dragPulse(p);
    else {
      await click('Pulso básico');
      await p.locator('.enemy .part').first().click();
    }
    if (width === 390) await p.locator('.confirm').tap();
    else await click('Confirmar');
    const fx = p.locator('.combat-fx');
    assert.equal(await fx.isVisible(), false);
    if (width === 390) {
      await p.emulateMedia({reducedMotion:'no-preference'});
      const trail = fx.locator('.trail').first();
      assert.equal(await fx.locator(".hit-frames path").count(),3);
      assert.equal(await p.locator(".fighter[data-side=player] .riko").evaluate(el => getComputedStyle(el).animationName),"gun-recoil");
      await p.evaluate(()=>document.getAnimations().filter(a=>a.effect.target.closest(".ring")).forEach(a=>{a.pause(); a.currentTime=285;}));
      await p.screenshot({path:"scripts/shots/contacto.png"});
      assert.equal(await trail.evaluate(el => getComputedStyle(el).animationName), 'bolt');
      await click('Animaciones rápidas');
      assert.equal(await trail.evaluate(el => getComputedStyle(el).animationDuration), '0.25s');
      await p.emulateMedia({reducedMotion:'reduce'});
    }
    assert.equal(await p.locator('.enemy .hp').first().innerText(), hp + '/52');
    assert.ok(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight + 1,
      ),
      'scroll ' + width,
    );
    const energy = p.locator('.player .identity span');
    assert.match(await energy.textContent(), /ϟ\s*2$/);
    for (const remaining of [1, 0]) {
      await click('Pulso básico');
      await p.locator('.enemy .part').first().click();
      await click('Confirmar');
      assert.ok((await energy.textContent()).endsWith(String(remaining)));
    }
    const pulse = p.getByRole('button', { name: /Pulso básico/i });
    assert.ok(await pulse.isDisabled());
    assert.match(await pulse.getAttribute('aria-label'), /Falta energía/);
    await click('Pasar turno');
    while (await p.locator('.reaction-bar').count()) await click('Dejar pasar');
    await fits('.keep-bar .btn--primary');
    await click('Cerrar ronda');
    await fits('.arena-controls button');
    assert.ok(await pulse.isEnabled());
    assert.match(await energy.textContent(), /ϟ\s*3$/);
    assert.deepEqual(errors, []);
    console.log('OK', width, height);
    await p.close();
  }
} finally {
  await browser.close();
}
