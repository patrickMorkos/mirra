// MediaPipe Pose Landmarker (Apache-2.0), loaded lazily and only from this
// site's own origin: /mediapipe/*.wasm and /models/*.task. No network calls
// leave the origin, and no image data is ever sent anywhere.

import type { PoseLandmarker, PoseLandmarkerResult } from '@mediapipe/tasks-vision';
import { diag } from './diagnostics.ts';

export type Variant = 'lite' | 'full';
export type Mode = 'IMAGE' | 'VIDEO';
export interface Progress { label: string; loaded: number; total: number }

const asset = (p: string) => new URL(p, document.baseURI).href;

async function fetchBytes(url: string, label: string, onProgress?: (p: Progress) => void): Promise<Uint8Array> {
  const res = await fetch(url, { cache: 'force-cache' });
  if (!res.ok) throw new Error(`${label} could not be downloaded (HTTP ${res.status}).`);
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body) {
    const b = new Uint8Array(await res.arrayBuffer());
    onProgress?.({ label, loaded: b.length, total: b.length });
    return b;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress?.({ label, loaded, total });
  }
  const out = new Uint8Array(loaded);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

let wasmUrl: Promise<string> | null = null;
const models = new Map<Variant, Promise<Uint8Array>>();
const instances = new Map<string, Promise<PoseLandmarker>>();

function getWasm(onProgress?: (p: Progress) => void) {
  if (!wasmUrl) {
    wasmUrl = fetchBytes(asset('mediapipe/vision_wasm_internal.wasm'), 'Vision runtime (WASM)', onProgress)
      .then((b) => URL.createObjectURL(new Blob([b as BlobPart], { type: 'application/wasm' })));
    wasmUrl.catch(() => { wasmUrl = null; });
  }
  return wasmUrl;
}

function getModel(v: Variant, onProgress?: (p: Progress) => void) {
  let m = models.get(v);
  if (!m) {
    m = fetchBytes(asset(`models/pose_landmarker_${v}.task`), v === 'lite' ? 'Pose model (lite)' : 'Pose model (full)', onProgress);
    models.set(v, m);
    m.catch(() => models.delete(v));
  }
  return m;
}

export function hasWebAssembly() {
  return typeof WebAssembly === 'object' && typeof WebAssembly.instantiate === 'function';
}

export async function getLandmarker(mode: Mode, variant: Variant, onProgress?: (p: Progress) => void): Promise<PoseLandmarker> {
  const key = `${mode}:${variant}`;
  const hit = instances.get(key);
  if (hit) return hit;
  const p = (async () => {
    if (!hasWebAssembly()) throw new Error('This browser does not support WebAssembly, which the on-device pose model needs.');
    diag.set({ model: 'loading', variant });
    const t0 = performance.now();
    const [vision, wasmBinaryPath, model] = await Promise.all([
      import('@mediapipe/tasks-vision'),
      getWasm(onProgress),
      getModel(variant, onProgress),
    ]);
    const fileset = { wasmLoaderPath: asset('mediapipe/vision_wasm_internal.js'), wasmBinaryPath };
    const opts = (delegate: 'GPU' | 'CPU') => ({
      baseOptions: { modelAssetBuffer: model, delegate },
      runningMode: mode,
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
      outputSegmentationMasks: false,
    });
    let lm: PoseLandmarker;
    let delegate: 'GPU' | 'CPU' = 'GPU';
    try {
      lm = await vision.PoseLandmarker.createFromOptions(fileset, opts('GPU'));
    } catch (e) {
      console.warn('GPU delegate unavailable, falling back to CPU', e);
      delegate = 'CPU';
      lm = await vision.PoseLandmarker.createFromOptions(fileset, opts('CPU'));
    }
    diag.set({ model: 'ready', variant, delegate, loadMs: Math.round(performance.now() - t0) });
    return lm;
  })();
  instances.set(key, p);
  p.catch((e) => { instances.delete(key); diag.set({ model: 'error', lastError: String(e?.message ?? e) }); });
  return p;
}

export function detectImage(lm: PoseLandmarker, img: HTMLCanvasElement): { result: PoseLandmarkerResult; ms: number } {
  const t0 = performance.now();
  const result = lm.detect(img);
  const ms = performance.now() - t0;
  diag.recordInference(ms, (result.landmarks?.length ?? 0) > 0);
  return { result, ms };
}

/** Frees model instances (e.g. when leaving the live mirror). */
export async function releaseLandmarker(mode?: Mode) {
  for (const [k, p] of [...instances]) {
    if (mode && !k.startsWith(mode)) continue;
    instances.delete(k);
    try { (await p).close(); } catch { /* already closed */ }
  }
  if (!instances.size) diag.set({ model: 'released' });
}
