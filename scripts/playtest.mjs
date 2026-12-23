import { completePractice } from './complete-practice.mjs';
import { compareScene } from './visual.mjs';
import { checkTypography } from './typography.mjs';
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
async function test(seed, lose) {
  const p = await browser.newPage({ viewport, reducedMotion: 'reduce', hasTouch: mobile, isMobile: mobile });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e));
  const click = (name) => p.getByRole('button', { name }).first().click();
  const shot = async (name) => {
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= window.innerWidth));
    await checkTypography(p);
    const png = await p.screenshot({ path: directory + '/' + name + '.png' });
    if (mobile && name === 'premios') await compareScene(p, 'premios360', png);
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
  if (lose) {
    await completePractice(p);
    await click('Armar');
    await p.waitForSelector('.slot-opt');
    await p.evaluate(() => document.fonts.ready);
    await shot('taller');
    await p.setViewportSize({ width: 360, height: 800 });
    await shot('tallerMovil');
    for (const spot of await p.locator('.part-map button').all()) {
      await spot.click();
      const slot = await spot.getAttribute('data-slot');
      assert.equal(await p.locator('.part-map [data-accent=focus]').getAttribute('data-slot'), slot);
      assert.equal(await p.locator('.slot-block').count(), 1);
      assert.equal(await p.locator('.slot-opt--active').count(), 1);
    }
    await click('Ver Brazo der.');
    const hammer = p.locator('.slot-opt').filter({hasText:'Martillo hidráulico'});
    await hammer.click();
    assert.equal(await p.locator('.comparison strong').count(), 2);
    for (const width of [320, 360, 390]) {
      await p.setViewportSize({width, height: 740});
      const actions = await p.locator('.taller-actions button').evaluateAll(buttons =>
        buttons.map(b => b.getBoundingClientRect().top));
      assert.ok(Math.max(...actions) - Math.min(...actions) < 3, 'Acciones del taller en dos filas');
      await shot('prueba-' + width);
    }
    await click('Restaurar pieza');
    assert.equal(await p.locator('.comparison strong').count(), 1);
    assert.ok(await p.locator('.taller-actions .btn--primary').isDisabled());
    await p.setViewportSize(viewport);
    await p.getByText('Martillo hidráulico', { exact: true }).last().click();
    await click('Equipar');
    await click('Volver al banco');
    await shot('banco');
  }
  await click('Arena');
  await p.waitForSelector('.rival');
  await shot('liga');
  await click('Chatarra');
  await p.waitForSelector('.match');
  await shot('arena');
  await p.setViewportSize({ width: 360, height: 800 });
  await shot('movil');
  await click('Pulso básico');
  await p.locator('.socket[aria-pressed=true]').waitFor();
  await shot('accion');
  await click('Pulso básico');
  for (const width of [320, 390, 768]) {
    await p.setViewportSize({ width, height: 844 });
    await shot('arena' + width);
    const cards = p.locator('.drawn .cart');
    const clipped = await p.locator('.drawn .title').evaluateAll(titles => titles
      .filter(t => t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 2)
      .map(t => t.innerText));
    assert.deepEqual(clipped, [], 'Título recortado a ' + width);
    assert.ok(await cards.count());
    assert.ok(await cards.evaluateAll(nodes => nodes.every(el => {
      const box = el.getBoundingClientRect();
      return box.width > 0 && box.left >= 0 && box.right <= innerWidth + 1;
    })));
  }
  if (!mobile) {
    await p.setViewportSize({width: 1363, height: 936});
    await shot('arena1363');
    const first = p.locator('.drawn .socket').first();
    const edge = await first.boundingBox();
    assert.ok(edge && edge.x >= 0 && edge.x + edge.width <= 1363, 'Primera carta visible en escritorio');
    await first.focus();
    const focused = await first.boundingBox();
    assert.ok(focused && focused.x >= 0 && focused.x + focused.width <= 1363, 'Primera carta enfocada sin recorte');
    await first.blur();
  }
  await p.setViewportSize(viewport);
  const stageHeight = (await p.locator('.ring').boundingBox()).height;
  await playDuel(p, click, lose);
  if (!mobile) {
    const endHeight = (await p.locator('.ring').boundingBox()).height;
    assert.ok(Math.abs(stageHeight - endHeight) <= 2, 'El escenario no cambia de escala al terminar');
  }
  assert.ok(await p.locator('.last-word').isVisible());
  assert.match(await p.locator('.last-word').innerText(), /Riko/i);
  await shot(lose ? 'derrota' : 'premios');
  const outcome = lose ? 'Derrota' : 'Victoria';
  assert.equal(await p.locator('.reward-btn').count(), lose ? 0 : 3);
  if (!lose) {
    assert.equal(await p.locator('.reward-btn .scene-art').count(),3);
    const families=await p.locator('.reward-btn').evaluateAll(nodes=>nodes.map(n=>n.dataset.family));
    assert.equal(families[0],'Overclock');
    assert.equal(new Set(families).size,3);
    assert.equal(await p.locator('.reward-btn').first().getAttribute('data-new'),'true');
    await p.getByText('¡Primera victoria!',{exact:true}).waitFor();
    assert.match(await p.locator('.reward-btn').first().innerText(),/★/);
    const skip = await p.locator('.skip-reward').boundingBox();
    assert.ok(skip.height >= 44 && skip.width >= 44);
    if (!mobile) {
      const workshop = await p.getByRole('button', {name:'Al taller'}).boundingBox();
      assert.ok(workshop && workshop.y + workshop.height <= viewport.height, 'Acciones de recompensa visibles');
    }
    assert.ok(await p.locator('.reward-btn').evaluateAll(nodes =>
      nodes.every(node => node.scrollWidth <= node.clientWidth + 1)));
    await claim(p, click);
  }
  await click('Al taller');
  await p.locator('.home').waitFor();
  await p.locator('main[data-saving="false"]').waitFor();
  await p.reload();
  await click('Recuerdos');
    await p.locator('.album-history summary').click();
  assert.ok((await p.locator('.tray').innerText()).includes(outcome + ' ante Chatarra Novata'));
  await click('Volver al banco');
  await p.locator('.warning').click();
  await p.locator('.tray').getByRole('button',{name:'Reparar gratis',exact:true}).click();
  await click('Arena');
  if (!lose) {
    await click('Mazos ·');
    await p.getByText(/Colección.*31/i).first().waitFor({ state: 'attached' });
    await p.locator('.binder .deck-tools button').first().click();
  }
  await click('Chatarra');
  await p.locator('.match').waitFor();
  assert.deepEqual(errors, []);
  console.log(outcome, viewport.width, 'OK');
  await p.close();
}

