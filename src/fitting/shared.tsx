import { useState } from 'react';
import { TRY_ON_PRODUCTS, garmentPart, getProduct, productImage, type Product } from '../data/catalog.ts';
import { tryOnSpec } from '../garments/svg.ts';
import { loadGarment } from '../tryon/render.ts';
import { href } from '../router.ts';

export function resolveSelection(q: URLSearchParams) {
  const p = getProduct(q.get('p') ?? '') ;
  const product = p?.tryOn ? p : TRY_ON_PRODUCTS[0];
  const c = product.colors.find((x) => x.id === q.get('c'))?.id ?? product.colors[0].id;
  return { product, color: c, unsupported: p && !p.tryOn ? p : null };
}

export function garmentFor(p: Product, color: string) {
  const spec = tryOnSpec(p);
  return loadGarment(`${p.id}--${color}`, {
    body: garmentPart(p, color, 'body'),
    sleeve: garmentPart(p, color, 'sleeve'),
    forearm: spec.sleeve === 'long' ? garmentPart(p, color, 'forearm') : undefined,
  }, spec);
}

export function GarmentPicker({ product, color, onChange }: { product: Product; color: string; onChange: (p: Product, c: string) => void }) {
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="garment-strip" role="group" aria-label="Choose a garment">
        {TRY_ON_PRODUCTS.map((p) => (
          <button key={p.id} aria-pressed={p.id === product.id} onClick={() => onChange(p, p.colors.find((c) => c.id === color)?.id ?? p.colors[0].id)} title={p.name}>
            <img src={productImage(p)} alt="" loading="lazy" />
            <span>{p.name.replace(/^(Essential|Everyday|Oversized|Urban|Classic|Midnight|Stone|Soft|Women’s) /, '')}</span>
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span className="label">{product.name} · ${product.price}</span>
        <div className="color-row" role="radiogroup" aria-label="Colour">
          {product.colors.map((c) => <button key={c.id} role="radio" aria-checked={c.id === color} aria-label={c.name} title={c.name} className="color-btn" onClick={() => onChange(product, c.id)}><span style={{ background: c.hex }} /></button>)}
        </div>
        <a className="link small" href={href(`/product/${product.id}`)}>Product page</a>
      </div>
    </div>
  );
}

const CONSENT_KEY = 'mirra.consent';
export function hasConsent() { try { return sessionStorage.getItem(CONSENT_KEY) === '1'; } catch { return false; } }

export function Consent({ onAccept }: { onAccept: () => void }) {
  const [a, setA] = useState(false), [b, setB] = useState(false);
  return (
    <div className="panel consent">
      <h3 style={{ margin: 0 }}>Before you add a photo</h3>
      <label className="check"><input type="checkbox" checked={a} onChange={(e) => setA(e.target.checked)} /><span>I will only use a photo or camera image of an <strong>adult</strong> (18+) — myself, or someone who has given permission.</span></label>
      <label className="check"><input type="checkbox" checked={b} onChange={(e) => setB(e.target.checked)} /><span>I understand the image is processed <strong>only on this device</strong>, is never uploaded or saved, and the preview is an approximate visualization, not a fit guarantee.</span></label>
      <div className="actions">
        <button className="btn ai" disabled={!a || !b} onClick={() => { try { sessionStorage.setItem(CONSENT_KEY, '1'); } catch { /* ok */ } onAccept(); }}>Continue</button>
        <a className="link small" href={href('/privacy')}>Read the privacy details</a>
      </div>
    </div>
  );
}
