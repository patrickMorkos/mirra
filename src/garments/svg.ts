// Original vector garment generator. Produces, for each product colour:
//  - body.svg     front torso piece (transparent background), anchored per ANCHORS
//  - sleeve.svg   upper sleeve piece, pivot at the shoulder
//  - forearm.svg  lower sleeve (long sleeves only), pivot at the elbow
//  - flat.svg     the assembled garment, used as the product image
// Pure string functions: runs in Node (asset build) and the browser.

import type { Fabric, GarmentKind, Product } from '../data/catalog.ts';
import { BODY_H, BODY_W, SLEEVE, SLEEVE_UNIT_TO_SPAN, ANCHORS, ANCHOR_SPAN, BODY_RATIO, type TryOnSpec } from './geometry.ts';

// ---------- colour helpers ----------
const hex2rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (r: number[]) => '#' + r.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a: string, b: string, t: number) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); };
export const shade = (h: string, t: number) => mix(h, '#000000', t);
export const tint = (h: string, t: number) => mix(h, '#ffffff', t);
export const lum = (h: string) => { const [r, g, b] = hex2rgb(h); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };

// ---------- per-kind geometry ----------
type Neck = 'crew' | 'scoop' | 'v' | 'collar' | 'hood' | 'lapel' | 'stand' | 'jacketcollar';
interface Geo extends TryOnSpec {
  ease: number; length: number; neck: Neck; neckHalf: number; neckDip: number;
  shoulderDrop: number; waist: number; hem: 'plain' | 'curved' | 'rib' | 'band';
}

export function geoFor(p: Pick<Product, 'id' | 'kind'>): Geo {
  const base: Geo = { ease: 1, length: 30, neck: 'crew', neckHalf: 32, neckDip: 98, shoulderDrop: 0, waist: 1, hem: 'plain', sleeve: 'short', sleeveFrac: 0.42, sleeveEase: 1, drop: 0 };
  const k: Record<string, Partial<Geo>> = {
    tee: {},
    crop: { ease: 0.93, length: -52, neck: 'scoop', neckHalf: 38, neckDip: 112, waist: 0.94, sleeveFrac: 0.34, sleeveEase: 0.9 },
    longtop: { ease: 0.92, length: 8, neckHalf: 30, neckDip: 94, waist: 0.92, sleeve: 'long', sleeveEase: 0.82 },
    shirt: { ease: 1.04, length: 48, neck: 'collar', neckHalf: 30, neckDip: 94, hem: 'curved', sleeve: 'long' },
    blouse: { ease: 1.06, length: 34, neck: 'v', neckHalf: 36, neckDip: 150, hem: 'curved', sleeve: 'long', sleeveEase: 1.1 },
    hoodie: { ease: 1.1, length: 40, neck: 'hood', neckHalf: 34, neckDip: 122, hem: 'rib', sleeve: 'long', sleeveEase: 1.1 },
    sweat: { ease: 1.06, length: 32, hem: 'rib', sleeve: 'long', sleeveEase: 1.05 },
    jacket: { ease: 1.12, length: 22, neck: 'jacketcollar', neckHalf: 32, neckDip: 96, hem: 'band', sleeve: 'long', sleeveEase: 1.12 },
    utility: { ease: 1.14, length: 50, neck: 'stand', neckHalf: 32, neckDip: 80, sleeve: 'long', sleeveEase: 1.12 },
    blazer: { ease: 1.14, length: 96, neck: 'lapel', neckHalf: 34, neckDip: 238, shoulderDrop: 6, sleeve: 'long', sleeveEase: 1.1 },
  };
  const g: Geo = { ...base, ...(k[p.kind] ?? {}) };
  if (p.id === 'oversized-black-tee') Object.assign(g, { ease: 1.08, length: 44, shoulderDrop: 8, sleeveFrac: 0.56, sleeveEase: 1.16, drop: 0.05 });
  if (p.id === 'midnight-oxford-shirt') Object.assign(g, { ease: 1.0, length: 44 });
  if (p.id === 'womens-denim-jacket') Object.assign(g, { ease: 1.04, length: 4, sleeveEase: 1.02 });
  if (p.id === 'soft-grey-hoodie') Object.assign(g, { ease: 1.12, length: 34 });
  return g;
}

export const tryOnSpec = (p: Pick<Product, 'id' | 'kind'>): TryOnSpec => {
  const g = geoFor(p);
  return { sleeve: g.sleeve, sleeveFrac: g.sleeveFrac, sleeveEase: g.sleeveEase, drop: g.drop };
};

