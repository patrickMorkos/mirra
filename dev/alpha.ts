import { PRODUCTS } from '../src/data/catalog.ts';
import { getLandmarker, detectImage } from '../src/tryon/pose.ts';
import { computeBody } from '../src/tryon/body.ts';
import { compositePhoto } from '../src/tryon/render.ts';
import { garmentFor } from '../src/fitting/shared.tsx';
const lm = await getLandmarker('IMAGE','lite');
const img = new Image(); img.src = '/samples/sample-a.webp'; await img.decode();
const c = document.createElement('canvas'); c.width = 600; c.height = 800; c.getContext('2d')!.drawImage(img,0,0,600,800);
const f:any = computeBody(detectImage(lm,c).result.landmarks[0], 600, 800).frame;
const g = await garmentFor(PRODUCTS.find(x=>x.id==='oversized-beige-blazer')!, 'beige');
const px = (cv: HTMLCanvasElement, x: number, y: number) => [...cv.getContext('2d')!.getImageData(x|0,y|0,1,1).data].join(',');
const pts = [[f.hipL.x+10, f.hipL.y+40], [ (f.hipL.x+f.hipR.x)/2, f.hipL.y+60 ], [ (f.shL.x+f.hipL.x)/2+20, (f.shL.y+f.hipL.y)/2 ]];
let s = `hand ${JSON.stringify(f.handL)} wr ${JSON.stringify(f.wrL)} hipL ${JSON.stringify(f.hipL)} | `;
for (const [L, O] of [[0,false],[0.3,false],[0,true],[0.3,true]] as const) {
  const out = compositePhoto(c, g, f, { lighting: L, armOcclusion: O, handFaceOcclusion: O });
  s += `L${L} occ${O}: ` + pts.map(([x,y]) => px(out,x,y)).join(' / ') + ' | ';
}
s += 'photo: ' + pts.map(([x,y]) => px(c,x,y)).join(' / ');
document.getElementById('log')!.textContent = s; document.title='done';
