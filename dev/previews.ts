import { PRODUCTS } from '../src/data/catalog.ts';
import { getLandmarker, detectImage } from '../src/tryon/pose.ts';
import { computeBody } from '../src/tryon/body.ts';
import { compositePhoto, labelledExport } from '../src/tryon/render.ts';
import { garmentFor } from '../src/fitting/shared.tsx';
const jobs: [string, string, string][] = [['a', 'oversized-beige-blazer', 'beige'], ['b', 'classic-denim-jacket', 'indigo'], ['b', 'sand-linen-shirt', 'sand']];
const lm = await getLandmarker('IMAGE', 'full');
const out: string[] = [];
for (const [s, id, col] of jobs) {
  const img = new Image(); img.src = `/samples/sample-${s}.webp`; await img.decode();
  const c = document.createElement('canvas'); c.width = 600; c.height = 800; c.getContext('2d')!.drawImage(img, 0, 0, 600, 800);
  const br: any = computeBody(detectImage(lm, c).result.landmarks[0], 600, 800);
  const g = await garmentFor(PRODUCTS.find(p => p.id === id)!, col);
  out.push(labelledExport(compositePhoto(c, g, br.frame)).toDataURL('image/webp', 0.86));
}
(window as any).__out = out; document.title = 'done';
