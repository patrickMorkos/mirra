import { chromium } from 'playwright-core';
const [base, out] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge' });
const routes = ['#/', '#/shop', '#/product/ivory-satin-blouse', '#/fitting-room?sample=a&p=ivory-satin-blouse', '#/mirror', '#/cart', '#/checkout', '#/how-it-works', '#/privacy', '#/about', '#/diagnostics'];
const bad = [];
for (const w of [360, 390, 430, 768, 1280]) {
  const p = await b.newPage({ viewport: { width: w, height: 900 } });
  await p.addInitScript(() => sessionStorage.setItem('mirra.consent', '1'));
  for (const r of routes) {
    await p.goto(base + r); await p.waitForTimeout(r.includes('sample') ? 6000 : 400);
    const o = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (o > 0) bad.push(`${w}px ${r} overflows by ${o}px`);
  }
  if (w === 1280) { await p.goto(base + '#/'); await p.waitForTimeout(800); await p.screenshot({ path: `${out}/d-home.png`, fullPage: true });
    await p.goto(base + '#/fitting-room?sample=a&p=ivory-satin-blouse'); await p.waitForSelector('.stage canvas', { timeout: 120000 }); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/d-fit.png` });
    await p.goto(base + '#/product/oversized-beige-blazer'); await p.waitForTimeout(600); await p.screenshot({ path: `${out}/d-pdp.png` }); }
  await p.close();
}
console.log(bad.length ? bad.join('\n') : 'no horizontal overflow at 360/390/430/768/1280 on ' + routes.length + ' routes');
await b.close();
