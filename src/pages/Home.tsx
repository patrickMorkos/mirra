import { PRODUCTS } from '../data/catalog.ts';
import { href } from '../router.ts';
import { Icon, ProductCard } from '../components.tsx';
import { t } from '../i18n.ts';

const PREVIEWS = [
  { img: './samples/preview-1.webp', product: 'oversized-beige-blazer', name: 'Oversized Beige Blazer' },
  { img: './samples/preview-2.webp', product: 'classic-denim-jacket', name: 'Classic Denim Jacket' },
  { img: './samples/preview-3.webp', product: 'sand-linen-shirt', name: 'Sand Linen Shirt' },
];

export function Home() {
  const T = t();
  const featured = PRODUCTS.filter((p) => p.featured).slice(0, 8);
  return (
    <>
      <section className="wrap hero">
        <div className="fade-in">
          <span className="chip"><Icon.lock /> On-device AI · photos never uploaded</span>
          <h1>{T.home.headline}</h1>
          <p className="lead">{T.home.sub}</p>
          <div className="ctas">
            <a className="btn ai" href={href('/fitting-room')}><Icon.spark />{T.home.tryOn}</a>
            <a className="btn ghost" href={href('/shop')}>{T.home.explore}</a>
          </div>
          <p className="muted small">{T.tagline2} Free to use, no account, no app to install.</p>
        </div>
        <div className="hero-art">
          <img src="./samples/hero.webp" alt="A woman in a beige blazer looking into a tall arched mirror" width="1104" height="1472" fetchPriority="high" />
          <div className="tag"><span className="dot" />Editorial image generated with an open AI image model. Not a try-on result; the person is not real.</div>
        </div>
      </section>

      <section className="band paper">
        <div className="wrap">
          <div className="section-head"><h2>How MIRRA works</h2><a className="link" href={href('/how-it-works')}>The technical details</a></div>
          <div className="steps">
            <div className="step"><div className="n">1</div><h3>Pick a piece</h3><p className="muted">Fourteen of our garments carry the violet Try-on tag. Choose one and a colour.</p></div>
            <div className="step"><div className="n">2</div><h3>Add yourself</h3><p className="muted">Upload a photo, take one with your camera, or step into the live mirror. Shoulders and torso in view, good light.</p></div>
            <div className="step"><div className="n">3</div><h3>See the preview</h3><p className="muted">A pose model finds your shoulders, hips and arms on your device and places the garment to match. Adjust, compare and download.</p></div>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <div className="section-head"><h2>Featured</h2><a className="link" href={href('/shop')}>View all 20 pieces</a></div>
          <div className="grid four">{featured.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </div>
      </section>

      <section className="band dark">
        <div className="wrap">
          <div className="section-head">
            <div><h2>Sample previews</h2><p className="muted" style={{ margin: 0 }}>Pre-rendered with this site’s own pipeline on synthetic sample people. Your result is computed live.</p></div>
            <a className="btn light" href={href('/fitting-room', { sample: 'a' })}>Run it on a sample</a>
          </div>
          <div className="grid">
            {PREVIEWS.map((x) => (
              <figure key={x.img} style={{ margin: 0 }}>
                <a className="img" href={href('/fitting-room', { p: x.product, sample: 'b' })} style={{ display: 'block', borderRadius: 14, overflow: 'hidden', background: '#222' }}>
                  <img src={x.img} alt={`Pre-rendered sample: ${x.name} placed on a synthetic model`} loading="lazy" width="600" height="800" />
                </a>
                <figcaption className="small muted" style={{ marginTop: 8 }}>Pre-rendered example · {x.name} · AI-assisted placement, approximate</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap" style={{ display: 'grid', gap: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          <div><h3>Private by design</h3><p className="muted">Photos and camera frames are processed in your browser. Nothing is uploaded, stored or used for training. <a href={href('/privacy')}>Privacy</a></p></div>
          <div><h3>Honest about the tech</h3><p className="muted">This is pose-guided placement of illustrated garments, not photorealistic generation and not a size guarantee.</p></div>
          <div><h3>Made for Lebanon</h3><p className="muted">USD prices, delivery to all eight governorates (simulated) and cash on delivery (simulated). Built to load on slower connections.</p></div>
        </div>
      </section>
    </>
  );
}
