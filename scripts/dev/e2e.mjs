// End-to-end smoke test against a running server. Usage: node scripts/dev/e2e.mjs <baseURL> <outDir>
import { chromium } from 'playwright-core';
const [base, out] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge' });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const p = await ctx.newPage();
const log = [], ext = [], errs = [];
const origin = new URL(base).origin;
p.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) ext.push(u); });
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
const ok = (name, cond) => log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
const shot = (n) => p.screenshot({ path: `${out}/${n}.png` });

await p.goto(base + '#/');
await p.waitForSelector('h1'); ok('home headline', (await p.textContent('h1')).includes('The fitting room is wherever you are.'));
await shot('m-home');
await p.goto(base + '#/shop/women'); await p.waitForSelector('.card');
const nWomen = await p.locator('.card').count(); ok(`women collection shows 10 (${nWomen})`, nWomen === 10);
await p.fill('#q', 'denim'); const nDen = await p.locator('.card').count(); ok(`search "denim" in women (${nDen})`, nDen === 2);
await p.fill('#q', ''); await p.click('text=Try-on compatible only'); const nTry = await p.locator('.card').count(); ok(`try-on filter women (${nTry})`, nTry === 6);
await shot('m-shop');
await p.goto(base + '#/product/high-rise-blue-jeans'); await p.waitForSelector('h1');
ok('unsupported item has no try-on button', (await p.locator('a.btn.ai').count()) === 0);
await p.goto(base + '#/product/sand-linen-shirt'); await p.waitForSelector('h1');
await p.click('.add-dummy', { timeout: 300 }).catch(() => {});
await p.click('button:has-text("Add to bag")'); ok('size required message', await p.locator('text=Choose a size first.').isVisible());
const size = p.locator('.size-btn:not(.out)').first(); await size.click();
await p.click('button:has-text("Add to bag")');
await p.waitForTimeout(200);
ok('bag badge shows 1', (await p.locator('.end .badge').last().textContent()) === '1');
await shot('m-product');
// fitting room on synthetic sample with real inference
await p.goto(base + '#/fitting-room?p=classic-denim-jacket&sample=b');
const t0 = Date.now();
await p.waitForSelector('.stage canvas', { timeout: 120000 });
await p.waitForFunction(() => !document.querySelector('.stage[aria-busy="true"]'), null, { timeout: 60000 });
ok(`fitting room produced composite (${Date.now() - t0} ms incl. model load)`, true);
ok('result labelled', await p.locator('text=AI-assisted clothing preview — approximate visualization').first().isVisible());
await p.waitForTimeout(500);
await p.locator('.stage').screenshot({ path: `${out}/m-fit-stage.png` });
await shot('m-fit');
// switch garment without re-upload
await p.click('.garment-strip button[title="Urban Black Hoodie"]'); await p.waitForTimeout(1200);
await p.locator('.stage').screenshot({ path: `${out}/m-fit-hoodie.png` });
// colour switch
await p.click('.fr-side .color-btn >> nth=2'); await p.waitForTimeout(800);
// slider
await p.locator('.sliders input[type=range]').first().fill('1.2'); await p.waitForTimeout(600);
ok('scale slider shows 120%', (await p.locator('.sliders output').first().textContent()) === '120%');
await p.click('text=Reset');
// download
const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }).catch(() => null), p.click('button:has-text("Download")')]);
ok(`download produced ${dl ? dl.suggestedFilename() : 'nothing'}`, !!dl);
if (dl) await dl.saveAs(`${out}/download.jpg`);
await p.click('button:has-text("Before / after")'); await p.waitForTimeout(400);
await p.locator('.stage').screenshot({ path: `${out}/m-compare.png` });
await p.click('button:has-text("Delete my images") >> nth=0');
ok('delete returns to source chooser', await p.locator('text=No photo handy').isVisible() || await p.locator('text=Before you add a photo').isVisible());
// cart + checkout
await p.goto(base + '#/cart'); await p.waitForSelector('.line');
await p.click('button[aria-label="Increase quantity"]'); await p.waitForTimeout(100);
ok('qty incremented', (await p.locator('.qty span').textContent()) === '2');
await p.goto(base + '#/checkout'); await p.click('text=Use sample data'); await p.click('button:has-text("Place demo order")');
await p.waitForSelector('text=order simulated'); ok('order confirmation', true);
await shot('m-confirm');
ok('cart emptied after order', (await p.locator('.end .badge').count()) === 0);
await p.goto(base + '#/nope'); ok('404 page', await p.locator('text=Not found').first().isVisible());
ok(`no external requests (${ext.length})`, ext.length === 0);
ok(`no page errors (${errs.length})`, errs.length === 0);
console.log(log.join('\n'));
if (ext.length) console.log('EXT:', ext.join('\n'));
if (errs.length) console.log('ERRS:', errs.join('\n'));
await b.close();
