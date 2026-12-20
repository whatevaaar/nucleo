import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']});
mkdirSync('scripts/shots/league-story',{recursive:true});
try {
  const p=await browser.newPage({viewport:{width:1280,height:820}});
  p.setDefaultTimeout(6000);
  const click=name=>p.getByRole('button',{name}).first().click();
  await p.goto(process.env.URL);
  for(const label of ['Gato','Escuchar su recuerdo','Elegir a Gato',/^Es /,'Arena','Liga del Barrio']) await click(label);
  const story=p.locator('.rival-dialogue');
  assert.match(await story.innerText(),/Remache era puro descarte/);
  await p.screenshot({path:'scripts/shots/league-story/desktop.png'});
  const fight=await p.locator('.league-fight').boundingBox();
  assert.ok(fight.y+fight.height<=820,'La acción debe estar visible sin scroll en escritorio');
  await click(/Pelear/);
  await click('Pasar turno');
  await click('Salir');await click('Abandonar');
  await p.getByText(/Retirada/).waitFor();
  assert.match(await story.innerText(),/guardé el lugar/);
  await p.screenshot({path:'scripts/shots/league-story/rematch.png'});
  await click(/Revancha/);await p.locator('.match').waitFor();
  console.log('Rival dialogue, real withdrawal and rematch at 1280px');
} finally {await browser.close()}
