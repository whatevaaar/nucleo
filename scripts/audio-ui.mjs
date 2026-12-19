import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--disable-gpu']});
try {
  const p = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  p.setDefaultTimeout(5000);
  await p.addInitScript(() => {
    window.starts = 0;
    window.AudioContext = class extends AudioContext {
      constructor() { super(); window.synth = this; }
      createOscillator() { window.starts++; return super.createOscillator(); }
    };
  });
  await p.goto(process.env.URL);
  const tap = name => p.getByRole('button',{name}).first().tap();
  for(const label of ['Oso','Escuchar su recuerdo','Elegir a Oso',/^Es /,'Arena','Chatarra']) await tap(label);
  await p.evaluate(() => window.synth.suspend());
  await tap('Pulso básico');
  await p.waitForFunction(() => window.synth.state === 'running');
  await tap('Apuntar a Cabeza');
  const starts = () => p.evaluate(() => window.starts);
  const count = await starts();
  await tap('Confirmar');
  assert.ok(await starts() > count);
  await p.locator('.piles summary').tap();
  const volume = p.getByLabel('Volumen del juego');
  await volume.press('Home');
  assert.equal(await volume.inputValue(),'0');
  await p.locator('main[data-saving=false]').waitFor();
  await p.reload();
  await p.locator('.piles summary').tap();
  assert.equal(await volume.inputValue(),'0');
  await p.locator('.piles summary').tap();
  await tap('Pulso básico');
  assert.equal(await starts(),0);
  console.log('Audio móvil · reanudación, disparo y silencio persistente');
} finally {
  await browser.close();
}
