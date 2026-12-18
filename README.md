# MIRRA — zero-budget AI fashion store and virtual fitting room

*See yourself differently. Don’t just imagine it. Try it on.*

MIRRA is a fictional fashion store for Lebanon with an AI fitting room that runs entirely on the device. A visitor picks a shirt, uploads a photo or uses the camera, and the browser runs real body-pose inference and composites the garment onto the photo. There is also an experimental live AR mirror. There are no servers, API keys, accounts, payments or trackers, and no photo ever leaves the device.

**Live site:** https://patrickmorkos.github.io/mirra/

> Everything here is fictional: products, prices, stock, orders and delivery fees. The checkout is a simulation.

## What works

| Area | Status |
|---|---|
| Storefront | Home, shop, women's and men's collections, search, category, try-on and price filters, sorting, product pages (colour, size, fictional stock, wishlist, add to bag), cart, simulated checkout (Lebanese governorates, cash on delivery), confirmation, how it works, about, privacy, diagnostics, 404 |
| Mode A: photo upload | JPEG, PNG and WebP (HEIC where the browser can decode it), 15 MB limit, size and dimension checks, EXIF orientation, resizing to 1600 px, drag-and-drop, the phone's photo picker |
| Mode B: camera capture | `getUserMedia` (video only), front camera by default, framing guide, capture, retake, confirm, camera switching, native `capture` fallback, mirrored preview that matches the captured image |
| Mode C: live mirror | Real-time pose tracking, One Euro smoothing, confidence gating, overlay fades when tracking is lost, adaptive inference rate with no overlapping calls, `requestVideoFrameCallback` when available, garment and colour switching, manual alignment, snapshot, full screen, pauses and releases the camera when the tab is hidden |
| Placement | Mesh warp of the torso onto the detected shoulders and hips, separate affine sleeves along the upper arm and forearm, approximate occlusion (arms, hands and face stay in front), optional lighting transfer, manual scale, width, length, rotation and X/Y with reset, clearly labelled manual placement when detection fails |
| Output | Before/after slider, labelled JPEG download, Web Share where the browser supports it, "Delete my images" |
| Try-on garments | 14 upper-body products, every colour (40 colour variants). Jeans, trousers and dresses are marked as unsupported and have no try-on button. |

## Model

- **MediaPipe Pose Landmarker** (`@mediapipe/tasks-vision` 1.4.0), Apache-2.0. It returns 33 landmarks; the app uses the shoulders, hips, elbows, wrists, hands and nose.
- The lite model (5.8 MB) is used by default. The full model (9.4 MB) is an opt-in retry when detection fails.
- The model weights and the WASM runtime are served from this site (`public/models`, `public/mediapipe`), never from a CDN. They load lazily, only when the fitting room or mirror needs them, with byte-level progress.
- The GPU delegate is used when available, with automatic fallback to CPU.

## Privacy

- Photos and video frames stay in canvas memory. They are never sent, logged or persisted: no localStorage, IndexedDB or service worker caching.
- A `Content-Security-Policy` meta tag restricts every connection to the site's own origin.
- The automated tests record every network request. Across the full upload, camera and live flows there were **zero** off-origin requests.
- localStorage holds only the cart and wishlist (product IDs). Checkout data stays in memory only.
- The camera starts only after a button press and the permission prompt. Tracks are stopped on "Stop camera", capture, camera switching, hiding the tab and leaving the page; the tests verify each of these.

## Running locally

```bash
npm ci
npm run dev        # http://localhost:5173 (camera needs https or localhost)
npm test           # unit tests (vitest)
npm run build      # generate garment assets, type-check, build into dist/
npm run preview    # serve dist/
```

Requires Node 22.6 or later. The asset generator uses Node's built-in TypeScript type stripping.

Browser test suites (use the installed Microsoft Edge through `playwright-core`; start `npm run preview` first):

```bash
node scripts/dev/e2e.mjs http://localhost:4173/ <outDir>
node scripts/dev/make-y4m.mjs public/samples/sample-b.webp <outDir>/fake.y4m
node scripts/dev/camera.mjs http://localhost:4173/ <outDir> <outDir>/fake.y4m
node scripts/dev/responsive.mjs http://localhost:4173/ <outDir>
```

## Deployment (free)

GitHub Pages through `.github/workflows/deploy.yml`. A push to `main` runs the tests, builds and publishes. Requirements: a free GitHub account and a **public** repository (Pages on private repositories needs a paid plan). It costs $0. The build uses a relative base path and hash routing, so it works under `/<repo>/` with no rewrite rules.

The `dist/` folder also works on any other static host (Cloudflare Pages, Netlify), as long as it is served over **HTTPS**, which the camera requires.

GitHub Pages can't set custom HTTP headers, so a `Permissions-Policy` header isn't possible. The page only requests the camera, and only after a button press. A host that supports headers could add `Permissions-Policy: camera=(self), microphone=()`.

## Test results

