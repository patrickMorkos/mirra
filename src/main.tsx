import { StrictMode, Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/instrument-serif/latin-400.css';
import '@fontsource-variable/inter/wght.css';
import './styles.css';
import { useRoute } from './router.ts';
import { Footer, Header, Toaster } from './components.tsx';
import { Home } from './pages/Home.tsx';
import { Shop, Wishlist } from './pages/Shop.tsx';
import { ProductPage } from './pages/Product.tsx';
import { Cart, Checkout, Confirmation } from './pages/Cart.tsx';
import { About, HowItWorks, NotFound, Privacy } from './pages/Static.tsx';
import { setLocale } from './i18n.ts';

// The fitting room, mirror and diagnostics pull in the CV code: load them lazily.
const FittingRoom = lazy(() => import('./fitting/FittingRoom.tsx'));
const LiveMirror = lazy(() => import('./fitting/LiveMirror.tsx'));
const Diagnostics = lazy(() => import('./pages/Diagnostics.tsx'));

setLocale('en');

function App() {
  const r = useRoute();
  const [a, b] = r.parts;
  let page;
  if (!a) page = <Home />;
  else if (a === 'shop') page = <Shop gender={b === 'men' || b === 'women' ? b : undefined} query={r.query} />;
  else if (a === 'product') page = <ProductPage id={b} />;
  else if (a === 'fitting-room') page = <FittingRoom query={r.query} />;
  else if (a === 'mirror') page = <LiveMirror query={r.query} />;
  else if (a === 'cart') page = <Cart />;
  else if (a === 'checkout') page = <Checkout />;
  else if (a === 'order-confirmed') page = <Confirmation />;
  else if (a === 'wishlist') page = <Wishlist />;
  else if (a === 'how-it-works') page = <HowItWorks />;
  else if (a === 'about') page = <About />;
  else if (a === 'privacy') page = <Privacy />;
  else if (a === 'diagnostics') page = <Diagnostics />;
  else page = <NotFound />;

  useEffect(() => {
    const titles: Record<string, string> = { shop: 'Shop', product: 'Product', 'fitting-room': 'AI Fitting Room', mirror: 'Live AR Mirror', cart: 'Bag', checkout: 'Checkout', wishlist: 'Wishlist', 'how-it-works': 'How it works', about: 'About', privacy: 'Privacy', diagnostics: 'Diagnostics' };
    document.title = a ? `${titles[a] ?? 'Not found'} — MIRRA` : 'MIRRA — See yourself differently';
  }, [a]);

  return (
    <>
      <Header path={r.path} />
      <main id="main" tabIndex={-1} style={{ outline: 'none' }}>
        <Suspense fallback={<div className="wrap" style={{ padding: '60px 0' }} role="status">Loading…</div>}>{page}</Suspense>
      </main>
      <Footer />
      <Toaster />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
