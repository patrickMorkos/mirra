import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
const b = await chromium.launch({ channel: 'msedge' }); const p = await b.newPage();
await p.goto('http://localhost:5199/dev/previews.html'); await p.waitForFunction(() => document.title === 'done', null, { timeout: 180000 });
const out = await p.evaluate(() => window.__out);
out.forEach((d, i) => writeFileSync(`public/samples/preview-${i + 1}.webp`, Buffer.from(d.split(',')[1], 'base64')));
console.log('wrote', out.length); await b.close();