// ---------- fabric ----------
function fabricDefs(f: Fabric, base: string, id: string): { defs: string; overlay: (d: string) => string } {
  const dark = lum(base) < 0.35;
  const line = dark ? tint(base, 0.22) : shade(base, 0.16);
  const hi = tint(base, 0.35);
  let pat = '';
  switch (f) {
    case 'linen':
      pat = `<pattern id="${id}t" width="46" height="9" patternUnits="userSpaceOnUse"><path d="M0 2h18M24 2h14M6 6.5h30" stroke="${line}" stroke-width="0.8" opacity="0.55"/><path d="M30 4.5h12" stroke="${hi}" stroke-width="0.7" opacity="0.5"/></pattern>`; break;
    case 'oxford':
      pat = `<pattern id="${id}t" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="1.5" height="1.5" fill="${hi}" opacity="0.22"/><rect x="1.5" y="1.5" width="1.5" height="1.5" fill="${hi}" opacity="0.22"/></pattern>`; break;
    case 'denim':
      pat = `<pattern id="${id}t" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><path d="M0 1.2h5" stroke="${tint(base, 0.28)}" stroke-width="1" opacity="0.55"/><path d="M0 3.7h5" stroke="${shade(base, 0.15)}" stroke-width="0.8" opacity="0.4"/></pattern>`; break;
    case 'twill':
      pat = `<pattern id="${id}t" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 2h4" stroke="${line}" stroke-width="0.7" opacity="0.45"/></pattern>`; break;
    case 'rib':
      pat = `<pattern id="${id}t" width="4.5" height="10" patternUnits="userSpaceOnUse"><path d="M1 0v10" stroke="${line}" stroke-width="1.1" opacity="0.6"/><path d="M3.2 0v10" stroke="${hi}" stroke-width="0.6" opacity="0.25"/></pattern>`; break;
    case 'fleece':
      pat = `<pattern id="${id}t" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="2" r="0.7" fill="${line}" opacity="0.35"/><circle cx="5" cy="5.5" r="0.6" fill="${hi}" opacity="0.3"/></pattern>`; break;
    case 'wool':
      pat = `<pattern id="${id}t" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.6" fill="${line}" opacity="0.4"/><circle cx="4" cy="3.5" r="0.5" fill="${hi}" opacity="0.3"/><circle cx="2.5" cy="5" r="0.4" fill="${line}" opacity="0.3"/></pattern>`; break;
    case 'cotton':
      pat = `<pattern id="${id}t" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.45" fill="${line}" opacity="0.25"/><circle cx="3.5" cy="3.5" r="0.4" fill="${hi}" opacity="0.25"/></pattern>`; break;
    case 'satin':
      pat = `<linearGradient id="${id}t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.35" stop-color="#fff" stop-opacity="${dark ? 0.16 : 0.34}"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.02"/><stop offset="0.7" stop-color="#fff" stop-opacity="${dark ? 0.12 : 0.26}"/><stop offset="1" stop-color="#000" stop-opacity="0.08"/></linearGradient>`; break;
  }
  return { defs: pat, overlay: (d) => `<path d="${d}" fill="url(#${id}t)"/>` };
}

function shadingDefs(base: string, id: string) {
  const s = shade(base, lum(base) < 0.2 ? 0.55 : 0.32);
  const h = tint(base, 0.5);
  return `<linearGradient id="${id}sx" x1="0" x2="1"><stop offset="0" stop-color="${s}" stop-opacity="0.55"/><stop offset="0.18" stop-color="${s}" stop-opacity="0.08"/><stop offset="0.42" stop-color="${h}" stop-opacity="0.10"/><stop offset="0.6" stop-color="${h}" stop-opacity="0.05"/><stop offset="0.84" stop-color="${s}" stop-opacity="0.1"/><stop offset="1" stop-color="${s}" stop-opacity="0.6"/></linearGradient>
<linearGradient id="${id}sy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${h}" stop-opacity="0.12"/><stop offset="0.5" stop-color="${s}" stop-opacity="0"/><stop offset="1" stop-color="${s}" stop-opacity="0.08"/></linearGradient>`;
}

// ---------- body ----------
const f1 = (n: number) => Math.round(n * 10) / 10;
const P = (x: number, y: number) => `${f1(x)},${f1(y)}`;

function bodyGeometry(g: Geo & { kind: GarmentKind }) {
  const e = g.ease;
  const nh = g.neckHalf * (1 + (e - 1) * 0.3);
  const neckY = 62;
  const so = (93 + g.shoulderDrop) * e; // shoulder outer half-width
  const shY = 86 + g.shoulderDrop * 0.5;
  const ap = 95 * e + g.shoulderDrop * 0.6;
  const armY = 152 + g.shoulderDrop;
  const wa = 100 * e * g.waist;
  const waistY = 222;
  const hemY = 300 + g.length;
  const hh = (g.kind === 'blazer' ? 110 : g.length < 0 ? 99 * g.waist : 104) * e;
  const curveUp = g.hem === 'curved' ? 16 : 0;
  return { e, nh, neckY, so, shY, ap, armY, wa, waistY, hemY, hh, curveUp };
}

function necklinePath(g: Geo, b: ReturnType<typeof bodyGeometry>) {
  const { nh, neckY } = b;
  const L = 200 - nh, R = 200 + nh, D = g.neckDip;
  if (g.neck === 'v' || g.neck === 'lapel' || g.neck === 'hood') return `L${P(200, D)} L${P(R, neckY)}`;
  const cy = neckY + (D - neckY) / 0.75;
  return `C${P(L + 3, cy)} ${P(R - 3, cy)} ${P(R, neckY)}`;
}

function outline(g: Geo & { kind: GarmentKind }) {
  const b = bodyGeometry(g);
  const { nh, neckY, so, shY, ap, armY, wa, waistY, hemY, hh, curveUp } = b;
  const side = (s: 1 | -1) => (x: number) => 200 + s * x;
  const R = side(1), L = side(-1);
  const hemSide = hemY - curveUp;
  const hemCtrl = 2 * (hemY + (g.hem === 'curved' ? 4 : 3)) - hemSide;
  const d = [
    `M${P(L(nh), neckY)}`,
    necklinePath(g, b),
    `L${P(R(so), shY)}`,
    `C${P(R(so + 1), shY + 22)} ${P(R(ap), armY - 24)} ${P(R(ap), armY)}`,
    `C${P(R(ap), armY + 30)} ${P(R(wa), waistY - 34)} ${P(R(wa), waistY)}`,
    `C${P(R(wa), waistY + 30)} ${P(R(hh), hemSide - 40)} ${P(R(hh), hemSide)}`,
    `Q${P(200, hemCtrl)} ${P(L(hh), hemSide)}`,
    `C${P(L(hh), hemSide - 40)} ${P(L(wa), waistY + 30)} ${P(L(wa), waistY)}`,
    `C${P(L(wa), waistY - 34)} ${P(L(ap), armY + 30)} ${P(L(ap), armY)}`,
    `C${P(L(ap), armY - 24)} ${P(L(so + 1), shY + 22)} ${P(L(so), shY)}`,
    'Z',
  ].join(' ');
  return { d, b };
}

