// Garment compositing on Canvas 2D.
//  - Torso: piecewise-affine mesh warp. Garment units are mapped through a
//    bilinear map defined by the 4 anchors (shoulders + hips) -> detected
//    image points, so the garment follows torso rotation, width and taper.
//  - Sleeves: affine transform per arm segment (shoulder→elbow, elbow→wrist).
//  - Approximate occlusion: arms, hands and face are cut out of the garment
//    layer so the original pixels show through. Nothing else of the photo is
//    modified, and body shape is never altered.

import { ANCHORS, BODY_H, BODY_W, SLEEVE } from '../garments/geometry.ts';
import { sleeveTransforms } from '../garments/svg.ts';
import type { TryOnSpec } from '../garments/geometry.ts';
import type { BodyFrame, Pt } from './body.ts';

export interface GarmentImages {
  key: string;
  body: HTMLCanvasElement;
  sleeve: HTMLCanvasElement;
  forearm: HTMLCanvasElement | null;
  spec: TryOnSpec;
  /** Content bounds of the body piece in garment units. */
  bounds: { x0: number; y0: number; x1: number; y1: number };
}

const BODY_RES = 2; // raster pixels per garment unit
const SLEEVE_RES = 3;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => res(img);
    img.onerror = () => rej(new Error(`Garment asset failed to load: ${url}`));
    img.src = url;
  });
}

function raster(img: HTMLImageElement, w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(img, 0, 0, w, h);
  return c;
}

function alphaBounds(c: HTMLCanvasElement) {
  const { width: w, height: h } = c;
  const d = c.getContext('2d')!.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return { x0: Math.max(0, x0 / BODY_RES - 2), y0: Math.max(0, y0 / BODY_RES - 2), x1: Math.min(BODY_W, x1 / BODY_RES + 2), y1: Math.min(BODY_H, y1 / BODY_RES + 2) };
}

const cache = new Map<string, Promise<GarmentImages>>();

export function loadGarment(key: string, urls: { body: string; sleeve: string; forearm?: string }, spec: TryOnSpec): Promise<GarmentImages> {
  const hit = cache.get(key);
  if (hit) return hit;
  const p = (async () => {
    const [b, s, f] = await Promise.all([loadImage(urls.body), loadImage(urls.sleeve), urls.forearm ? loadImage(urls.forearm) : Promise.resolve(null)]);
    const body = raster(b, BODY_W * BODY_RES, BODY_H * BODY_RES);
    const fr = spec.sleeve === 'short' ? SLEEVE.short : SLEEVE.long;
    const sleeve = raster(s, fr.w * SLEEVE_RES, fr.h * SLEEVE_RES);
    const forearm = f ? raster(f, SLEEVE.forearm.w * SLEEVE_RES, SLEEVE.forearm.h * SLEEVE_RES) : null;
    return { key, body, sleeve, forearm, spec, bounds: alphaBounds(body) };
  })();
  cache.set(key, p);
  p.catch(() => cache.delete(key));
  return p;
}

// ---------- mesh warp ----------
type Map2 = (gx: number, gy: number) => Pt;

/** Bilinear map from garment units to image pixels through the 4 anchors (extrapolates outside). */
export function anchorMap(f: BodyFrame): Map2 {
  const sx0 = ANCHORS.shL[0], sx1 = ANCHORS.shR[0], sy = ANCHORS.shL[1];
  const hx0 = ANCHORS.hipL[0], hx1 = ANCHORS.hipR[0], hy = ANCHORS.hipL[1];
  return (gx, gy) => {
    const v = (gy - sy) / (hy - sy);
    // horizontal parameter interpolates between the shoulder and hip anchor spans
    const xl = sx0 + (hx0 - sx0) * v, xr = sx1 + (hx1 - sx1) * v;
    const u = (gx - xl) / (xr - xl);
    const top = { x: f.shL.x + (f.shR.x - f.shL.x) * u, y: f.shL.y + (f.shR.y - f.shL.y) * u };
    const bot = { x: f.hipL.x + (f.hipR.x - f.hipL.x) * u, y: f.hipL.y + (f.hipR.y - f.hipL.y) * u };
    return { x: top.x + (bot.x - top.x) * v, y: top.y + (bot.y - top.y) * v };
  };
}