async function claim(p, click) {
  const choices = p.locator('.reward-btn');
  const offered = await choices.allTextContents();
  await p.locator('main[data-saving="false"]').waitFor();
  await p.reload();
  await click('Arena');
  await click('Elegir recompensa pendiente');
  assert.deepEqual(await choices.allTextContents(), offered);
  if (mobile) {
    // Simular un aborto real de la transacción del premio en esta pestaña aislada.
    await p.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function (value, ...args) {
        const request = put.call(this, value, ...args);
        if (this.name === 'saves' && value.reward) {
          IDBObjectStore.prototype.put = put;
          this.transaction.abort();
        }
        return request;
      };
    });
  }
  await choices.first().click();
  await p.locator('.claim-reader').waitFor();
  assert.equal(await choices.count(),3);
  await p.screenshot({path:directory+'/eleccion.png'});
  if (mobile) {
    await p.setViewportSize({width:844,height:390});
    for(const selector of ['.claim-reader .cart-expanded','.claim-reader .btn--primary','.claim-reader .btn:not(.btn--primary)']){
      const box=await p.locator(selector).boundingBox();
      assert.ok(box && box.x>=0 && box.y>=0 && box.x+box.width<=844 && box.y+box.height<=390,selector);
    }
    await p.screenshot({path:directory+'/eleccion-horizontal.png'});
    await p.setViewportSize(viewport);
  }
  await click('Volver a comparar');
  await choices.first().click();
  await click('Reclamar carta');
  if (mobile) {
    await p.getByRole('alert').waitFor();
    assert.equal(await p.getByText(/Recompensa guardada/i).count(), 0);
    await click('Reintentar');
  }
  await p.getByText(/Recompensa guardada/i).waitFor();
  // Una sola lectura al aparecer la confirmación debe devolver el premio.
  const count = await p.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('nucleo');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const read = db.transaction('saves').objectStore('saves').get('active');
    db.close();
    return new Promise((resolve, reject) => {
      read.onsuccess = () => resolve(read.result?.library?.collection.length);
      read.onerror = () => reject(read.error);
    });
  });
  assert.equal(count, 31);
  await p.locator('main[data-saving="false"]').waitFor();
  await p.reload();
  await click('Recuerdos');
    await p.locator('.album-history summary').click();
  await click('Ver último duelo');
  await p.getByText(/Recompensa guardada/i).waitFor();
  assert.equal(await choices.count(), 0);
}

