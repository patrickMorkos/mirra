import { useEffect, useState, type ReactNode } from 'react';
import { productImage, type Product } from './data/catalog.ts';
import { href } from './router.ts';
import { actions, money, useStore } from './store.ts';
import { t } from './i18n.ts';

const sv = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
export const Icon = {
  bag: () => <svg viewBox="0 0 24 24" {...sv}><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>,
  heart: ({ on }: { on?: boolean }) => <svg viewBox="0 0 24 24" {...sv} fill={on ? '#7868E6' : 'none'} stroke={on ? '#7868E6' : 'currentColor'}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>,
  menu: () => <svg viewBox="0 0 24 24" {...sv}><path d="M4 7h16M4 12h16M4 17h16" /></svg>,
  close: () => <svg viewBox="0 0 24 24" {...sv}><path d="M6 6l12 12M18 6 6 18" /></svg>,
  spark: () => <svg viewBox="0 0 24 24" {...sv}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" /></svg>,
  upload: () => <svg viewBox="0 0 24 24" {...sv}><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>,
  camera: () => <svg viewBox="0 0 24 24" {...sv}><path d="M4 8h3l2-3h6l2 3h3v11H4V8Z" /><circle cx="12" cy="13" r="3.5" /></svg>,
  mirror: () => <svg viewBox="0 0 24 24" {...sv}><path d="M7 21V9a5 5 0 0 1 10 0v12" /><path d="M5 21h14M10 11l3-3M10 14l5-5" /></svg>,
  person: () => <svg viewBox="0 0 24 24" {...sv}><circle cx="12" cy="6" r="3" /><path d="M6 21v-6a6 6 0 0 1 12 0v6" /></svg>,
  download: () => <svg viewBox="0 0 24 24" {...sv}><path d="M12 4v12M7 11l5 5 5-5M4 20h16" /></svg>,
  share: () => <svg viewBox="0 0 24 24" {...sv}><path d="M12 15V4M8 8l4-4 4 4M5 12v7h14v-7" /></svg>,
  trash: () => <svg viewBox="0 0 24 24" {...sv}><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" /></svg>,
  stop: () => <svg viewBox="0 0 24 24" {...sv}><rect x="6" y="6" width="12" height="12" rx="2" /></svg>,
  switch: () => <svg viewBox="0 0 24 24" {...sv}><path d="M4 9h13l-3-3M20 15H7l3 3" /></svg>,
  lock: () => <svg viewBox="0 0 24 24" {...sv}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>,
};

export function Mark({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <path d="M18 54V22a14 14 0 0 1 28 0v32" fill="none" stroke="currentColor" strokeWidth="3.6" />
      <path d="M25 54V24a7 7 0 0 1 14 0v30" fill="none" stroke="#7868E6" strokeWidth="3.6" />
    </svg>
  );
}

export function Wordmark() {
  return <a className="wordmark" href={href('/')} aria-label="MIRRA home"><Mark />MIRRA</a>;
}

export function Header({ path }: { path: string }) {
  const { cart, wishlist } = useStore();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const n = cart.reduce((s, l) => s + l.qty, 0);
  const L = t().nav;
  const links: [string, string, string?][] = [
    ['/shop', L.shop], ['/shop/women', L.women], ['/shop/men', L.men], ['/fitting-room', L.fitting, 'ai'], ['/mirror', L.mirror, 'ai'], ['/how-it-works', L.how],
  ];
  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <div className="notice" role="note"><strong>Demo store.</strong> {t().notice.replace('Experimental demo store — ', '')}</div>
      <header className="site">
        <div className="wrap bar">
          <Wordmark />
          <nav className="main" aria-label="Main">
            {links.map(([p, l, c]) => <a key={p} href={href(p)} className={c} aria-current={path === p ? 'page' : undefined}>{l}</a>)}
          </nav>
          <div className="end">
            <a className="icon-btn" href={href('/wishlist')} aria-label={`${L.wishlist} (${wishlist.length})`}><Icon.heart />{wishlist.length > 0 && <span className="badge">{wishlist.length}</span>}</a>
            <a className="icon-btn" href={href('/cart')} aria-label={`${L.bag} (${n} items)`}><Icon.bag />{n > 0 && <span className="badge">{n}</span>}</a>
            <button className="icon-btn menu-btn" aria-expanded={open} aria-controls="drawer" aria-label="Menu" onClick={() => setOpen(!open)}>{open ? <Icon.close /> : <Icon.menu />}</button>
          </div>
        </div>
        {open && (
          <nav id="drawer" className="drawer" aria-label="Mobile">
            {links.map(([p, l]) => <a key={p} href={href(p)}>{l}</a>)}
            <a href={href('/about')}>{L.about}</a><a href={href('/privacy')}>{L.privacy}</a>
          </nav>
        )}
      </header>
    </>
  );
}