function drawTriangle(ctx: CanvasRenderingContext2D, img: CanvasImageSource, s: Pt[], d: Pt[], pad: number) {
  const [s0, s1, s2] = s, [d0, d1, d2] = d;
  const den = s0.x * (s1.y - s2.y) + s1.x * (s2.y - s0.y) + s2.x * (s0.y - s1.y);
  if (Math.abs(den) < 1e-6) return;
  const a = (d0.x * (s1.y - s2.y) + d1.x * (s2.y - s0.y) + d2.x * (s0.y - s1.y)) / den;
  const b = (d0.y * (s1.y - s2.y) + d1.y * (s2.y - s0.y) + d2.y * (s0.y - s1.y)) / den;
  const c = (d0.x * (s2.x - s1.x) + d1.x * (s0.x - s2.x) + d2.x * (s1.x - s0.x)) / den;
  const dd = (d0.y * (s2.x - s1.x) + d1.y * (s0.x - s2.x) + d2.y * (s1.x - s0.x)) / den;
  const e = (d0.x * (s1.x * s2.y - s2.x * s1.y) + d1.x * (s2.x * s0.y - s0.x * s2.y) + d2.x * (s0.x * s1.y - s1.x * s0.y)) / den;
  const f = (d0.y * (s1.x * s2.y - s2.x * s1.y) + d1.y * (s2.x * s0.y - s0.x * s2.y) + d2.y * (s0.x * s1.y - s1.x * s0.y)) / den;
  // expand the clip triangle slightly to hide hairline seams between cells
  const cx = (d0.x + d1.x + d2.x) / 3, cy = (d0.y + d1.y + d2.y) / 3;
  const ex = (p: Pt) => { const dx = p.x - cx, dy = p.y - cy; const l = Math.hypot(dx, dy) || 1; return { x: p.x + (dx / l) * pad, y: p.y + (dy / l) * pad }; };
  const e0 = ex(d0), e1 = ex(d1), e2 = ex(d2);
  ctx.save();
  ctx.beginPath(); ctx.moveTo(e0.x, e0.y); ctx.lineTo(e1.x, e1.y); ctx.lineTo(e2.x, e2.y); ctx.closePath(); ctx.clip();
  ctx.transform(a, b, c, dd, e, f);
  const x0 = Math.max(0, Math.floor(Math.min(s0.x, s1.x, s2.x)) - 2), y0 = Math.max(0, Math.floor(Math.min(s0.y, s1.y, s2.y)) - 2);
  const x1 = Math.ceil(Math.max(s0.x, s1.x, s2.x)) + 2, y1 = Math.ceil(Math.max(s0.y, s1.y, s2.y)) + 2;
  const iw = (img as HTMLCanvasElement).width, ih = (img as HTMLCanvasElement).height;
  const w = Math.min(iw, x1) - x0, h = Math.min(ih, y1) - y0;
  if (w > 0 && h > 0) ctx.drawImage(img, x0, y0, w, h, x0, y0, w, h);
  ctx.restore();
}

export function drawBodyMesh(ctx: CanvasRenderingContext2D, g: GarmentImages, f: BodyFrame, cols: number, rows: number) {
  const M = anchorMap(f);
  const { x0, y0, x1, y1 } = g.bounds;
  const gx = (i: number) => x0 + ((x1 - x0) * i) / cols, gy = (j: number) => y0 + ((y1 - y0) * j) / rows;
  const dst: Pt[][] = [];
  for (let j = 0; j <= rows; j++) { dst.push([]); for (let i = 0; i <= cols; i++) dst[j].push(M(gx(i), gy(j))); }
  const S = (i: number, j: number): Pt => ({ x: gx(i) * BODY_RES, y: gy(j) * BODY_RES });
  const pad = Math.max(0.6, f.span / 400);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    drawTriangle(ctx, g.body, [S(i, j), S(i + 1, j), S(i + 1, j + 1)], [dst[j][i], dst[j][i + 1], dst[j + 1][i + 1]], pad);
    drawTriangle(ctx, g.body, [S(i, j), S(i + 1, j + 1), S(i, j + 1)], [dst[j][i], dst[j + 1][i + 1], dst[j + 1][i]], pad);
  }
}

