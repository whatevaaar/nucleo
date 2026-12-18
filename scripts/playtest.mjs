// Playtest con Playwright: hatch → Arena → jugar una carta → previsualizar →
// confirmar → pasar turno. Captura screenshots para inspección crítica.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const URL = process.env.URL || 'http://localhost:5174/';
const OUT = 'scripts/shots';
mkdirSync(OUT, { recursive: true });

const shot = async (page, name) => {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  console.log('shot:', name);
};

const run = async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  await shot(page, '01-incubadora');

  // Hatch: acelerar eclosión.
  const skip = page.getByRole('button', { name: /Acelerar eclosión/i });
  if (await skip.count()) { await skip.first().click(); await page.waitForTimeout(400); }
  await shot(page, '02-hatched');

  // Primer contacto: nombrar (editar la sugerencia y confirmar).
  const nameInput = page.locator('.name-input');
  if (await nameInput.count()) {
    await nameInput.fill('Momo');
    await page.waitForTimeout(200);
    await shot(page, '02b-nombrar');
    const confirm = page.getByRole('button', { name: /^Es /i });
    if (await confirm.count()) { await confirm.first().click(); await page.waitForTimeout(300); }
    await shot(page, '02c-nombrado');
  }

  // Taller: equipar (cambiar una pieza de brazo y guardar).
  await page.getByRole('button', { name: 'Taller', exact: true }).first().click();
  await page.waitForTimeout(500);
  await shot(page, '02d-taller');
  // Cambia el brazo derecho: elige la 2ª opción de ese bloque si existe.
  const armOpts = page.locator('.slot-block').nth(3).locator('.slot-opt');
  if ((await armOpts.count()) > 1) { await armOpts.nth(1).click(); await page.waitForTimeout(250); }
  const equip = page.getByRole('button', { name: /Equipar armado/i });
  if (await equip.count()) { await equip.first().click(); await page.waitForTimeout(250); }
  await shot(page, '02e-taller-equipado');

  // Ir a la Arena.
  await page.getByRole('button', { name: 'Arena', exact: true }).first().click();
  await page.waitForTimeout(700);
  await shot(page, '03-arena-inicial');

  // Selecciona la primera carta jugable (habilitada).
  const firstCard = page.locator('.card-tile:not(.card-tile--disabled)').first();
  if (await firstCard.count()) {
    await firstCard.click();
    await page.waitForTimeout(300);
    await shot(page, '04-carta-seleccionada');
    // Si hay objetivos, elige la cabeza del rival.
    const target = page.locator('.target-btn').first();
    if (await target.count()) { await target.click(); await page.waitForTimeout(300); }
    await shot(page, '05-preview');
    // Confirmar.
    const confirm = page.getByRole('button', { name: 'Confirmar' });
    if (await confirm.count()) { await confirm.click(); await page.waitForTimeout(400); }
    await shot(page, '06-tras-jugar');
  }

  // Pasar turno → ventana de reacción o resolución.
  const pass = page.getByRole('button', { name: /Pasar turno/i });
  if (await pass.count()) { await pass.first().click(); await page.waitForTimeout(500); }
  await shot(page, '07-tras-pasar');

  // Si hay ventana de reacción, dejar pasar; repetir hasta cierre.
  for (let i = 0; i < 6; i++) {
    const react = page.getByRole('button', { name: /Dejar pasar/i });
    const keep = page.getByRole('button', { name: /Cerrar ronda/i });
    if (await react.count()) { await react.first().click(); await page.waitForTimeout(300); }
    else if (await keep.count()) { await keep.first().click(); await page.waitForTimeout(300); break; }
    else break;
  }
  await shot(page, '08-nueva-ronda');

  console.log('\nconsole errors:', errors.length);
  for (const e of errors.slice(0, 20)) console.log('  -', e);
  await browser.close();
};

run().catch((e) => { console.error(e); process.exit(1); });
