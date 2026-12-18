import { PRODUCTS, garmentPart } from '../src/data/catalog.ts';
import { tryOnSpec } from '../src/garments/svg.ts';
import { getLandmarker, detectImage } from '../src/tryon/pose.ts';
import { computeBody } from '../src/tryon/body.ts';
import { loadGarment, compositePhoto } from '../src/tryon/render.ts';
const log = (s: string) => { document.getElementById('log')!.textContent += s + ' | '; };
const ids = new URLSearchParams(location.search).get('ids')?.split(',') ?? ['essential-white-tee','sand-linen-shirt','urban-black-hoodie','oversized-beige-blazer'];
const samples = (new URLSearchParams(location.search).get('s') ?? 'sample-a,sample-b').split(',');
const lm = await getLandmarker('IMAGE', (new URLSearchParams(location.search).get('v') as any) ?? 'lite');
for (const s of samples) {
  const img = new Image(); img.src = `/samples/${s}.webp`; await img.decode();
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d')!.drawImage(img,0,0);
  const { result, ms } = detectImage(lm, c);
  const br = computeBody(result.landmarks[0], c.width, c.height);
  log(`${s}: ${ms.toFixed(0)}ms ok=${br.ok} ${br.ok ? `span=${br.frame.span.toFixed(0)} hipsEst=${br.frame.hipsEstimated} arms=${br.frame.armsDetected} score=${br.frame.score.toFixed(2)}` : (br as any).detail}`);
  if (!br.ok) continue;
  for (const id of ids) {
    const p = PRODUCTS.find(x => x.id === id)!; const col = p.colors[Number(new URLSearchParams(location.search).get('c') ?? 0)].id; const spec = tryOnSpec(p);
    const g = await loadGarment(`${id}-${col}`, { body: garmentPart(p, col, 'body'), sleeve: garmentPart(p, col, 'sleeve'), forearm: spec.sleeve === 'long' ? garmentPart(p, col, 'forearm') : undefined }, spec);
    const t0 = performance.now(); const out = compositePhoto(c, g, br.frame); const rt = performance.now() - t0;
    out.style.width = '100%'; document.getElementById('out')!.appendChild(out); log(`${id} render ${rt.toFixed(0)}ms`);
  }
}
document.title = 'done';
