// Generates every garment asset into public/garments from src/garments/svg.ts.
// Run: npm run assets   (Node 22.6+ with type stripping)
import { mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { PRODUCTS } from '../src/data/catalog.ts';
import { bodySVG, flatSVG, sleeveSVG, tryOnSpec } from '../src/garments/svg.ts';

const root = join(import.meta.dirname, '..', 'public', 'garments');
rmSync(root, { recursive: true, force: true });
mkdirSync(join(root, 'tryon'), { recursive: true });

let n = 0;
const manifest: Record<string, unknown> = {};
for (const p of PRODUCTS) {
  for (const col of p.colors) {
    writeFileSync(join(root, `${p.id}--${col.id}.svg`), flatSVG(p, col.hex)); n++;
    if (!p.tryOn) continue;
    writeFileSync(join(root, 'tryon', `${p.id}--${col.id}--body.svg`), bodySVG(p, col.hex)); n++;
    writeFileSync(join(root, 'tryon', `${p.id}--${col.id}--sleeve.svg`), sleeveSVG(p, col.hex, 'sleeve')); n++;
    if (tryOnSpec(p).sleeve === 'long') { writeFileSync(join(root, 'tryon', `${p.id}--${col.id}--forearm.svg`), sleeveSVG(p, col.hex, 'forearm')); n++; }
  }
  manifest[p.id] = { tryOn: p.tryOn, colors: p.colors.map((c) => c.id), spec: p.tryOn ? tryOnSpec(p) : null };
}
writeFileSync(join(root, 'manifest.json'), JSON.stringify({ generator: 'src/garments/svg.ts', license: 'Original work, MIRRA demo, CC0-1.0', products: manifest }, null, 2));
console.log(`wrote ${n} SVG files (${readdirSync(root).length - 2} product images)`);
