import { chromium } from 'playwright-core';
const [url, out, w = '1400', h = '900', full = '1'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', args: ['--use-fake-ui-for-media-stream'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } });
const errs = [];
p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 300)); });
p.on('pageerror', e => errs.push('pageerror: ' + e.message));
p.on('request', r => { if (!r.url().startsWith('http://localhost') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) errs.push('EXTERNAL REQUEST: ' + r.url()); });
await p.goto(url);
try { await p.waitForFunction(() => document.title === 'done', null, { timeout: 90000 }); } catch { errs.push('timeout waiting for done'); }
console.log(await p.evaluate(() => document.getElementById('log')?.textContent ?? ''));
await p.screenshot({ path: out, fullPage: full === '1' });
console.log(errs.join('\n'));
await b.close();