async function playDuel(p, click, lose) {
  let restored = false;
  for (let step = 0; step < 90; step++) {
    if (await p.locator('.arena-result').isVisible()) {
      if (lose) assert.ok(restored, 'Faltó recargar durante el duelo');
      return;
    }
    if (await p.locator('.keep-bar').isVisible()) {
      await click('Cerrar ronda');
    } else if (await p.locator('.reaction-bar').isVisible()) {
      if (!restored) {
        const intent = p.locator('.intention-banner');
        const before = await intent.innerText();
        await p.locator('main[data-saving="false"]').waitFor();
        await p.reload();
        await p.locator('.reaction-bar').waitFor();
        assert.equal(await intent.innerText(), before);
        restored = true;
      }
      await p.locator('.btn--react').first().click();
    } else {
      if (lose && !restored) {
        const round=await p.locator('.rail').innerText();
        await p.locator('main[data-saving="false"]').waitFor(); await p.reload();
        assert.equal(await p.locator('.rail').innerText(),round); restored=true;
      }
      await act(p, click, lose);
    }
  }
  assert.fail('Duelo sin resolver');
}

async function act(p, click, lose) {
  const card = p.locator('.card-tile:enabled:not(:has(.lock))').filter({
    hasText: /Arranque|Inyección|Frecuencia|Ráfaga|Pistón|Perforante|Corte|Refrigeración|Replegarse|Guardia|Pulso básico/i,
  }).first();
  if (lose || !(await card.isVisible())) return click('Pasar turno');
  await card.click();
  const coraza = await p.locator(".tactic-chip").filter({hasText:"Coraza"}).isVisible();
  const arm = p.locator(".enemy .target-btn[data-slot=leftArm]");
  const target = coraza && await arm.isVisible() ? arm : p.locator(".target-btn").first();
  if (await target.isVisible()) await target.click();
  else await click('Jugar');
}
async function tournament() {
  const p = await browser.newPage({ viewport, reducedMotion: 'reduce', hasTouch: mobile, isMobile: mobile });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on('pageerror', error => errors.push(error));
  const click = name => p.getByRole('button', { name }).first().click();
  // Fixed, winnable league fixture after the enemy-policy change; no game-state overrides.
  await p.clock.setFixedTime(1800000000152);
  await p.goto(process.env.URL || 'http://127.0.0.1:4173/');
  for (const label of ['Oso', 'Escuchar su recuerdo', 'Elegir a Oso', /^Es /]) await click(label);
  await completePractice(p);
  await click('Arena'); await click('Liga del Barrio');
  await click(/^Armar$/);
  await click('Volver a la liga');
  for (const [index, name] of ['Remache', 'Yunque', 'Remache'].entries()) {
    await p.locator('.league-board h2').filter({ hasText: name }).waitFor();
    assert.equal(await p.locator('.rival-voice span').innerText(),index===1?'Bruno':'Lía');
    assert.match(await p.locator('.rival-clue strong').innerText(),[/Lanzador/,/Doble martillo/,/Respuesta a tu/][index]);
    assert.match(await p.locator(".counter-kit").innerText(), [/Ojos compuestos/, /Cadena doble/, /Corvejones|Periscopio/][index]);
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await checkTypography(p);
    if (index===1) {
      await click('Fundición');
      await p.locator('.route-choice [aria-live]').filter({hasText:/30 calor/}).waitFor();
      await click('Refugio');
      await p.locator('.route-choice [aria-live]').filter({hasText:/12 escudo/}).waitFor();
      await click('Calle');
    }
    if (index===2) assert.match(await p.locator('.route-summary').innerText(),/Calle/);
    await p.screenshot({ path: directory + '/liga-' + index + '.png' });
    await click(/Pelear/);
    await p.locator('.match').waitFor();
    const venue = ['tianguis', 'viaducto', 'azoteas'][index];
    const backdrop = await p.locator('.ring').evaluate(el => getComputedStyle(el).backgroundImage);
    assert.ok(backdrop.includes(venue), backdrop);
    await p.screenshot({path:directory+'/combate-'+index+'.png'});
    await playDuel(p, click, false);
    assert.equal(await p.locator('.reward-btn').count(),3,'Liga '+index+' · '+await p.locator('.arena-result').innerText());
    await click('Omitir carta');
    await p.getByText(/Carta omitida/).waitFor();
    if (index === 0) {
      await p.locator('main[data-saving="false"]').waitFor();
      await p.reload();
      await click('Arena');
      await click('Liga del Barrio');
    } else {
      await click(index === 2 ? 'Ver copa' : /Liga ·/);
    }
  }
  await p.getByText('¡Campeones invictos!').waitFor();
  await checkTypography(p);
  const cup = await p.screenshot({ path: directory + '/copa.png' });
  if (mobile) await compareScene(p, 'copa360', cup, 80, 144);
  await click(/armar/i);
  await p.locator('.blueprints summary').click();
  const plans = await p.locator('.blueprints').innerText();
  assert.match(plans, /Lanzador de Lía\s+✓ Disponible/);
  assert.match(plans, /Reactor\s+✓ Disponible/);
  await p.getByText(/su pieza favorita/).first().waitFor();
  await click('Volver a la liga');
  await click('Nueva temporada');
  await click('Salir');
  await click('Abandonar');
  await p.getByText(/Retirada/).waitFor();
  assert.match(await p.locator('.rival-dialogue').innerText(),/guardé el lugar/);
  assert.equal(await p.locator('.league-record span').first().textContent(), '0/3 victorias · 1 derrota');
  await click('Volver al banco');
  await p.locator('.cup-shelf .league-cup').waitFor();
  await p.screenshot({path:directory+'/campeon.png'});
  await click(/te espera/i);
  await p.locator('.cup-ritual').waitFor();
  await p.screenshot({path:directory+'/ritual.png'});
  await click('Proponer un ritmo');
  await click('Volver juntos');
  await p.locator('main[data-saving="false"]').waitFor();
  await p.reload();
  await p.locator('.cup-shelf').waitFor();
  assert.equal(await p.getByRole('button',{name:/te espera/i}).count(),0);
  await click('Recuerdos');
    await p.locator('.album-history summary').click();
  assert.match(await p.locator('.tray').innerText(), /Dos toques suyos/);
  assert.match(await p.locator('.tray').innerText(), /Yunque · 1 victoria · 0 derrotas/);
  await p.getByText(/Su técnica favorita/).waitFor();
  assert.equal(await p.locator('.league-honours b').textContent(), '★ Invicto × 1');
  assert.deepEqual(errors, []);
  console.log('Liga completa, recarga y nueva temporada', viewport.width);
  await p.close();
}

try {
  if (!process.env.ONLY_TOURNAMENT) {
    await test(1800000000005, true);
    await test(1800000000002, false);
  }
  if (mobile || process.env.ONLY_TOURNAMENT) await tournament();
} finally {
  await browser.close();
}