function drawSleeves(ctx: CanvasRenderingContext2D, g: GarmentImages, f: BodyFrame) {
  const down = { x: -Math.sin(f.angle), y: Math.cos(f.angle) };
  for (const side of [-1, 1] as const) {
    const sh = side < 0 ? f.shL : f.shR, el = side < 0 ? f.elL : f.elR, wr = side < 0 ? f.wrL : f.wrR;
    const parts = sleeveTransforms(g.spec, side, [sh.x, sh.y], [el.x, el.y], [wr.x, wr.y], f.span, [down.x, down.y]);
    for (const t of parts) {
      const img = t.part === 'forearm' ? g.forearm : g.sleeve;
      if (!img) continue;
      const { pivot, angle, sx, sy } = t.x;
      ctx.save();
      ctx.translate(pivot[0], pivot[1]);
      ctx.rotate(angle);
      ctx.scale(sx / SLEEVE_RES, sy / SLEEVE_RES);
      ctx.translate(-t.frame.pivot[0] * SLEEVE_RES, -t.frame.pivot[1] * SLEEVE_RES);
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    }
  }
}

// ---------- occlusion ----------
function eraseCapsule(ctx: CanvasRenderingContext2D, a: Pt, b: Pt, r: number) {
  ctx.lineCap = 'round';
  ctx.lineWidth = r * 2;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
}
function eraseSoftCircle(ctx: CanvasRenderingContext2D, c: Pt, r: number) {
  const grd = ctx.createRadialGradient(c.x, c.y, r * 0.55, c.x, c.y, r);
  grd.addColorStop(0, 'rgba(0,0,0,1)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grd;
  ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, Math.PI * 2); ctx.fill();
}

export interface RenderOptions {
  cols?: number; rows?: number;
  /** Cut detected arms out of the torso piece (they are in front of it). */
  armOcclusion?: boolean;
  /** Restore detected hands and face on top of the garment. */
  handFaceOcclusion?: boolean;
}

/** Draws the garment onto a transparent layer context in image coordinates. */
export function renderGarmentLayer(ctx: CanvasRenderingContext2D, g: GarmentImages, f: BodyFrame, o: RenderOptions = {}) {
  const cols = o.cols ?? 12, rows = o.rows ?? 14;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  drawBodyMesh(ctx, g, f, cols, rows);
  if (o.armOcclusion !== false) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = '#000';
    const sides: [Pt, Pt, Pt, boolean][] = [[f.shL, f.elL, f.wrL, f.armsDetected[0]], [f.shR, f.elR, f.wrR, f.armsDetected[1]]];
    for (const [sh, el, wr, ok] of sides) {
      if (!ok) continue;
      // start a little below the shoulder so the shoulder area of the garment stays intact
      const start = { x: sh.x + (el.x - sh.x) * 0.35, y: sh.y + (el.y - sh.y) * 0.35 };
      eraseCapsule(ctx, start, el, f.span * 0.12);
      eraseCapsule(ctx, el, wr, f.span * 0.1);
    }
    ctx.restore();
  }
  drawSleeves(ctx, g, f);
  if (o.handFaceOcclusion !== false) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (const h of [f.handL, f.handR]) if (h) eraseSoftCircle(ctx, h, f.span * 0.2);
    if (f.face) eraseSoftCircle(ctx, { x: f.face.c.x, y: f.face.c.y + f.face.r * 0.1 }, f.face.r * 1.05);
    ctx.restore();
  }
}

/**
 * Transfers the photo's lighting (folds, shadows) onto the garment layer as a
 * high-pass luminance ratio: lightly blurred luminance / heavily blurred
 * luminance. Large-scale colour differences of what the person is wearing
 * cancel out; local shading remains. Garment colour is not changed.
 */