function stitch(color: string, d: string, w = 0.9, dash = '3 2.2') {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round" opacity="0.85"/>`;
}

function details(p: Product, g: Geo, b: ReturnType<typeof bodyGeometry>, base: string, id: string): string {
  const dark = lum(base) < 0.35;
  const seam = dark ? tint(base, 0.18) : shade(base, 0.22);
  const deep = shade(base, dark ? 0.45 : 0.3);
  const hi = tint(base, dark ? 0.15 : 0.45);
  const thread = p.fabric === 'denim' ? '#C9973F' : dark ? tint(base, 0.3) : shade(base, 0.28);
  const { nh, neckY, hemY, hh, curveUp, e } = b;
  const L = 200 - nh, R = 200 + nh;
  const out: string[] = [];
  const hemSide = hemY - curveUp;
  const hemLine = (dy: number) => `M${P(200 - hh + 3, hemSide - dy)} Q${P(200, 2 * (hemY + 3 - dy) - (hemSide - dy))} ${P(200 + hh - 3, hemSide - dy)}`;
  // gentle drape folds from the armpits
  out.push(`<path d="M${P(200 - b.ap + 8, b.armY + 6)} q 26 30 34 82 M${P(200 + b.ap - 8, b.armY + 6)} q -26 30 -34 82" stroke="${deep}" stroke-width="5" fill="none" opacity="0.12" stroke-linecap="round"/>`);

  switch (g.neck) {
    case 'crew': case 'scoop': {
      const cy = neckY + (g.neckDip - neckY) / 0.75;
      const band = g.neck === 'crew' ? 8 : 6;
      out.push(`<path d="M${P(L, neckY)} C${P(L + 3, cy)} ${P(R - 3, cy)} ${P(R, neckY)}" fill="none" stroke="${shade(base, dark ? 0 : 0.06)}" stroke-width="${band * 2}" stroke-linecap="round" clip-path="url(#${id}clip)"/>`);
      out.push(`<path d="M${P(L, neckY)} C${P(L + 3, cy)} ${P(R - 3, cy)} ${P(R, neckY)}" fill="none" stroke="${deep}" stroke-width="1.4" opacity="0.55"/>`);
      out.push(stitch(seam, `M${P(L - band + 1, neckY + 4)} C${P(L - band + 4, cy + band)} ${P(R + band - 4, cy + band)} ${P(R + band - 1, neckY + 4)}`, 0.8));
      break;
    }
    case 'v': {
      out.push(`<path d="M${P(L, neckY)} L${P(200, g.neckDip)} L${P(R, neckY)}" fill="none" stroke="${hi}" stroke-width="10" stroke-linejoin="round" clip-path="url(#${id}clip)" opacity="0.6"/>`);
      out.push(`<path d="M${P(L, neckY)} L${P(200, g.neckDip)} L${P(R, neckY)}" fill="none" stroke="${deep}" stroke-width="1.2" opacity="0.5"/>`);
      out.push(`<path d="M200 ${g.neckDip} V${hemY - 6}" stroke="${seam}" stroke-width="1" opacity="0.5"/>`);
      break;
    }
    case 'collar': {
      // collar band behind the neck + two pointed collar leaves
      out.push(`<path d="M${P(L - 4, neckY + 2)} Q${P(200, neckY - 22)} ${P(R + 4, neckY + 2)} L${P(R - 2, neckY + 8)} Q${P(200, neckY - 12)} ${P(L + 2, neckY + 8)} Z" fill="${shade(base, 0.12)}"/>`);
      const leaf = (s: 1 | -1) => {
        const x = (v: number) => 200 + s * v;
        return `<path d="M${P(x(nh + 6), neckY - 2)} L${P(x(nh + 20), neckY + 44)} L${P(x(4), g.neckDip + 10)} L${P(x(nh - 6), neckY + 10)} Z" fill="${base}" stroke="${deep}" stroke-width="1.2" stroke-linejoin="round"/>` +
          `<path d="M${P(x(nh + 6), neckY - 2)} L${P(x(nh + 20), neckY + 44)} L${P(x(4), g.neckDip + 10)} L${P(x(nh - 6), neckY + 10)} Z" fill="url(#${id}t)"/>` +
          stitch(seam, `M${P(x(nh + 15), neckY + 40)} L${P(x(9), g.neckDip + 4)}`, 0.7, '2 1.6');
      };
      out.push(leaf(-1), leaf(1));
      // placket + buttons
      out.push(`<path d="M193 ${g.neckDip + 8} V${hemY - 2} M207 ${g.neckDip + 8} V${hemY - 2}" stroke="${seam}" stroke-width="1" opacity="0.7"/>`);
      for (let y = g.neckDip + 16; y < hemY - 10; y += 38) out.push(`<circle cx="200" cy="${y}" r="3.4" fill="${tint(base, 0.55)}" stroke="${deep}" stroke-width="0.7"/><circle cx="199" cy="${y - 0.6}" r="0.6" fill="${deep}"/><circle cx="201" cy="${y + 0.6}" r="0.6" fill="${deep}"/>`);
      // chest pocket on the wearer's left (viewer right)
      out.push(`<path d="M${226 * 1} 130 h34 v38 l-17 6 l-17 -6 Z" fill="none" stroke="${deep}" stroke-width="1" opacity="0.55"/>`);
      out.push(stitch(seam, 'M228 134 h30', 0.7, '2 1.6'));
      // shoulder yoke
      out.push(stitch(seam, `M${P(200 - b.so + 6, b.shY + 18)} Q200 ${b.shY + 30} ${P(200 + b.so - 6, b.shY + 18)}`, 0.8));
      break;
    }
    case 'hood': {
      // hood edges lying on the shoulders, crossing into a V at the front
      const hood = (s: 1 | -1) => {
        const x = (v: number) => 200 + s * v;
        return `<path d="M${P(x(nh + 26), neckY + 26)} C${P(x(nh + 28), neckY - 2)} ${P(x(nh + 8), neckY - 14)} ${P(x(nh - 8), neckY - 10)} L${P(x(nh - 6), neckY - 2)} L${P(x(2), g.neckDip)} L${P(x(-10), g.neckDip + 8)} Z" fill="${shade(base, 0.08)}" stroke="${deep}" stroke-width="1"/>` +
          `<path d="M${P(x(nh - 4), neckY - 8)} C${P(x(nh + 14), neckY - 6)} ${P(x(nh + 18), neckY + 6)} ${P(x(nh + 20), neckY + 22)}" fill="none" stroke="${deep}" stroke-width="2" opacity="0.35"/>`;
      };
      out.push(hood(1), hood(-1));
      // drawcords
      out.push(`<path d="M188 ${g.neckDip - 18} q -3 40 2 70 M212 ${g.neckDip - 18} q 3 40 -2 64" stroke="${dark ? '#d9d6cf' : tint(base, 0.65)}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`);
      out.push(`<rect x="186" y="${g.neckDip + 50}" width="6" height="9" rx="1.5" fill="${dark ? '#bdbab3' : shade(base, 0.3)}"/><rect x="209" y="${g.neckDip + 44}" width="6" height="9" rx="1.5" fill="${dark ? '#bdbab3' : shade(base, 0.3)}"/>`);
      // kangaroo pocket
      const py = hemY - 100;
      out.push(`<path d="M${P(200 - 62 * e, py + 74)} L${P(200 - 50 * e, py)} H${P(200 + 50 * e, py)} L${P(200 + 62 * e, py + 74)} Z" fill="${shade(base, 0.04)}" stroke="${deep}" stroke-width="1.1" opacity="0.9"/>`);
      out.push(stitch(seam, `M${P(200 - 48 * e, py + 5)} H${P(200 + 48 * e, py + 5)}`, 0.8));
      out.push(`<path d="M${P(200 - 50 * e, py)} L${P(200 - 62 * e, py + 74)} M${P(200 + 50 * e, py)} L${P(200 + 62 * e, py + 74)}" stroke="${deep}" stroke-width="2.2" opacity="0.35"/>`);
      break;
    }
    case 'jacketcollar': {
      // spread collar over the shoulders
      const leaf = (s: 1 | -1) => {
        const x = (v: number) => 200 + s * v;
        return `<path d="M${P(x(nh + 4), neckY - 8)} Q${P(x(nh + 34), neckY + 4)} ${P(x(nh + 44), neckY + 30)} L${P(x(10), g.neckDip + 22)} L${P(x(nh - 8), neckY + 6)} Z" fill="${shade(base, 0.05)}" stroke="${deep}" stroke-width="1.3" stroke-linejoin="round"/>` +
          stitch(thread, `M${P(x(nh + 38), neckY + 30)} L${P(x(14), g.neckDip + 16)}`, 1);
      };
      out.push(`<path d="M${P(L - 6, neckY + 2)} Q200 ${neckY - 22} ${P(R + 6, neckY + 2)} L${P(R, neckY + 8)} Q200 ${neckY - 10} ${P(L, neckY + 8)} Z" fill="${shade(base, 0.2)}"/>`);
      out.push(leaf(-1), leaf(1));
      // placket
      out.push(stitch(thread, `M190 ${g.neckDip + 20} V${hemY - 4}`, 1.1), stitch(thread, `M210 ${g.neckDip + 20} V${hemY - 4}`, 1.1));
      // yoke
      out.push(`<path d="M${P(200 - b.so + 4, b.shY + 34)} L${P(200 - 34, b.shY + 44)} L200 ${b.shY + 30} L${P(200 + 34, b.shY + 44)} L${P(200 + b.so - 4, b.shY + 34)}" fill="none" stroke="${deep}" stroke-width="1" opacity="0.6"/>`);
      out.push(stitch(thread, `M${P(200 - b.so + 4, b.shY + 39)} L${P(200 - 34, b.shY + 49)} L200 ${b.shY + 35} L${P(200 + 34, b.shY + 49)} L${P(200 + b.so - 4, b.shY + 39)}`, 1));
      // flap chest pockets
      for (const s of [-1, 1] as const) {
        const cx = 200 + s * 50 * e;
        out.push(`<path d="M${P(cx - 24, 156)} h48 v38 l-24 7 l-24 -7 Z" fill="none" stroke="${deep}" stroke-width="1" opacity="0.6"/>`);
        out.push(`<path d="M${P(cx - 26, 150)} h52 l-4 20 l-22 6 l-22 -6 Z" fill="${shade(base, 0.06)}" stroke="${deep}" stroke-width="1.1"/>`);
        out.push(stitch(thread, `M${P(cx - 22, 154)} h44 l-3 14 l-19 5 l-19 -5 Z`, 0.9));
        out.push(`<circle cx="${f1(cx)}" cy="170" r="3.6" fill="#B07C3C" stroke="#7A5328" stroke-width="0.8"/>`);
        // vertical panel seams
        out.push(`<path d="M${P(cx, 202)} V${hemY - 26}" stroke="${deep}" stroke-width="1" opacity="0.5"/>`, stitch(thread, `M${P(cx + 4, 204)} V${hemY - 28}`, 0.9));
      }
      // buttons
      for (let y = g.neckDip + 28; y < hemY - 30; y += 42) out.push(`<circle cx="200" cy="${y}" r="4.2" fill="#B07C3C" stroke="#7A5328" stroke-width="0.9"/>`);
      // waistband
      out.push(`<path d="${hemLine(24)}" stroke="${deep}" stroke-width="1.1" fill="none" opacity="0.7"/>`, stitch(thread, hemLine(20)), stitch(thread, hemLine(6)));
      out.push(`<circle cx="200" cy="${hemY - 12}" r="4.2" fill="#B07C3C" stroke="#7A5328" stroke-width="0.9"/>`);
      break;
    }
    case 'stand': {
      out.push(`<path d="M${P(L - 4, neckY + 10)} Q${P(L - 2, neckY - 16)} ${P(L + 4, neckY - 18)} Q200 ${neckY - 10} ${P(R - 4, neckY - 18)} Q${P(R + 2, neckY - 16)} ${P(R + 4, neckY + 10)} Q200 ${neckY + 22} ${P(L - 4, neckY + 10)} Z" fill="${shade(base, 0.08)}" stroke="${deep}" stroke-width="1.2"/>`);
      out.push(stitch(seam, `M${P(L, neckY - 8)} Q200 ${neckY + 2} ${P(R, neckY - 8)}`, 0.8));
      // zip + storm placket
      out.push(`<path d="M200 ${neckY + 16} V${hemY - 2}" stroke="${deep}" stroke-width="2.2"/>`, `<path d="M200 ${neckY + 16} V${hemY - 2}" stroke="#8b8b86" stroke-width="1" stroke-dasharray="1.2 1.2"/>`);
      out.push(`<rect x="197" y="${neckY + 20}" width="6" height="12" rx="1.5" fill="#8b8b86"/>`);
      out.push(stitch(seam, `M210 ${neckY + 20} V${hemY - 4}`, 0.8));
      // pockets
      for (const s of [-1, 1] as const) {
        const cx = 200 + s * 48 * e;
        out.push(`<path d="M${P(cx - 22, 140)} h44 v40 h-44 Z" fill="none" stroke="${deep}" stroke-width="1" opacity="0.55"/><path d="M${P(cx - 24, 134)} h48 v14 h-48 Z" fill="${shade(base, 0.05)}" stroke="${deep}" stroke-width="1"/>`);
        const ly = hemY - 96;
        out.push(`<path d="M${P(cx - 30, ly)} h60 v54 h-60 Z" fill="none" stroke="${deep}" stroke-width="1" opacity="0.55"/><path d="M${P(cx - 32, ly - 6)} h64 v16 h-64 Z" fill="${shade(base, 0.05)}" stroke="${deep}" stroke-width="1"/>`);
        out.push(stitch(seam, `M${P(cx - 28, ly + 4)} h56`, 0.7));
      }
      // drawcord channel at the waist
      out.push(stitch(seam, `M${P(200 - b.wa + 4, b.waistY + 6)} H${P(200 + b.wa - 4, b.waistY + 6)}`, 0.8), stitch(seam, `M${P(200 - b.wa + 4, b.waistY + 14)} H${P(200 + b.wa - 4, b.waistY + 14)}`, 0.8));
      out.push(`<circle cx="${P(200 - 14, b.waistY + 26).split(',')[0]}" cy="${b.waistY + 26}" r="3" fill="#2b2b2b"/><circle cx="${200 + 14}" cy="${b.waistY + 28}" r="3" fill="#2b2b2b"/>`);
      break;
    }
    case 'lapel': {
      // notch lapels along the V opening
      const lap = (s: 1 | -1) => {
        const x = (v: number) => 200 + s * v;
        return `<path d="M${P(x(nh), neckY)} L${P(x(nh + 30), neckY + 72)} L${P(x(nh + 20), neckY + 80)} L${P(x(nh + 34), neckY + 92)} L${P(x(8), g.neckDip - 4)} L${P(x(2), g.neckDip)} L${P(x(nh - 4), neckY + 4)} Z" fill="${shade(base, 0.04)}" stroke="${deep}" stroke-width="1.3" stroke-linejoin="round"/>` +
          `<path d="M${P(x(nh + 28), neckY + 76)} L${P(x(8), g.neckDip - 4)}" stroke="${hi}" stroke-width="2.5" opacity="0.35"/>`;
      };
      out.push(lap(-1), lap(1));
      out.push(`<circle cx="203" cy="${g.neckDip + 10}" r="5" fill="${shade(base, 0.5)}"/><circle cx="203" cy="${g.neckDip + 10}" r="2.6" fill="${shade(base, 0.25)}"/>`);
      // front edge below the button
      out.push(`<path d="M200 ${g.neckDip} V${hemY - 2}" stroke="${deep}" stroke-width="1.4" opacity="0.7"/>`);
      // chest welt + flap pockets
      out.push(`<path d="M${P(200 + 40 * e, 160)} l34 -3" stroke="${deep}" stroke-width="3" opacity="0.5"/>`);
      for (const s of [-1, 1] as const) {
        const cx = 200 + s * 62 * e;
        out.push(`<path d="M${P(cx - 28, hemY - 92)} h56 v16 h-56 Z" fill="${shade(base, 0.05)}" stroke="${deep}" stroke-width="1" opacity="0.9"/>`);
      }
      // darts
      out.push(`<path d="M${P(200 - 46 * e, 200)} V${hemY - 100} M${P(200 + 46 * e, 200)} V${hemY - 100}" stroke="${deep}" stroke-width="1" opacity="0.3"/>`);
      break;
    }
  }

  // hems
  if (g.hem === 'rib') {
    out.push(`<path d="M${P(200 - hh, hemY - 26)} H${P(200 + hh, hemY - 26)} V${hemY} H${P(200 - hh, hemY)} Z" fill="url(#${id}rib)" clip-path="url(#${id}clip)"/>`);
    out.push(`<path d="M${P(200 - hh, hemY - 26)} H${P(200 + hh, hemY - 26)}" stroke="${deep}" stroke-width="1.2" opacity="0.6"/>`);
  } else if (g.hem === 'plain' || g.hem === 'curved') {
    out.push(stitch(seam, hemLine(9), 0.8));
  }
  if (p.kind === 'crop') out.push(stitch(seam, hemLine(7), 0.8));
  return out.join('');
}

