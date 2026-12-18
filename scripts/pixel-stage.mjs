// Bake the two game backgrounds at native resolution, without antialiasing.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage();
for (const workshop of [true, false]) {
  const data = await page.evaluate((shop) => {
    const el = document.createElement('canvas');
    el.width = 256;
    el.height = 128;
    const ctx = el.getContext('2d');
    const box = (x, y, w, h, col) => {
      ctx.fillStyle = '#' + col;
      ctx.fillRect(x, y, w, h);
    };
    const ink = '201d39',
      steel = '515277',
      lit = '9296b5',
      gold = 'ffc358',
      white = 'fff0c1',
      dark = '333455';
    let seed = 917;
    function rand(max) {
      seed = (seed * 16807) % 2147483647;
      return seed % max;
    }
    const sky = ['645c9f', '8876bb', 'b282b0', 'eb8b91', 'ffab79', 'ffca82', 'ffdc94'];
    sky.forEach((color, i) => {
      box(0, 15 * i, 256, 16, color);
      for (let n = 0; n < 42; n++) box(rand(256), 15 * i - rand(3), rand(12), 1, color);
    });
    for (let y = -13; y <= 13; y++) {
      const r = Math.round(Math.sqrt(169 - y * y));
      box(157 - r, 50 + y, 2 * r + 1, 1, white);
    }
    for (let i = 0; i < 23; i++) {
      const x = rand(255),
        y = 20 + rand(46);
      box(x, y, 7 + rand(21), 1, 'ffcb99');
      box(x + 3, y - 1, rand(11), 1, 'ffb68f');
    }
    for (let i = 0; i < 2; i++) {
      for (let x = 0; x < 256;) {
        const w = 6 + rand(17),
          y = 61 + i * 15 + rand(18),
          col = i ? '655477' : 'ae7286';
        box(x, y, w, 37, col);
        box(x + 2, y - 3, 4, 3, col);
        box(x + w - 3, y - 6, 1, 6, col);
        for (let a = x + 2; a < x + w - 2; a += 4)
          for (let b = y + 3; b < 96; b += 5)
            box(a, b, 2, 2, rand(4) ? (i ? '865c75' : 'd7877e') : gold);
        x += w + 1;
      }
    }
    for (const x of [59, 188]) {
      box(x, 39, 2, 55, dark);
      box(x - 5, 43, 12, 1, dark);
      box(x - 4, 46, 10, 1, dark);
      for (let i = 0; i < 129; i++)
        for (const h of [43, 46])
          box(x + i, h + Math.round(13 * Math.sin((i * Math.PI) / 129)), 1, 1, steel);
    }
    box(0, 90, 256, 38, ink);
    box(0, 91, 256, 2, 'ca7b63');
    if (shop) {
      for (let i = 0; i < 5; i++) {
        box(0, i * 5, 256, 5, dark);
        box(0, i * 5, 256, 1, steel);
        box(0, i * 5 + 4, 256, 1, ink);
      }
      box(0, 25, 256, 3, ink);
      box(0, 28, 256, 1, gold);
      for (const x of [0, 199]) {
        box(x, 0, 57, 94, ink);
        box(x + 3, 3, 51, 85, dark);
        for (let j = 5; j < 86; j += 4) for (let k = 5; k < 54; k += 4) box(x + k, j, 1, 1, ink);
        for (let n = 0; n < 4; n++) {
          const a = x + 9 + 10 * n,
            b = 34 + rand(10);
          box(a, b, 3, 17, ink);
          box(a - 2, b, 7, 6, lit);
          box(a, b, 3, 3, dark);
          box(a, b + 5, 2, 10, lit);
          box(a, b + 10, 3, 7, n % 2 ? gold : 'e25746');
        }
        box(x + 5, 70, 42, 19, ink);
        box(x + 6, 71, 40, 15, 'ab3844');
        box(x + 6, 71, 40, 2, 'ff8252');
        box(x + 4, 76, 44, 2, ink);
        box(x + 24, 75, 4, 5, white);
      }
      for (const x of [58, 194]) {
        box(x, 0, 4, 92, ink);
        box(x, 0, 1, 92, steel);
      }
    }
    const base = shop ? 93 : 98;
    box(0, base, 256, 30, lit);
    box(0, base, 256, 2, white);
    for (let i = -5; i < 6; i++)
      for (let y = 2; y < 32; y++)
        box(128 + i * 30 + Math.floor(i * y * 0.38), base + y, 1, 1, steel);
    box(0, base + 9, 256, 1, steel);
    box(0, base + 10, 256, 1, 'c8bac1');
    if (shop) {
      box(0, 119, 256, 9, ink);
      box(0, 119, 256, 1, white);
      for (let x = 0; x < 256; x += 10) for (let y = 0; y < 5; y++) box(x - y, 121 + y, 5, 1, gold);
    }
    return el.toDataURL().split(',')[1];
  }, workshop);
  writeFileSync('public/' + (workshop ? 'taller' : 'techo') + '.png', Buffer.from(data, 'base64'));
}
await browser.close();