function lumaMap(photo: CanvasImageSource, W: number, H: number, k: number, passes: number) {
  const sw = Math.max(1, Math.round(W / k)), sh = Math.max(1, Math.round(H / k));
  const c = document.createElement('canvas');
  c.width = sw; c.height = sh;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(photo, 0, 0, sw, sh);
  const p = x.getImageData(0, 0, sw, sh).data;
  const L = new Float32Array(sw * sh);
  for (let i = 0; i < sw * sh; i++) L[i] = 0.2126 * p[i * 4] + 0.7152 * p[i * 4 + 1] + 0.0722 * p[i * 4 + 2] + 8;
  const t = new Float32Array(L.length);
  for (let n = 0; n < passes; n++) {
    for (let yy = 0; yy < sh; yy++) for (let xx = 0; xx < sw; xx++) {
      let s = 0, m = 0;
      for (let d = -1; d <= 1; d++) { const q = xx + d; if (q >= 0 && q < sw) { s += L[yy * sw + q]; m++; } }
      t[yy * sw + xx] = s / m;
    }
    for (let yy = 0; yy < sh; yy++) for (let xx = 0; xx < sw; xx++) {
      let s = 0, m = 0;
      for (let d = -1; d <= 1; d++) { const q = yy + d; if (q >= 0 && q < sh) { s += t[q * sw + xx]; m++; } }
      L[yy * sw + xx] = s / m;
    }
  }
  c.width = c.height = 0;
  return { L, sw, sh, k: W / sw, kh: H / sh };
}

export function applyLighting(layer: HTMLCanvasElement, photo: CanvasImageSource, strength: number) {
  if (strength <= 0) return;
  const W = layer.width, H = layer.height;
  const fine = lumaMap(photo, W, H, Math.max(3, W / 260), 1);
  const coarse = lumaMap(photo, W, H, Math.max(12, W / 40), 3);
  const lctx = layer.getContext('2d', { willReadFrequently: true })!;
  const img = lctx.getImageData(0, 0, W, H);
  const d = img.data;
  const sample = (m: typeof fine, x: number, y: number) => {
    // bilinear sample of a luminance map
    const fx = Math.min(m.sw - 1.001, Math.max(0, x / m.k - 0.5)), fy = Math.min(m.sh - 1.001, Math.max(0, y / m.kh - 0.5));
    const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0;
    const i = y0 * m.sw + x0;
    const a = m.L[i] + (m.L[i + 1] - m.L[i]) * ax;
    const b = m.L[i + m.sw] + (m.L[i + m.sw + 1] - m.L[i + m.sw]) * ax;
    return a + (b - a) * ay;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    if (d[i + 3] === 0) continue;
    const r = Math.max(0.9, Math.min(1.07, sample(fine, x, y) / sample(coarse, x, y)));
    const m = 1 + (r - 1) * strength;
    d[i] = Math.min(255, d[i] * m); d[i + 1] = Math.min(255, d[i + 1] * m); d[i + 2] = Math.min(255, d[i + 2] * m);
  }
  lctx.putImageData(img, 0, 0);
}

export interface CompositeOptions extends RenderOptions { lighting?: number }

/** Full photo composite: original photo + garment layer. Returns a new canvas. */
export function compositePhoto(photo: HTMLCanvasElement, g: GarmentImages, f: BodyFrame, o: CompositeOptions = {}) {
  const W = photo.width, H = photo.height;
  const layer = document.createElement('canvas');
  layer.width = W; layer.height = H;
  renderGarmentLayer(layer.getContext('2d')!, g, f, o);
  applyLighting(layer, photo, o.lighting ?? 0.3);
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(photo, 0, 0);
  ctx.drawImage(layer, 0, 0);
  layer.width = layer.height = 0; // release memory early
  return out;
}

/** Adds the required label strip to an exported image. */
export function labelledExport(result: HTMLCanvasElement) {
  const W = result.width, H = result.height;
  const bar = Math.max(28, Math.round(W * 0.045));
  const c = document.createElement('canvas');
  c.width = W; c.height = H + bar;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(result, 0, 0);
  ctx.fillStyle = '#111111'; ctx.fillRect(0, H, W, bar);
  ctx.fillStyle = '#F8F7F4';
  ctx.font = `${Math.round(bar * 0.42)}px system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillText('AI-assisted clothing preview — approximate visualization · MIRRA demo', bar * 0.4, H + bar / 2);
  return c;
}