export function Footer() {
  return (
    <footer className="site">
      <div className="wrap">
        <div className="cols">
          <div><Wordmark /><p style={{ marginTop: 12 }}>{t().tagline}.<br />{t().tagline2}</p></div>
          <div><strong style={{ color: '#fff' }}>Shop</strong><a href={href('/shop/women')}>Women</a><a href={href('/shop/men')}>Men</a><a href={href('/shop')}>All products</a><a href={href('/wishlist')}>Wishlist</a></div>
          <div><strong style={{ color: '#fff' }}>Try on</strong><a href={href('/fitting-room')}>AI Fitting Room</a><a href={href('/mirror')}>Live AR Mirror</a><a href={href('/how-it-works')}>How it works</a></div>
          <div><strong style={{ color: '#fff' }}>MIRRA</strong><a href={href('/about')}>About this demo</a><a href={href('/privacy')}>Privacy</a><a href={href('/diagnostics')}>Diagnostics</a></div>
        </div>
        <div className="fine">MIRRA is a fictional proof-of-concept store. Products, prices, stock and orders are not real; no payments are taken and nothing ships. Garment images are original illustrations. Pose detection: MediaPipe (Apache-2.0), running entirely in your browser.</div>
      </div>
    </footer>
  );
}

export function ProductCard({ p }: { p: Product }) {
  const { wishlist } = useStore();
  const on = wishlist.includes(p.id);
  return (
    <article className="card">
      <a className="img" href={href(`/product/${p.id}`)} aria-label={p.name}>
        <img src={productImage(p)} alt="" loading="lazy" decoding="async" width="420" height="430" />
      </a>
      <div className="flags">
        {p.tryOn && <span className="chip">Try-on</span>}
        {p.isNew && <span className="chip dark">New</span>}
      </div>
      <button className="icon-btn wish" aria-pressed={on} aria-label={on ? `Remove ${p.name} from wishlist` : `Add ${p.name} to wishlist`} onClick={() => actions.toggleWish(p.id)}><Icon.heart on={on} /></button>
      <div className="meta">
        <a className="name" href={href(`/product/${p.id}`)}>{p.name}</a>
        <span className="price">{money(p.price)}</span>
        <div className="swatches" aria-label={`${p.colors.length} colours`}>{p.colors.map((c) => <span key={c.id} className="swatch" style={{ background: c.hex }} title={c.name} />)}</div>
      </div>
    </article>
  );
}

export function Alert({ kind = 'info', title, children }: { kind?: 'info' | 'warn' | 'err' | 'ok'; title?: string; children?: ReactNode }) {
  return <div className={`alert ${kind}`} role={kind === 'err' ? 'alert' : 'status'}>{title && <strong>{title}</strong>}{children}</div>;
}

let toastSet: ((s: ReactNode) => void) | null = null;
export function toast(s: ReactNode) { toastSet?.(s); }
export function Toaster() {
  const [msg, setMsg] = useState<ReactNode>(null);
  useEffect(() => { toastSet = setMsg; return () => { toastSet = null; }; }, []);
  useEffect(() => { if (!msg) return; const id = setTimeout(() => setMsg(null), 3200); return () => clearTimeout(id); }, [msg]);
  return msg ? <div className="toast fade-in" role="status">{msg}</div> : null;
}
