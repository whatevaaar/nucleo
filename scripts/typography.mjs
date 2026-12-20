import assert from 'node:assert/strict';

// Check both the cascade and the actual glyphs Chromium renders. A computed
// font-family alone cannot detect a missing accent or a broken font file.
export async function checkTypography(page) {
  const issues = await page.evaluate(async () => {
    await document.fonts.ready;
    const errors = [];
    const sample = new Set('¡ÁÉÍÓÚÜÑ! ¿áéíóúüñ? 0123456789 ×−½≥≤→ϟ★◆⚙');
    for (const el of document.querySelectorAll('body *')) {
      if (!el.getClientRects().length) continue;
      const text = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent).join('').trim();
      if (!text && !el.matches('input, textarea, select, button')) continue;
      if (el.matches(".league-board button, .league-board li, .league-board h2") &&
          (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) {
        errors.push([el.tagName, text, "texto recortado"]);
      }
      const font = getComputedStyle(el).fontFamily.split(',')[0];
      if (font !== 'Nucleo') errors.push([el.tagName, el.className, text, font]);
      for (const c of text) if (!/\s/.test(c)) sample.add(c);
    }
    const probe = document.createElement('span');
    probe.id = 'font-probe';
    probe.style.cssText = 'position:fixed;top:0;left:0;pointer-events:none';
    probe.textContent = [...sample].join('');
    document.body.append(probe);
    probe.getBoundingClientRect();
    return errors;
  });
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('DOM.enable');
    await session.send('CSS.enable');
    const { root } = await session.send('DOM.getDocument');
    const { nodeId } = await session.send('DOM.querySelector', {
      nodeId: root.nodeId, selector: '#font-probe',
    });
    const { fonts } = await session.send('CSS.getPlatformFontsForNode', { nodeId });
    assert.deepEqual(issues, []);
    assert.deepEqual(fonts.map((f) => [f.familyName, f.isCustomFont]), [['Nucleo', true]]);
  } finally {
    await session.detach();
    await page.evaluate(() => document.querySelector('#font-probe').remove());
  }
}