The tests were run on 2026-12-18 against the production build in headless Microsoft Edge (Chromium) on Windows. The phone tests are **simulated** with Chromium's mobile emulation at 390×844 and a fake camera that plays a synthetic clip.

- Unit tests: 12/12 passed (pose geometry, mirrored images, low confidence, hip estimation, anchor mapping, adjustment bounds, catalog, cart totals).
- Storefront and fitting room end to end: 18/18 passed. Navigation, filters, search, required size, add to bag, real inference on a sample photo, labelled result, switching garment and colour without re-uploading, sliders, download, before/after, deleting images, quantity, checkout, confirmation, 404, no external requests, no page errors.
- Camera and live mirror: 15/15 passed. No microphone request, capture, release on review, retake, pose detected on the captured frame, live overlay drawn and following movement, snapshot, track cleanup on stop and on leaving the page, a permission-denied message (simulated rejection), no external requests.
- Layout: no horizontal overflow at 360, 390, 430, 768 and 1280 px on 11 routes.
- Measured with headless software rendering: model initialisation about 0.65 s, still-photo inference 50–200 ms, live inference 30–60 ms per frame after warm-up. The first GPU inference in headless mode takes several seconds while shaders compile. Real phones will differ.

**Not tested by me:** physical iPhone (Safari) and Android (Chrome) devices, real cameras, real photos of people, HEIC decoding on iOS, or performance on low-end phones. Use the checklist below.

## Mobile testing checklist (on your phone)

1. Open the live URL in Safari (iPhone) or Chrome (Android).
2. Home, then **Try It On**. Accept the consent checkboxes.
3. **Sample A** should show the model download progress, then a composite labelled "AI-assisted clothing preview".
4. Switch garments and colours. The preview should update without re-uploading.
5. **Upload a photo** of yourself (front-facing, shoulders and hips visible). Check placement, then try the sliders, **Before / after** and **Download** (or **Share**).
6. **Take a photo**: allow the camera, capture, retake, use the photo.
7. **Live mirror**: start the camera, step back, move side to side. The garment should follow you. Try **Snapshot**, **Switch camera** and **Stop camera**; the camera indicator should turn off.
8. Background the browser for a few seconds and come back. The mirror should show "Paused".
9. Add an item to the bag, check out with sample data, and confirm.
10. Check **Diagnostics** for inference times on your device.

## Known limitations

- These are **not photorealistic** results. The garments are flat illustrations: there are no folds from your pose, no cloth physics and no relighting beyond a subtle shading transfer.
- Your own clothes can show around the garment's edges, for example a longer top under a crop top.
- Placement is approximate. Shoulder landmarks mark joints, not the shoulder contour, and loose clothing or unusual poses (side-on, arms crossed, seated) reduce accuracy. Occlusion covers detected arms, hands and face only.
- Upper-body garments only. Trousers, jeans and dresses aren't supported.
- The live mirror depends on the device: expect lag on older phones. A warning suggests photo mode when inference is slow.
- The first visit to the fitting room downloads about 20 MB (WASM runtime plus lite model). The browser caches it afterwards.

## Photorealistic try-on: research notes

Diffusion-based try-on models such as CatVTON (CC BY-NC-SA 4.0, non-commercial) and IDM-VTON (CC BY-NC-SA 4.0) need a CUDA GPU with roughly 8–16 GB of VRAM and several GB of weights. They can't run in a phone browser. The only free ways to host them are public demo Spaces with shared quotas, which would mean sending users' photos to a third party; MIRRA refuses to do that. So generative try-on is **omitted** from the product. `src/tryon/generative.ts` holds a disabled adapter interface for a future provider. For local experiments on your own NVIDIA GPU, follow the CatVTON repository's instructions (Python, PyTorch, about 10 GB of VRAM) and check its licence before any commercial use.

## Replacing the fictional garments with real products

1. Photograph or obtain a **front-facing, flat, transparent-background PNG** of each garment's torso, plus one sleeve (and a forearm piece for long sleeves). The code mirrors the sleeve for the other arm.
2. Place the pieces at `public/garments/tryon/<product-id>--<color>--body.png` (and `sleeve`, `forearm`), and point `garmentPart()` in `src/data/catalog.ts` at the PNG files.
3. Draw the body piece on a 400×440 canvas (or a 2× multiple) so the wearer's shoulder joints sit at (120, 106) and (280, 106), and the hip joints at (140, 300) and (260, 300). These are `ANCHORS` in `src/garments/geometry.ts`. Sleeve pieces use the frames in `SLEEVE`.
4. Set `tryOn: true`, then tune the per-product sleeve length and width in `geoFor()` in `src/garments/svg.ts` (`sleeveFrac`, `sleeveEase`, `drop`).
5. Replace the product images (`productImage()`) with real photos.

## Costs and accounts

- Hosting: GitHub Pages, free for public repositories. No credit card.
- Runtime: none. All AI runs in the visitor's browser.
- Asset generation: the sample people and hero image came from a free Hugging Face Space. Nothing in the delivered app depends on it.
- **No costs were incurred and no paid resources were created.**
