// Builds a Y4M clip (sample person swaying left/right) for Chromium's fake camera.
import { chromium } from 'playwright-core';
import { writeFileSync, readFileSync } from 'node:fs';
const [img, out] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge' });
const p = await b.newPage();
const dataUrl = 'data:image/webp;base64,' + readFileSync(img).toString('base64');
const frames = await p.evaluate(async (src) => {
  const W = 640, H = 480, N = 40;
  const im = new Image(); im.src = src; await im.decode();
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const out = [];
  for (let f = 0; f < N; f++) {
    x.fillStyle = '#d8d8d6'; x.fillRect(0, 0, W, H);
    const h = H * 1.25, w = im.naturalWidth * h / im.naturalHeight; // crop head-to-hips like a real framing
    const dx = Math.sin((f / N) * Math.PI * 2) * 70;
    x.drawImage(im, (W - w) / 2 + dx, -H * 0.04, w, h);
    const d = x.getImageData(0, 0, W, H).data;
    const Y = new Uint8Array(W * H), U = new Uint8Array(W * H / 4), V = new Uint8Array(W * H / 4);
    for (let i = 0; i < W * H; i++) { const r = d[i*4], g = d[i*4+1], bb = d[i*4+2]; Y[i] = Math.round(0.299*r + 0.587*g + 0.114*bb); }
    for (let yy = 0; yy < H / 2; yy++) for (let xx = 0; xx < W / 2; xx++) {
      const i = ((yy*2) * W + xx*2) * 4; const r = d[i], g = d[i+1], bb = d[i+2];
      U[yy*W/2+xx] = Math.max(0, Math.min(255, Math.round(128 - 0.168736*r - 0.331264*g + 0.5*bb)));
      V[yy*W/2+xx] = Math.max(0, Math.min(255, Math.round(128 + 0.5*r - 0.418688*g - 0.081312*bb)));
    }
    const all = new Uint8Array(W*H*1.5); all.set(Y); all.set(U, W*H); all.set(V, W*H*1.25);
    let s = ''; for (let i = 0; i < all.length; i += 32768) s += String.fromCharCode(...all.subarray(i, i + 32768));
    out.push(btoa(s));
  }
  return out;
}, dataUrl);
const parts = [Buffer.from('YUV4MPEG2 W640 H480 F15:1 Ip A1:1 C420jpeg\n')];
for (const f of frames) { parts.push(Buffer.from('FRAME\n')); parts.push(Buffer.from(f, 'base64')); }
writeFileSync(out, Buffer.concat(parts));
console.log('frames', frames.length);
await b.close();
