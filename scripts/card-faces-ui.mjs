import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'vite';
process.env.NODE_ENV='development';
const {createElement}=await import('react');
const {renderToStaticMarkup}=await import('react-dom/server');

// Render the actual shared component for all 63 cards, not a hand-picked subset.
const server = await createServer({server:{middlewareMode:true},appType:'custom'});
let markup;
try {
  const {Cartridge}=await server.ssrLoadModule('/src/app/Cartridge.tsx');
  const {CARDS}=await server.ssrLoadModule('/src/duelo/cards.ts');
  markup=Object.keys(CARDS).map(id=>renderToStaticMarkup(createElement(Cartridge,{id,expanded:true}))).join('');
} finally {await server.close();}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-gpu']});
try {
  for (const viewport of [{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:1280,height:820}]) {
    const page=await browser.newPage({viewport});
    await page.goto(process.env.URL);
    await page.locator('.barrio').waitFor();
    const results=await page.evaluate(async html=>{
      await document.fonts.ready;
      const sandbox=document.createElement('div');
      sandbox.style.cssText='position:absolute;left:-10000px;top:0;display:grid;gap:10px';
      sandbox.innerHTML=html;
      document.querySelector('.barrio').append(sandbox);
      return [...sandbox.querySelectorAll('.cart-expanded')].map(el=>{
        const art=el.querySelector('.art'), r=el.querySelector('.readout'), title=el.querySelector('.title');
        const {width,height}=el.getBoundingClientRect();
        const image=art.getBoundingClientRect();
        return {id:el.querySelector('[data-action]').dataset.action,width,height,artWidth:image.width,artHeight:image.height,
          clipped:[r,title,...el.querySelectorAll('.face-metric')].some(n=>n.scrollHeight>n.clientHeight+1||n.scrollWidth>n.clientWidth+1)};
      });
    },markup);
    assert.equal(results.length,63);
    assert.equal(new Set(results.map(r=>JSON.stringify([r.width,r.height,r.artWidth,r.artHeight]))).size,1);
    assert.deepEqual(results.filter(r=>r.clipped).map(r=>r.id),[],`Clipped cards at ${viewport.width}`);
    console.log('63 complete card faces',viewport.width,results[0].width,results[0].height);
    await page.close();
  }
} finally {await browser.close();}