function ribDefs(base: string, id: string) {
  const dark = lum(base) < 0.35;
  const l = dark ? tint(base, 0.18) : shade(base, 0.18);
  return `<pattern id="${id}rib" width="4" height="10" patternUnits="userSpaceOnUse"><rect width="4" height="10" fill="${shade(base, 0.05)}"/><path d="M1 0v10" stroke="${l}" stroke-width="1.3"/></pattern>`;
}

export function bodySVG(p: Product, hex: string, id = 'g'): string {
  const g = { ...geoFor(p), kind: p.kind } as Geo & { kind: GarmentKind };
  const { d, b } = outline(g);
  const fab = fabricDefs(p.fabric, hex, id);
  const det = details(p, g, b, hex, id);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BODY_W} ${BODY_H}" width="${BODY_W * 2}" height="${BODY_H * 2}">
<defs>${fab.defs}${shadingDefs(hex, id)}${ribDefs(hex, id)}<clipPath id="${id}clip"><path d="${d}"/></clipPath></defs>
<path d="${d}" fill="${hex}"/>${fab.overlay(d)}
<path d="${d}" fill="url(#${id}sx)"/><path d="${d}" fill="url(#${id}sy)"/>
<g clip-path="url(#${id}clip)">${det}</g>
<path d="${d}" fill="none" stroke="${shade(hex, 0.35)}" stroke-width="1.2" opacity="0.55"/>
</svg>`;
}

// ---------- sleeves ----------
function sleeveShape(part: 'short' | 'long' | 'forearm', ease: number) {
  const f = SLEEVE[part];
  const c = f.w / 2;
  const hw = (w: number) => (w / 2) * ease;
  if (part === 'short') {
    const t = hw(92), bt = hw(86), y0 = 30, y1 = f.end;
    return { f, d: `M${P(c - t, y0)} C${P(c - t + 6, 2)} ${P(c + t - 6, 2)} ${P(c + t, y0)} L${P(c + bt, y1)} L${P(c - bt, y1)} Z`, end: y1, endHalf: bt };
  }
  if (part === 'long') {
    const t = hw(92), bt = hw(72), y0 = 30, y1 = f.end - 8;
    return { f, d: `M${P(c - t, y0)} C${P(c - t + 6, 2)} ${P(c + t - 6, 2)} ${P(c + t, y0)} L${P(c + bt, y1)} Q${P(c, f.end + 6)} ${P(c - bt, y1)} Z`, end: f.end, endHalf: bt };
  }
  const t = hw(70), bt = hw(56), y1 = f.end;
  return { f, d: `M${P(c - t, 16)} Q${P(c, -6)} ${P(c + t, 16)} L${P(c + bt, y1)} L${P(c - bt, y1)} Z`, end: y1, endHalf: bt };
}

export function sleeveSVG(p: Product, hex: string, part: 'sleeve' | 'forearm', id = 's'): string {
  const g = geoFor(p);
  const which = part === 'forearm' ? 'forearm' : g.sleeve === 'short' ? 'short' : 'long';
  const { f, d, end, endHalf } = sleeveShape(which, g.sleeveEase);
  const fab = fabricDefs(p.fabric, hex, id);
  const dark = lum(hex) < 0.35;
  const seam = dark ? tint(hex, 0.18) : shade(hex, 0.22);
  const deep = shade(hex, dark ? 0.45 : 0.3);
  const thread = p.fabric === 'denim' ? '#C9973F' : seam;
  const c = f.w / 2;
  const extra: string[] = [];
  if (which === 'short') {
    extra.push(stitch(seam, `M${P(c - endHalf + 2, end - 9)} L${P(c + endHalf - 2, end - 9)}`, 0.8));
    extra.push(`<path d="M${P(c - 30, 24)} Q${c} 8 ${P(c + 30, 24)}" stroke="${deep}" stroke-width="1" fill="none" opacity="0.45"/>`);
  } else if (which === 'long') {
    extra.push(`<path d="M${P(c - 30, 24)} Q${c} 8 ${P(c + 30, 24)}" stroke="${deep}" stroke-width="1" fill="none" opacity="0.45"/>`);
    extra.push(`<path d="M${P(c + 10, 60)} q 6 50 2 120" stroke="${deep}" stroke-width="4" fill="none" opacity="0.1"/>`);
    if (p.fabric === 'denim') extra.push(stitch(thread, `M${P(c + 18, 30)} L${P(c + 14, end - 10)}`, 0.9));
  } else {
    const ribbed = p.kind === 'hoodie' || p.kind === 'sweat' || p.kind === 'longtop';
    const cuffY = end - 22;
    if (ribbed) extra.push(`<path d="M${P(c - endHalf, cuffY)} H${P(c + endHalf, cuffY)} V${end} H${P(c - endHalf, end)} Z" fill="url(#${id}rib)"/><path d="M${P(c - endHalf, cuffY)} H${P(c + endHalf, cuffY)}" stroke="${deep}" stroke-width="1" opacity="0.6"/>`);
    else {
      extra.push(`<path d="M${P(c - endHalf, cuffY)} H${P(c + endHalf, cuffY)}" stroke="${deep}" stroke-width="1.1" opacity="0.6"/>`, stitch(thread, `M${P(c - endHalf + 2, cuffY + 4)} H${P(c + endHalf - 2, cuffY + 4)}`, 0.8));
      if (p.kind !== 'blouse' && p.kind !== 'blazer') extra.push(`<circle cx="${f1(c + endHalf - 9)}" cy="${end - 10}" r="2.6" fill="${p.fabric === 'denim' ? '#B07C3C' : tint(hex, 0.5)}" stroke="${deep}" stroke-width="0.6"/>`);
      if (p.kind === 'blazer') for (let i = 0; i < 3; i++) extra.push(`<circle cx="${f1(c + endHalf - 7)}" cy="${cuffY - 6 - i * 8}" r="2.4" fill="${shade(hex, 0.5)}"/>`);
    }
    extra.push(`<path d="M${P(c - 8, 30)} q -4 50 0 110" stroke="${deep}" stroke-width="4" fill="none" opacity="0.1"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f.w} ${f.h}" width="${f.w * 3}" height="${f.h * 3}">
