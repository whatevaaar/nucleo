import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const browser = process.env.CHROMIUM_PATH
  ? await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  : await webkit.launch();
try {
  const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(6000);
  await page.goto(process.env.URL);
  const tap = name => page.getByRole('button',{name}).first().tap();
  for (const name of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Arena','Chatarra','Pulso básico','Ampliar carta'])
    await tap(name);
  await tap('Carta siguiente');
  await page.locator('.lens .cart-expanded').waitFor();
  await tap('Carta anterior');
  await tap('Elegir');
  if(!await page.locator('.socket[aria-pressed=true]').count()) await tap('Pulso básico');
  await tap('Apuntar a Cabeza');
  assert.equal(await page.locator('.socket[aria-pressed=true]').count(),0);
  await tap('Pulso básico');
  await tap('Cancelar');
  await tap('Salir');
  for (const viewport of [{width:390,height:844},{width:844,height:390}]) {
    await page.setViewportSize(viewport);
    const box = await page.locator('dialog.quit[open]').boundingBox();
    assert.ok(box && box.x>=0 && box.y>=0 && box.x+box.width<=viewport.width && box.y+box.height<=viewport.height);
  }
  await tap('Seguir');
  console.log(browser.browserType().name(),'· selección, lector y salida móvil');
} finally {
  await browser.close();
}
