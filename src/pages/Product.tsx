import { useEffect, useState } from 'react';
import { CATEGORY_LABEL, PRODUCTS, getProduct, productImage } from '../data/catalog.ts';
import { Icon, ProductCard, toast } from '../components.tsx';
import { href } from '../router.ts';
import { actions, money, useStore } from '../store.ts';
import { t } from '../i18n.ts';
import { NotFound } from './Static.tsx';

export function ProductPage({ id }: { id?: string }) {
  const p = getProduct(id);
  const { wishlist } = useStore();
  const [color, setColor] = useState(p?.colors[0].id ?? '');
  const [size, setSize] = useState('');
  const [view, setView] = useState(0);
  const [err, setErr] = useState('');
  useEffect(() => { setColor(p?.colors[0].id ?? ''); setSize(''); setView(0); setErr(''); }, [id]);
  if (!p) return <NotFound />;
  const col = p.colors.find((c) => c.id === color) ?? p.colors[0];
  const on = wishlist.includes(p.id);
  const views = [{ label: 'Front', zoom: false, c: col.id }, { label: 'Detail', zoom: true, c: col.id }, ...p.colors.filter((c) => c.id !== col.id).map((c) => ({ label: c.name, zoom: false, c: c.id }))];
  const v = views[Math.min(view, views.length - 1)];
  const related = PRODUCTS.filter((x) => x.id !== p.id && x.gender === p.gender && x.tryOn).slice(0, 4);
  const add = () => {
    if (!size) { setErr('Choose a size first.'); return; }
    actions.add(p.id, col.id, size);
    toast(<>Added {p.name} ({col.name}, {size}) to your bag. <a href={href('/cart')}>View bag</a></>);
  };
  return (
    <div className="wrap">
      <nav className="small muted" aria-label="Breadcrumb" style={{ paddingTop: 18 }}>
        <a href={href('/shop')}>Shop</a> / <a href={href(`/shop/${p.gender}`)}>{p.gender === 'men' ? 'Men' : 'Women'}</a> / {CATEGORY_LABEL[p.category]}
      </nav>
      <div className="pdp">
        <div className="gallery">
          <div className={`main ${v.zoom ? 'zoom' : ''}`}><img src={productImage(p, v.c)} alt={`${p.name} in ${p.colors.find((c) => c.id === v.c)?.name}, ${v.label.toLowerCase()} view (illustration)`} width="840" height="860" /></div>
          <div className="thumbs" role="group" aria-label="Product images">
            {views.map((x, i) => (
              <button key={i} aria-current={i === view} aria-label={`Show ${x.label} view`} onClick={() => { setView(i); if (i > 1) setColor(x.c); }}>
                <img src={productImage(p, x.c)} alt="" style={x.zoom ? { transform: 'scale(1.8)', transformOrigin: '50% 28%' } : undefined} />
              </button>
            ))}
          </div>
          <p className="tiny muted">Product images are original illustrations created for this fictional store.</p>
        </div>
        <div className="opts">
          <div>
            {p.isNew && <span className="chip dark" style={{ marginBottom: 10 }}>New</span>}
            <h1 style={{ fontSize: 'clamp(36px,5vw,56px)', margin: '8px 0 6px' }}>{p.name}</h1>
            <p style={{ fontSize: 22, margin: 0 }}>{money(p.price)} <span className="tiny muted">USD</span></p>
          </div>
          <p className="muted" style={{ margin: 0 }}>{p.description}</p>
          <div>
            <div className="label" id="color-l">Colour: <span style={{ fontWeight: 400 }}>{col.name}</span></div>
            <div className="color-row" role="radiogroup" aria-labelledby="color-l" style={{ marginTop: 8 }}>
              {p.colors.map((c) => <button key={c.id} role="radio" aria-checked={c.id === col.id} aria-label={c.name} className="color-btn" onClick={() => { setColor(c.id); setView(0); }}><span style={{ background: c.hex }} /></button>)}
            </div>
          </div>
          <div>
            <div className="label" id="size-l">Size {size && <span style={{ fontWeight: 400 }}>· {size} · {p.stock[size] > 0 ? `${p.stock[size]} left (fictional)` : 'out of stock'}</span>}</div>
            <div className="size-row" role="radiogroup" aria-labelledby="size-l" style={{ marginTop: 8 }}>
              {p.sizes.map((s) => {
                const out = !p.stock[s];
                return <button key={s} role="radio" aria-checked={size === s} aria-disabled={out} className={`size-btn ${out ? 'out' : ''}`} onClick={() => { if (!out) { setSize(s); setErr(''); } }} aria-label={out ? `${s}, out of stock` : s}>{s}</button>;
              })}
            </div>
            {err && <p className="small" style={{ color: 'var(--err)', margin: '8px 0 0' }} role="alert">{err}</p>}
          </div>
          {p.tryOn ? (
            <div className="tryon-box">
              <strong>See it on you, privately</strong>
              <span className="small">Upload a photo, use your camera or open the live mirror. Processing stays on your device.</span>
              <a className="btn ai block" href={href('/fitting-room', { p: p.id, c: col.id })}><Icon.spark />{t().cta.tryOn}</a>
              <a className="link small" style={{ minHeight: 32 }} href={href('/mirror', { p: p.id, c: col.id })}>Or open the Live AR Mirror (experimental)</a>
            </div>
          ) : (
            <div className="tryon-box off">
              <strong>{t().cta.notSupported}</strong>
              <span className="small muted">Virtual try-on currently supports upper-body garments only. Trousers, jeans and dresses need lower-body placement that this prototype can’t do convincingly yet.</span>
            </div>
          )}
          <div className="actions">
            <button className="btn" style={{ flex: 1 }} onClick={add}><Icon.bag />{t().cta.addToBag}</button>
            <button className="btn ghost" aria-pressed={on} onClick={() => actions.toggleWish(p.id)} aria-label={on ? 'Remove from wishlist' : 'Add to wishlist'}><Icon.heart on={on} /></button>
          </div>
          <div>
            <details className="acc" open><summary>Details</summary><ul className="small muted">{p.details.map((d) => <li key={d}>{d}</li>)}</ul></details>
            <details className="acc"><summary>Delivery &amp; returns (simulated)</summary><p className="small muted">Fictional delivery across Lebanon: Beirut $3, Mount Lebanon $4, other governorates $5, free over $100. Cash on delivery is simulated: no order is placed.</p></details>
          </div>
        </div>
      </div>
      {related.length > 0 && (
        <section style={{ paddingBottom: 48 }}>
          <h2>Also try on</h2>
          <div className="grid four">{related.map((x) => <ProductCard key={x.id} p={x} />)}</div>
        </section>
      )}
    </div>
  );
}
