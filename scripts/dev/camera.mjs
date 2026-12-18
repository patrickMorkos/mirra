// Camera capture + live mirror tests using Chromium's fake camera (a Y4M clip).
import { chromium } from 'playwright-core';
const [base, out, y4m] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${y4m}`] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => {
  window.__streams = [];
  const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => { window.__lastConstraints = JSON.stringify(c); const s = await orig(c); window.__streams.push(s); return s; };
  window.__live = () => window.__streams.flatMap(s => s.getTracks()).filter(t => t.readyState === 'live').length;
});
const p = await ctx.newPage();
const log = [], errs = [], ext = [];
const origin = new URL(base).origin;
p.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) ext.push(u); });
p.on('pageerror', e => errs.push(e.message));
const ok = (n, c) => log.push(`${c ? 'PASS' : 'FAIL'} ${n}`);

// --- Mode B: camera capture
await p.goto(base + '#/fitting-room?p=essential-white-tee');
await p.locator('.consent input[type=checkbox]').nth(0).check(); await p.locator('.consent input[type=checkbox]').nth(1).check();
await p.click('.consent button:has-text("Continue")');
await p.click('button.source:has-text("Take a photo")');
await p.waitForSelector('button:has-text("Capture")', { timeout: 20000 });
ok('no microphone requested', !(await p.evaluate(() => window.__lastConstraints)).includes('"audio":true'));
ok('camera live during capture', (await p.evaluate(() => window.__live())) === 1);
await p.waitForTimeout(800);
await p.screenshot({ path: `${out}/cam-live.png` });
await p.click('button:has-text("Capture")');
await p.waitForSelector('button:has-text("Use photo")');
ok('camera released while reviewing', (await p.evaluate(() => window.__live())) === 0);
await p.click('button:has-text("Retake")'); await p.waitForSelector('button:has-text("Capture")');
ok('retake reopens camera', (await p.evaluate(() => window.__live())) === 1);
await p.waitForTimeout(500);
await p.click('button:has-text("Capture")'); await p.click('button:has-text("Use photo")');
await p.waitForSelector('.stage canvas', { timeout: 120000 });
await p.waitForFunction(() => !document.querySelector('.stage[aria-busy="true"]'), null, { timeout: 60000 });
const failed = await p.locator('text=No person detected').count() + await p.locator('text=Pose not clear enough').count();
ok('pose detected on captured frame', failed === 0);
await p.locator('.stage').screenshot({ path: `${out}/cam-result.png` });
ok('no live tracks after capture flow', (await p.evaluate(() => window.__live())) === 0);

// --- Mode C: live mirror
await p.goto(base + '#/mirror?p=classic-denim-jacket');
await p.click('button:has-text("Start camera")');
await p.waitForSelector('button:has-text("Snapshot")', { timeout: 120000 });
const box = () => p.evaluate(() => {
  const c = document.querySelector('canvas.overlay'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let x0 = 1e9, x1 = -1; for (let y = 0; y < c.height; y += 4) for (let x = 0; x < c.width; x += 4) if (d[(y * c.width + x) * 4 + 3] > 50) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
  return { x0, x1, op: c.style.opacity, w: c.width };
});
await p.waitForTimeout(2500);
const a1 = await box(); await p.screenshot({ path: `${out}/live-1.png` });
await p.waitForTimeout(1300);
const a2 = await box(); await p.screenshot({ path: `${out}/live-2.png` });
ok(`overlay drawn (${JSON.stringify(a1)})`, a1.x1 > 0);
ok(`overlay follows movement (centre ${(a1.x0 + a1.x1) / 2} -> ${(a2.x0 + a2.x1) / 2})`, Math.abs((a1.x0 + a1.x1) / 2 - (a2.x0 + a2.x1) / 2) > 10);
const d = await p.evaluate(() => document.querySelector('.diag')?.textContent ?? '');
log.push('diag: ' + d.replace(/\s+/g, ' ').slice(0, 300));
await p.click('.garment-strip button[title="Urban Black Hoodie"]'); await p.waitForTimeout(1000);
await p.screenshot({ path: `${out}/live-hoodie.png` });
await p.click('button:has-text("Snapshot")'); await p.waitForSelector('text=Delete snapshot');
ok('snapshot created', true);
await p.click('button:has-text("Stop camera")');
ok('stop camera releases tracks', (await p.evaluate(() => window.__live())) === 0);
await p.click('button:has-text("Start camera")'); await p.waitForSelector('button:has-text("Snapshot")', { timeout: 60000 });
await p.goto(base + '#/shop');  await p.waitForTimeout(300);
ok('leaving the page releases tracks', (await p.evaluate(() => window.__live())) === 0);

// --- Denied permission (simulated by rejecting getUserMedia)
const p2 = await ctx.newPage();
await p2.addInitScript(() => { sessionStorage.setItem('mirra.consent', '1'); navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
await p2.goto(base + '#/mirror'); await p2.click('button:has-text("Start camera")');
await p2.waitForSelector('text=Camera permission was denied', { timeout: 10000 }).then(() => ok('denied permission message', true), () => ok('denied permission message', false));
await p2.screenshot({ path: `${out}/denied.png` });
ok(`no external requests (${ext.length})`, ext.length === 0);
ok(`no page errors (${errs.length}) ${errs.join(' | ')}`, errs.length === 0);
console.log(log.join('\n'));
await b.close();
