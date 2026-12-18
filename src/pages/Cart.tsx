import { useState, type FormEvent } from 'react';
import { getProduct, productImage } from '../data/catalog.ts';
import { href, go } from '../router.ts';
import { actions, cartTotals, GOVERNORATES, lastOrder, money, setLastOrder, useStore } from '../store.ts';
import { Alert, Icon } from '../components.tsx';

function Summary({ governorate }: { governorate?: string }) {
  const { cart } = useStore();
  const s = cartTotals(cart, governorate);
  return (
    <div className="panel summary">
      <h3 style={{ margin: 0 }}>Summary</h3>
      <div className="row"><span>Subtotal ({s.count} items)</span><span>{money(s.subtotal)}</span></div>
      <div className="row"><span>Delivery {governorate ? `to ${governorate}` : '(estimate)'}</span><span>{s.delivery === 0 && cart.length ? 'Free' : money(s.delivery)}</span></div>
      <div className="row total"><span>Total</span><span>{money(s.total)}</span></div>
      <p className="tiny muted" style={{ margin: 0 }}>All prices in USD. Fictional delivery fees; free over $100.</p>
    </div>
  );
}

export function Cart() {
  const { cart } = useStore();
  return (
    <div className="wrap" style={{ padding: '28px var(--pad) 56px' }}>
      <h1 style={{ fontSize: 'clamp(40px,6vw,68px)' }}>Your bag</h1>
      {!cart.length ? (
        <div className="empty"><p>Your bag is empty.</p><a className="btn" href={href('/shop')}>Explore the collection</a></div>
      ) : (
        <div className="two">
          <div className="lines">
            {cart.map((l) => {
              const p = getProduct(l.id)!;
              const c = p.colors.find((x) => x.id === l.color) ?? p.colors[0];
              return (
                <div className="line" key={l.key}>
                  <a className="thumb" href={href(`/product/${p.id}`)}><img src={productImage(p, c.id)} alt="" /></a>
                  <div style={{ display: 'grid', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><a href={href(`/product/${p.id}`)} style={{ fontWeight: 500, textDecoration: 'none' }}>{p.name}</a><span>{money(p.price * l.qty)}</span></div>
                    <span className="small muted">{c.name} · Size {l.size} · {money(p.price)} each</span>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                      <div className="qty" role="group" aria-label={`Quantity of ${p.name}`}>
                        <button aria-label="Decrease quantity" onClick={() => actions.setQty(l.key, l.qty - 1)}>−</button>
                        <span aria-live="polite">{l.qty}</span>
                        <button aria-label="Increase quantity" onClick={() => actions.setQty(l.key, l.qty + 1)} disabled={l.qty >= 10}>+</button>
                      </div>
                      <button className="link small" onClick={() => actions.remove(l.key)}>Remove</button>
                      {p.tryOn && <a className="link small" href={href('/fitting-room', { p: p.id, c: c.id })}>Try on</a>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ display: 'grid', gap: 12 }}>
            <Summary />
            <a className="btn block" href={href('/checkout')}>Checkout (demo)</a>
            <a className="btn ghost block" href={href('/shop')}>Continue shopping</a>
          </div>
        </div>
      )}
    </div>
  );
}

export function Checkout() {
  const { cart } = useStore();
  // Kept in component memory only — never stored or sent anywhere.
  const [f, setF] = useState({ name: '', phone: '', governorate: '', city: '', notes: '' });
  const [err, setErr] = useState('');
  if (!cart.length) return <div className="wrap empty"><p>Your bag is empty.</p><a className="btn" href={href('/shop')}>Shop</a></div>;
  const upd = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const fill = () => setF({ name: 'Sample Customer', phone: '+961 00 000 000', governorate: 'Beirut', city: 'Hamra (sample)', notes: 'Sample data only' });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!f.name.trim() || !f.governorate || !f.city.trim()) { setErr('Please fill in name, governorate and city (sample values are fine).'); return; }
    const s = cartTotals(cart, f.governorate);
    setLastOrder({ number: 'MR-' + Math.random().toString(36).slice(2, 8).toUpperCase(), total: s.total, items: s.count, city: `${f.city}, ${f.governorate}` });
    setF({ name: '', phone: '', governorate: '', city: '', notes: '' });
    actions.clearCart();
    go('/order-confirmed');
  };
  return (
    <div className="wrap" style={{ padding: '28px var(--pad) 56px' }}>
      <h1 style={{ fontSize: 'clamp(40px,6vw,68px)' }}>Checkout</h1>
      <Alert kind="warn" title="This is a simulated checkout.">No order is placed, nothing is charged and nothing is sent anywhere. Please use sample details, not a real address. The form is discarded once you finish.</Alert>
      <div className="two" style={{ marginTop: 20 }}>
        <form className="form panel" onSubmit={submit} noValidate>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}><h3 style={{ margin: 0 }}>Delivery (fictional)</h3><button type="button" className="btn ghost sm" onClick={fill}>Use sample data</button></div>
          <div className="pair">
            <div className="field"><label htmlFor="co-name">Full name</label><input id="co-name" type="text" autoComplete="off" value={f.name} onChange={upd('name')} /></div>
            <div className="field"><label htmlFor="co-phone">Phone (optional)</label><input id="co-phone" type="tel" autoComplete="off" value={f.phone} onChange={upd('phone')} placeholder="+961 …" /></div>
          </div>
          <div className="pair">
            <div className="field"><label htmlFor="co-gov">Governorate</label>
              <select id="co-gov" value={f.governorate} onChange={upd('governorate')}><option value="">Select…</option>{GOVERNORATES.map((g) => <option key={g}>{g}</option>)}</select></div>
            <div className="field"><label htmlFor="co-city">City / area</label><input id="co-city" type="text" autoComplete="off" value={f.city} onChange={upd('city')} placeholder="e.g. Jounieh" /></div>
          </div>
          <div className="field"><label htmlFor="co-notes">Delivery notes (optional)</label><textarea id="co-notes" rows={2} value={f.notes} onChange={upd('notes')} /></div>
          <fieldset style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 14 }}>
            <legend className="label">Payment</legend>
            <label className="check"><input type="radio" checked readOnly name="pay" /> Cash on delivery (simulated — no payment is collected)</label>
          </fieldset>
          {err && <p role="alert" style={{ color: 'var(--err)', margin: 0 }}>{err}</p>}
          <button className="btn block" type="submit"><Icon.lock />Place demo order</button>
        </form>
        <Summary governorate={f.governorate || undefined} />
      </div>
    </div>
  );
}

export function Confirmation() {
  const o = lastOrder;
  return (
    <div className="wrap prose" style={{ textAlign: 'center', margin: '0 auto' }}>
      <span className="chip">Demo order</span>
      <h1 style={{ fontSize: 'clamp(40px,6vw,64px)', marginTop: 14 }}>Thank you — order simulated.</h1>
      {o ? <p className="muted">Reference {o.number} · {o.items} items · {money(o.total)} · cash on delivery to {o.city}.</p> : <p className="muted">This confirmation is only shown once and isn’t stored.</p>}
      <p className="muted">No order was placed and none of your details were saved or sent. This was a demonstration of MIRRA’s shopping flow.</p>
      <div className="actions" style={{ justifyContent: 'center' }}>
        <a className="btn" href={href('/shop')} onClick={() => setLastOrder(null)}>Back to the shop</a>
        <a className="btn ghost" href={href('/fitting-room')} onClick={() => setLastOrder(null)}>Try something on</a>
      </div>
    </div>
  );
}
