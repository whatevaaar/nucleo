import assert from 'node:assert/strict';
/** Exercise the onboarding gate in the real UI without changing the campaign fixture. */
export async function completePractice(page) {
  const click = name => page.getByRole('button',{name}).first().click();
  if (!await page.locator('.hot.arm:disabled').count()) return;
  await click('Arena');
  await click('Tutorial de combate');
  const result=page.locator('.arena-result');
  const pass=page.getByRole('button',{name:'Pasar turno'});
  const react=page.getByRole('button',{name:'Dejar pasar'});
  const close=page.getByRole('button',{name:'Cerrar ronda'});
  for(let i=0;i<16;i++) {
    await result.or(pass).or(react).or(close).first().waitFor({timeout:10000});
    if(await result.isVisible()) break;
    if(await close.isVisible()) await close.click();
    else if(await react.isVisible()) await react.click();
    else await pass.click();
  }
  await page.getByText('Práctica completada',{exact:true}).waitFor();
  await click('Terminar práctica');
  assert.ok(await page.locator('.hot.arm').isEnabled());
}
