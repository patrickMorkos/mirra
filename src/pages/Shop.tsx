import { useMemo, useState } from 'react';
import { CATEGORY_LABEL, PRODUCTS, type Category } from '../data/catalog.ts';
import { ProductCard } from '../components.tsx';
import { href } from '../router.ts';
import { useStore } from '../store.ts';

type Sort = 'featured' | 'price-asc' | 'price-desc' | 'name';

export function Shop({ gender, query }: { gender?: 'men' | 'women'; query: URLSearchParams }) {
  const [q, setQ] = useState(query.get('q') ?? '');
  const [cat, setCat] = useState<Category | 'all'>((query.get('cat') as Category) ?? 'all');
  const [tryOnly, setTryOnly] = useState(query.get('tryon') === '1');
  const [maxPrice, setMaxPrice] = useState(100);
  const [sort, setSort] = useState<Sort>('featured');

  const base = PRODUCTS.filter((p) => !gender || p.gender === gender);
  const cats = [...new Set(base.map((p) => p.category))];
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const r = base.filter((p) =>
      (cat === 'all' || p.category === cat) && (!tryOnly || p.tryOn) && p.price <= maxPrice &&
      (!s || `${p.name} ${p.description} ${p.colors.map((c) => c.name).join(' ')} ${CATEGORY_LABEL[p.category]}`.toLowerCase().includes(s)));
    if (sort === 'price-asc') r.sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') r.sort((a, b) => b.price - a.price);
    if (sort === 'name') r.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'featured') r.sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
    return r;
  }, [base, q, cat, tryOnly, maxPrice, sort]);

  const title = gender === 'men' ? 'Men' : gender === 'women' ? 'Women' : 'The collection';
  return (
    <div className="wrap" style={{ padding: '28px var(--pad) 56px' }}>
      <div className="section-head">
        <div><h1 style={{ fontSize: 'clamp(40px,6vw,68px)', margin: 0 }}>{title}</h1><p className="muted" style={{ margin: 0 }}>{list.length} of {base.length} pieces · fictional demo products</p></div>
        <div className="row" style={{ display: 'flex', gap: 8 }}>
          <a className="pill" style={{ display: 'inline-grid', placeItems: 'center', textDecoration: 'none' }} aria-current={!gender ? 'page' : undefined} href={href('/shop')}>All</a>
          <a className="pill" style={{ display: 'inline-grid', placeItems: 'center', textDecoration: 'none' }} href={href('/shop/women')}>Women</a>
          <a className="pill" style={{ display: 'inline-grid', placeItems: 'center', textDecoration: 'none' }} href={href('/shop/men')}>Men</a>
        </div>
      </div>
      <div className="shop-tools" role="search">
        <div className="field"><label htmlFor="q">Search</label><input id="q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search shirts, denim, colours…" /></div>
        <div className="row" role="group" aria-label="Category">
          <button className="pill" aria-pressed={cat === 'all'} onClick={() => setCat('all')}>All categories</button>
          {cats.map((c) => <button key={c} className="pill" aria-pressed={cat === c} onClick={() => setCat(c)}>{CATEGORY_LABEL[c]}</button>)}
        </div>
        <div className="row" style={{ gap: 16 }}>
          <button className="pill" aria-pressed={tryOnly} onClick={() => setTryOnly(!tryOnly)}>Try-on compatible only</button>
          <label className="small" style={{ display: 'flex', gap: 10, alignItems: 'center', flex: '1 1 220px' }}>
            <span style={{ whiteSpace: 'nowrap' }}>Max ${maxPrice}</span>
            <input type="range" min={25} max={100} step={5} value={maxPrice} onChange={(e) => setMaxPrice(+e.target.value)} aria-label="Maximum price in US dollars" />
          </label>
          <label className="small" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span>Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} style={{ width: 'auto' }}>
              <option value="featured">Featured</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="name">Name</option>
            </select>
          </label>
        </div>
      </div>
      {list.length ? <div className="grid four">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        : <div className="empty"><p>Nothing matches those filters.</p><button className="btn ghost" onClick={() => { setQ(''); setCat('all'); setTryOnly(false); setMaxPrice(100); }}>Clear filters</button></div>}
    </div>
  );
}

export function Wishlist() {
  const { wishlist } = useStore();
  const items = PRODUCTS.filter((p) => wishlist.includes(p.id));
  return (
    <div className="wrap" style={{ padding: '28px var(--pad) 56px' }}>
      <h1 style={{ fontSize: 'clamp(40px,6vw,68px)' }}>Wishlist</h1>
      {items.length ? <div className="grid four">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        : <div className="empty"><p>Your wishlist is empty. Tap the heart on any piece to save it here (stored only in this browser).</p><a className="btn" href={href('/shop')}>Browse the collection</a></div>}
    </div>
  );
}
