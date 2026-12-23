import assert from 'node:assert/strict';
/** Exercise the onboarding gate in the real UI without changing the campaign fixture. */
export async function completePractice(page) {
  const click = name => page.getByRole('button',{name}).first().click();
  if (!await page.locator('.hot.arm:disabled').count()) return;
  await click('Arena');
  await click('Tutorial de combate');
  for(let i=0;i<16 && !await page.locator('.arena-result').isVisible();i++) {
    if(await page.locator('.keep-bar').isVisible()) await click('Cerrar ronda');
    else if(await page.locator('.reaction-bar').isVisible()) await click('Dejar pasar');
    else await click('Pasar turno');
  }
  await page.getByText('Práctica completada',{exact:true}).waitFor();
  await click('Terminar práctica');
  assert.ok(await page.locator('.hot.arm').isEnabled());
}
