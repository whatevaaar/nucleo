import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--disable-gpu'],
});
const path = 'scripts/shots/memory';
mkdirSync(path, { recursive: true });

async function test(width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: width < 500,
    reducedMotion: 'reduce',
  });
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', (error) => errors.push(error.message));
  p.setDefaultTimeout(8000);
  const click = (name) => p.getByRole('button', { name }).first().click();
  const dialog = p.locator('.memory');
  const row = (i) => dialog.getByRole('article', { name: 'Cartucho 0' + i });
  const act = (i, name) => row(i).getByRole('button', { name }).click();
  const shot = async (name) => {
    await p.screenshot({ path: path + '/' + name + width + '.png' });
    assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  };
  const saved = () => p.locator('main[data-saving=false]').waitFor();
  const open = async () => {
    await saved();
    await click(/^Cartuchos/);
    await row(3).waitFor();
    assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth));
  };
  const switchTo = async (i, name) => {
    await Promise.all([p.waitForEvent('load'), act(i, name)]);
    await saved();
  };
  const upload = async (i, file) => {
    const chosen = p.waitForEvent('filechooser');
    await act(i, 'Importar');
    await (await chosen).setFiles(file);
  };
  await p.clock.setFixedTime(1800000000152);
  await p.goto(process.env.URL);
  await p.locator('.coins').waitFor();
  await shot('inicio');
  for (const label of ['Oso', 'Escuchar su recuerdo', 'Elegir a Oso', /^Es /]) await click(label);
  await p.locator('.scene').waitFor();
  await shot('taller');
  // Una instalación antigua tiene solo el registro active.
  await saved();
  await p.evaluate(
    async () =>
      new Promise((resolve) => {
        const req = indexedDB.open('nucleo');
        req.onsuccess = () => {
          const tx = req.result.transaction('saves', 'readwrite');
          tx.objectStore('saves').delete('info:1');
          tx.oncomplete = () => {
            req.result.close();
            resolve(true);
          };
        };
      }),
  );
  await p.reload();
  await open();
  assert.match(await row(1).innerText(), /Oso/i);
  await shot('ranuras');
  await click('Cerrar cartuchos');
  await click('Arena');
  await click('Liga del Barrio');
  await click(/Pelear/);
  await p.locator('.match').waitFor();
  async function duel(page = p) {
    await page.locator('main[data-saving=false]').waitFor();
    return page.evaluate(
      async () =>
        new Promise((resolve) => {
          const req = indexedDB.open('nucleo');
          req.onsuccess = () => {
            const store = req.result.transaction('saves').objectStore('saves');
            const selection = store.get('selected');
            selection.onsuccess = () => {
              const slot = selection.result ?? 1;
              const read = store.get(slot === 1 ? 'active' : 'slot:' + slot);
              read.onsuccess = () => {
                req.result.close();
                resolve(JSON.stringify(read.result.arena));
              };
            };
          };
        }),
    );
  }
  const before = await duel();
  assert.ok(before);
  await click('Salir');
  await open();
  const file = p.waitForEvent('download');
  await act(1, 'Exportar');
  const download = await file;
  assert.match(download.suggestedFilename(), /\.nucleo$/);
  const archive = await download.path();
  await switchTo(2, 'Nueva partida');
  for (const label of ['Gato', 'Escuchar su recuerdo', 'Elegir a Gato', /^Es /]) await click(label);
  await open();
  assert.match(await row(2).innerText(), /Gato/i);
  await upload(2, { name: 'roto.nucleo', mimeType: 'application/octet-stream', buffer: Buffer.from('{') });
  await dialog.getByRole('alert').waitFor();
  await upload(2, archive);
  await dialog.getByText(/Se reemplazará/).waitFor();
  await shot('reemplazo');
  await click('Cancelar');
  assert.match(await row(2).innerText(), /Gato/i);
  await upload(3, archive);
  await Promise.all([p.waitForEvent('load'), click('Confirmar y abrir')]);
  await p.locator('.match').waitFor();
  assert.equal(await duel(), before);
  await click('Salir');
  await open();
  await shot('lleno');
  const identities = await p.evaluate(
    async () =>
      new Promise((resolve) => {
        const req = indexedDB.open('nucleo');
        req.onsuccess = () => {
          const tx = req.result.transaction('saves');
          const ids = [1, 2, 3].map((i) => tx.objectStore('saves').get('info:' + i));
          tx.oncomplete = () => {
            req.result.close();
            resolve(ids.map((r) => r.result.id));
          };
        };
      }),
  );
  assert.equal(new Set(identities).size, 3);
  await p.setViewportSize({ width: 844, height: 390 });
  await shot('horizontal');
  await p.setViewportSize({ width, height });
  await switchTo(1, 'Continuar');
  await p.locator('.match').waitFor();
  assert.equal(await duel(), before);
  await p.reload();
  await p.locator('.match').waitFor();
  await saved();
  await p.evaluate(
    async () =>
      new Promise((resolve) => {
        const req = indexedDB.open('nucleo');
        req.onsuccess = () => {
          const tx = req.result.transaction('saves', 'readwrite');
          tx.objectStore('saves').put({ schemaVersion: 5 }, 'active');
          tx.oncomplete = () => {
            req.result.close();
            resolve(true);
          };
        };
      }),
  );
  await p.reload();
  await p.getByRole('alert').waitFor();
  await click(/^Cartuchos/);
  await act(1, 'Recuperar copia');
  await Promise.all([p.waitForEvent('load'), click('Confirmar y abrir')]);
  await p.locator('.match').waitFor();
  assert.equal(await duel(), before);
  // Una pestaña desactualizada nunca puede sobrescribir un duelo más reciente.
  const other = await p.context().newPage();
  await other.goto(process.env.URL);
  await other.locator('.match').waitFor();
  await other.locator('main[data-saving=false]').waitFor();
  await click('Pasar turno');
  await p.getByText(/Otra pestaña modificó/).waitFor();
  assert.equal(await duel(other), before);
  await other.close();
  assert.deepEqual(errors, []);
  console.log('Cartuchos, traslado, duelo y recuperación', width);
  await context.close();
}
try {
  await test(360, 800);
  await test(1280, 820);
} finally {
  await browser.close();
}
