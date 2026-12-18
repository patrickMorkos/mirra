import { href } from '../router.ts';

export function NotFound() {
  return (
    <div className="wrap prose">
      <h1>Not found</h1>
      <p className="muted">That page doesn’t exist in this demo.</p>
      <a className="btn" href={href('/')}>Go home</a>
    </div>
  );
}

export function HowItWorks() {
  return (
    <div className="wrap prose">
      <span className="chip">How it works</span>
      <h1 style={{ marginTop: 12 }}>Pose-guided placement, entirely on your device.</h1>
      <p className="muted">MIRRA’s fitting room is an honest, zero-cost prototype. Here is exactly what happens when you try something on.</p>
      <h2>1. A pose model finds your body</h2>
      <p>Your photo or camera frame is passed to <strong>MediaPipe Pose Landmarker</strong> (Google, Apache-2.0 licence), running in your browser through WebAssembly and, where available, your GPU. It returns 33 body landmarks. MIRRA uses the shoulders, hips, elbows, wrists, hands and nose. The model files are served from this site; no image is sent to a server.</p>
      <h2>2. The garment is warped to match</h2>
      <p>Each try-on garment is an original, transparent illustration with defined anchor points at the shoulders and hips. The torso is split into a mesh of small triangles and mapped onto your detected shoulders and hips, so it follows your width, height and lean. Sleeves are placed separately along your upper arms and forearms.</p>
      <h2>3. A little occlusion and light</h2>
      <p>Your detected arms, hands and face are kept in front of the garment, and a subtle amount of your photo’s shading is carried onto the fabric. Your face, background and body shape are never altered.</p>
      <h2>What it is not</h2>
      <ul>
        <li>It is <strong>not generative AI</strong> and not photorealistic. No new image of you is synthesised.</li>
        <li>It is <strong>not a size or fit recommendation</strong>. Landmarks are approximate and the garments are illustrations.</li>
        <li>It does not recognise faces or identify anyone.</li>
        <li>Trousers, jeans and dresses are not supported yet: placement on the lower body didn’t look convincing enough to ship.</li>
      </ul>
      <h2>Tips for a good result</h2>
      <ul>
        <li>Face the camera, arms relaxed slightly away from your sides.</li>
        <li>Keep shoulders and hips in the frame, in even light.</li>
        <li>Fitted clothing underneath gives cleaner edges.</li>
        <li>Use the adjustment sliders to fine-tune scale, width, height, rotation and position.</li>
      </ul>
      <h2>Photorealistic try-on?</h2>
      <p>We evaluated open-source diffusion try-on models (for example CatVTON). They need a capable GPU and gigabytes of weights, so they can’t run for free inside a phone browser, and we won’t send your photos to a third-party demo server. The app has a disabled adapter where such a service could be plugged in later.</p>
      <div className="actions" style={{ marginTop: 24 }}><a className="btn ai" href={href('/fitting-room')}>Open the fitting room</a><a className="btn ghost" href={href('/privacy')}>Privacy details</a></div>
    </div>
  );
}

export function About() {
  return (
    <div className="wrap prose">
      <span className="chip">About</span>
      <h1 style={{ marginTop: 12 }}>MIRRA is a proof of concept.</h1>
      <p>MIRRA is a fictional fashion brand created to demonstrate an on-device AI fitting room for a Lebanese online store, built on a zero budget with open-source tools and free static hosting.</p>
      <ul>
        <li>All products, prices, stock levels, orders and delivery fees are invented.</li>
        <li>Product images are original vector illustrations generated for this project.</li>
        <li>The homepage editorial image and the two sample people were generated with an open text-to-image model. They are not real people.</li>
        <li>Nothing is sold, charged or shipped. The checkout is a simulation.</li>
      </ul>
      <p className="muted">Built with React, TypeScript, Vite and MediaPipe Tasks Vision. Fonts: Instrument Serif and Inter (SIL Open Font License), self-hosted.</p>
    </div>
  );
}

export function Privacy() {
  return (
    <div className="wrap prose">
      <span className="chip">Privacy</span>
      <h1 style={{ marginTop: 12 }}>Your photos stay on your device.</h1>
      <h2>Photos and camera</h2>
      <ul>
        <li>Photos you choose and camera frames are processed in your browser’s memory. They are <strong>never uploaded</strong>, logged, stored or used for training.</li>
        <li>Photos are not saved to localStorage, IndexedDB or any cache. Closing the tab or pressing <em>Delete my images</em> discards them.</li>
        <li>The camera is only switched on after you press a button and grant permission. <em>Stop camera</em> releases it, and so does leaving the page. Microphone access is never requested.</li>
        <li>No face recognition or identification is performed.</li>
        <li>Only use photos of adults that you have permission to use.</li>
      </ul>
      <h2>Network</h2>
      <p>This site loads its code, fonts, model weights and images from its own address only. A Content Security Policy blocks connections to any other server, so the page cannot send your images elsewhere even by mistake. There are no analytics, trackers or advertising scripts.</p>
      <h2>What is stored</h2>
      <p>Your bag and wishlist (product IDs, sizes and colours) are kept in this browser’s localStorage so they survive a reload. Checkout details stay in memory and are discarded after the demo order. Diagnostics (timings and counts only, never images) stay in memory.</p>
      <h2>Hosting</h2>
      <p>The site is served as static files by GitHub Pages, which, like any web host, may keep standard server logs of requests (IP address, page requested) under GitHub’s own privacy terms. Those requests never contain your photos.</p>
    </div>
  );
}