<defs>${fab.defs}${ribDefs(hex, id)}<linearGradient id="${id}sh" x1="0" x2="1"><stop offset="0" stop-color="${shade(hex, 0.4)}" stop-opacity="0.32"/><stop offset="0.3" stop-color="${shade(hex, 0.4)}" stop-opacity="0.05"/><stop offset="0.55" stop-color="${tint(hex, 0.5)}" stop-opacity="0.12"/><stop offset="1" stop-color="${shade(hex, 0.45)}" stop-opacity="0.38"/></linearGradient><clipPath id="${id}clip"><path d="${d}"/></clipPath></defs>
<path d="${d}" fill="${hex}"/>${fab.overlay(d)}<path d="${d}" fill="url(#${id}sh)"/>
<g clip-path="url(#${id}clip)">${extra.join('')}</g>
<path d="${d}" fill="none" stroke="${shade(hex, 0.3)}" stroke-width="0.7" opacity="0.35"/>
</svg>`;
}

// ---------- sleeve placement (shared with the renderer) ----------
export interface SleeveXform { pivot: [number, number]; angle: number; sx: number; sy: number }
// sx is negative for the viewer-left arm (mirrored art).
/**
 * Returns where a sleeve piece goes for a given body.
 * shoulder/elbow/wrist in any coordinate space; span = shoulder-joint distance in that space.
 */
export function sleeveTransforms(spec: TryOnSpec, side: -1 | 1, shoulder: [number, number], elbow: [number, number], wrist: [number, number], span: number, down: [number, number]) {
  const unit = (span * SLEEVE_UNIT_TO_SPAN) / 100; // px per sleeve unit (width)
  // pivot shifted outward (dropped shoulders shift further)
  const outward = [-down[1] * side, down[0] * side]; // perpendicular to "down", pointing away from the body centre
  const sh: [number, number] = [
    shoulder[0] + outward[0] * span * (0.05 + spec.drop) + down[0] * span * (-0.08 + spec.drop * 0.6),
    shoulder[1] + outward[1] * span * (0.05 + spec.drop) + down[1] * span * (-0.08 + spec.drop * 0.6),
  ];
  const ua = [elbow[0] - shoulder[0], elbow[1] - shoulder[1]];
  const uaLen = Math.hypot(ua[0], ua[1]) || span * BODY_RATIO.upperArm;
  const uaAng = Math.atan2(ua[1], ua[0]) - Math.PI / 2; // rotation so local +y points along the arm
  const fa = [wrist[0] - elbow[0], wrist[1] - elbow[1]];
  const faLen = Math.hypot(fa[0], fa[1]) || span * BODY_RATIO.forearm;
  const faAng = Math.atan2(fa[1], fa[0]) - Math.PI / 2;
  const S = SLEEVE;
  const out: { part: 'sleeve' | 'forearm'; frame: typeof S.short; x: SleeveXform }[] = [];
  const w = unit * side; // sleeve art already includes the garment's ease; negative = mirrored
  if (spec.sleeve === 'short') {
    const len = uaLen * spec.sleeveFrac;
    out.push({ part: 'sleeve', frame: S.short, x: { pivot: sh, angle: uaAng, sx: w, sy: len / (S.short.end - S.short.pivot[1]) } });
  } else {
    const back = span * 0.08 / (faLen || 1);
    const fp: [number, number] = [elbow[0] - fa[0] * back, elbow[1] - fa[1] * back];
    out.push({ part: 'forearm', frame: S.forearm, x: { pivot: fp, angle: faAng, sx: w, sy: (faLen * 1.02 + span * 0.08) / (S.forearm.end - S.forearm.pivot[1]) } });
    out.push({ part: 'sleeve', frame: S.long, x: { pivot: sh, angle: uaAng, sx: w, sy: (uaLen * 1.14) / (S.long.end - S.long.pivot[1]) } });
  }
  return out;
}

// ---------- flat product image ----------
function embed(svg: string, prefix: string) {
  // strip outer svg tag, namespace ids so several pieces can share one document
  const inner = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  return inner.replace(/id="([^"]+)"/g, `id="${prefix}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${prefix}$1)`);
}

export function flatSVG(p: Product, hex: string): string {
  if (!p.tryOn) return illustrationSVG(p, hex);
  const spec = tryOnSpec(p);
  const span = ANCHOR_SPAN;
  const down: [number, number] = [0, 1];
  const parts: string[] = [];
  for (const side of [-1, 1] as const) {
    const sh: [number, number] = side < 0 ? [ANCHORS.shL[0], ANCHORS.shL[1]] : [ANCHORS.shR[0], ANCHORS.shR[1]];
    const a1 = (side * 16 * Math.PI) / 180, a2 = (side * 8 * Math.PI) / 180;
    const el: [number, number] = [sh[0] + Math.sin(a1) * span * BODY_RATIO.upperArm, sh[1] + Math.cos(a1) * span * BODY_RATIO.upperArm];
    const wr: [number, number] = [el[0] + Math.sin(a2) * span * BODY_RATIO.forearm, el[1] + Math.cos(a2) * span * BODY_RATIO.forearm];
    for (const t of sleeveTransforms(spec, side, sh, el, wr, span, down)) {
      const svg = sleeveSVG(p, hex, t.part, `${t.part}${side < 0 ? 'l' : 'r'}`);
      const { pivot, angle, sx, sy } = t.x;
      const fr = t.frame;
      parts.push(`<g transform="translate(${f1(pivot[0])} ${f1(pivot[1])}) rotate(${f1((angle * 180) / Math.PI)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)}) translate(${-fr.pivot[0]} ${-fr.pivot[1]})">${embed(svg, `${t.part}${side}`)}</g>`);
    }
  }
  // body below sleeves for the flat lay, sleeves are drawn on top like in the try-on
  const body = embed(bodySVG(p, hex, 'b'), 'B');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 20 420 ${BODY_H - 10}" width="840" height="860" role="img" aria-label="${p.name}">${body}${parts.join('')}</svg>`;
}

// ---------- illustrations for garments without try-on support ----------
export function illustrationSVG(p: Product, hex: string): string {
  const id = 'i';
  const fab = fabricDefs(p.fabric, hex, id);
  const dark = lum(hex) < 0.35;
  const deep = shade(hex, dark ? 0.5 : 0.32);
  const seam = p.fabric === 'denim' ? '#C9973F' : dark ? tint(hex, 0.2) : shade(hex, 0.22);
  let d = '', extra = '';
  if (p.kind === 'jeans' || p.kind === 'trousers' || p.kind === 'widetrousers') {
    const wide = p.kind === 'widetrousers' ? 36 : p.kind === 'trousers' ? 6 : 12;
    d = `M120 60 H280 L${290 + wide} 420 H${214 + wide * 0.2} L200 150 L${186 - wide * 0.2} 420 H${110 - wide} Z`;
    extra = `<path d="M120 60 H280 V86 H120 Z" fill="${shade(hex, 0.06)}" stroke="${deep}" stroke-width="1"/>` +
      stitch(seam, 'M122 80 H278', 1) +
      `<path d="M200 86 V150" stroke="${deep}" stroke-width="1.2"/>` + stitch(seam, 'M206 88 V140 Q206 150 198 152', 0.9) +
      (p.kind === 'trousers' ? `<path d="M160 90 L148 410 M240 90 L252 410" stroke="${tint(hex, 0.3)}" stroke-width="1.5" opacity="0.7"/>` : '') +
      (p.kind !== 'trousers' && p.kind !== 'widetrousers' ? stitch(seam, 'M128 92 Q150 120 170 92', 1) + stitch(seam, 'M272 92 Q250 120 230 92', 1) : `<path d="M134 92 L150 140 M266 92 L250 140" stroke="${deep}" stroke-width="1.2"/>`) +
      `<circle cx="200" cy="73" r="4" fill="${p.fabric === 'denim' ? '#B07C3C' : shade(hex, 0.4)}"/>`;
  } else {
    // dresses
    const linen = p.kind === 'linendress';
    d = linen
      ? 'M164 40 Q200 70 236 40 L262 52 L296 96 L270 116 L254 100 L250 190 L310 430 H90 L150 190 L146 100 L130 116 L104 96 L138 52 Z'
      : 'M170 40 L178 40 L186 104 Q200 112 214 104 L222 40 L230 40 L238 120 Q246 170 236 200 L300 440 H100 L164 200 Q154 170 162 120 Z';
    extra = linen
      ? `<path d="M150 190 Q200 200 250 190" stroke="${deep}" stroke-width="1.2" fill="none"/><path d="M196 194 q-30 40 -26 80 M204 194 q24 40 30 86" stroke="${shade(hex, 0.12)}" stroke-width="5" fill="none" stroke-linecap="round"/>` + stitch(seam, 'M98 418 H302', 1)
      : `<path d="M200 130 q-20 140 -40 300 M200 130 q16 140 50 300" stroke="#fff" stroke-width="10" opacity="0.06" fill="none"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 20 420 ${BODY_H - 10}" width="840" height="860" role="img" aria-label="${p.name}">
<defs>${fab.defs}${shadingDefs(hex, id)}<clipPath id="${id}clip"><path d="${d}"/></clipPath></defs>
<path d="${d}" fill="${hex}"/>${fab.overlay(d)}<path d="${d}" fill="url(#${id}sx)"/><path d="${d}" fill="url(#${id}sy)"/>
<g clip-path="url(#${id}clip)">${extra}</g><path d="${d}" fill="none" stroke="${shade(hex, 0.35)}" stroke-width="1.2" opacity="0.55"/></svg>`;
}
