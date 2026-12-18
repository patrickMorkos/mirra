import { useEffect, useRef, useState } from 'react';
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Product } from '../data/catalog.ts';
import { Alert, Icon } from '../components.tsx';
import { href } from '../router.ts';
import { getLandmarker, releaseLandmarker, type Progress } from '../tryon/pose.ts';
import { applyAdjust, computeBody, DEFAULT_ADJUST, type Adjust, type BodyFrame } from '../tryon/body.ts';
import { labelledExport, renderGarmentLayer, type GarmentImages } from '../tryon/render.ts';
import { LandmarkSmoother } from '../tryon/smoothing.ts';
import { diag } from '../tryon/diagnostics.ts';
import { DiagPanel } from '../pages/Diagnostics.tsx';
import { attach, cameraSupport, hasMultipleCameras, openCamera, stopStream, type Facing } from './camera.ts';
import { Consent, GarmentPicker, garmentFor, hasConsent, resolveSelection } from './shared.tsx';

const LOST_MS = 450;

export default function LiveMirror({ query }: { query: URLSearchParams }) {
  const sel = resolveSelection(query);
  const [product, setProduct] = useState<Product>(sel.product);
  const [color, setColor] = useState(sel.color);
  const [consent, setConsent] = useState(hasConsent());
  const [state, setState] = useState<'idle' | 'starting' | 'running' | 'paused' | 'error'>('idle');
  const [facing, setFacing] = useState<Facing>('user');
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(cameraSupport());
  const [hint, setHint] = useState('Step back so your shoulders and hips are in view');
  const [multi, setMulti] = useState(false);
  const [slow, setSlow] = useState(false);
  const [adj, setAdj] = useState<Adjust>(DEFAULT_ADJUST);
  const [shot, setShot] = useState<string | null>(null);

  const video = useRef<HTMLVideoElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const lm = useRef<PoseLandmarker | null>(null);
  const garment = useRef<GarmentImages | null>(null);
  const adjRef = useRef(adj);
  const loop = useRef<{ stop: () => void } | null>(null);
  adjRef.current = adj;

  // garment switching without restarting the camera
  useEffect(() => { let ok = true; garmentFor(product, color).then((g) => { if (ok) garment.current = g; }).catch((e) => setError(String(e.message))); return () => { ok = false; }; }, [product, color]);

  const gen = useRef(0);
  function stopAll() {
    gen.current++;
    loop.current?.stop(); loop.current = null;
    stopStream(stream.current); stream.current = null;
    if (video.current) video.current.srcObject = null;
  }

  async function start(f: Facing = facing) {
    stopAll();
    const my = gen.current;
    setError(null); setState('starting'); setShot(null);
    try {
      const s = await openCamera(f, { width: 640, height: 480 });
      if (my !== gen.current) { stopStream(s); return; }
      stream.current = s;
      await attach(video.current!, s);
      setMulti(await hasMultipleCameras());
      const totals = new Map<string, Progress>();
      lm.current = await getLandmarker('VIDEO', 'lite', (p) => {
        totals.set(p.label, p);
        const all = [...totals.values()];
        setProgress({ label: 'model', loaded: all.reduce((a, x) => a + x.loaded, 0), total: all.reduce((a, x) => a + x.total, 0) });
      });
      setProgress(null);
      if (my !== gen.current || !stream.current) return; // stopped while loading
      run();
      setState('running');
    } catch (e) {
      if (my !== gen.current) return;
      stopAll();
      setError((e as Error).message);
      setState('error');
    }
  }

  function run() {
    const v = video.current!, c = overlay.current!, ctx = c.getContext('2d')!;
    const smoother = new LandmarkSmoother(1.0, 0.015);
    let frame: BodyFrame | null = null;
    let lastSeen = -1e9, lastInfer = 0, lastTs = 0, interval = 50, busy = false, alive = true, opacity = 0;
    let frames = 0, fpsT = performance.now(), avg = 0, n = 0, hintNow = 'init';
    let rvfc = 0, raf = 0;
    const useRVFC = 'requestVideoFrameCallback' in v;
    const setHintOnce = (h: string) => { if (h !== hintNow) { hintNow = h; setHint(h); } };

    const tick = () => {
      if (!alive) return;
      schedule();
      if (document.hidden || !v.videoWidth) return;
      if (c.width !== v.videoWidth || c.height !== v.videoHeight) { c.width = v.videoWidth; c.height = v.videoHeight; }
      const now = performance.now();
      // throttled inference, never overlapping
      if (!busy && lm.current && now - lastInfer >= interval) {
        busy = true; lastInfer = now;
        const ts = Math.max(lastTs + 1, Math.round(now)); lastTs = ts;
        try {
          const t0 = performance.now();
          const res = lm.current.detectForVideo(v, ts);
          const ms = performance.now() - t0;
          diag.recordInference(ms, !!res.landmarks?.length);
          n++;
          // the first inferences include GPU shader warm-up: keep them out of the rate estimate
          if (n > 3) avg = n === 4 ? ms : avg * 0.9 + ms * 0.1;
          // adaptive rate: keep inference under ~45% of wall time, bounded 30–250 ms
          interval = n > 3 ? Math.min(250, Math.max(30, avg / 0.45)) : 120;
          if (n === 33 && avg > 140) setSlow(true);
          const raw = res.landmarks?.[0];
          if (raw) {
            const sm = smoother.apply(raw, now, Math.max(c.width, c.height));
            const b = computeBody(sm, c.width, c.height);
            if (b.ok) { frame = b.frame; lastSeen = now; setHintOnce(''); }
            else setHintOnce(b.reason === 'low-confidence' ? 'Face the camera so both shoulders are visible' : b.detail);
          } else { smoother.reset(); setHintOnce('No one in view — step into the frame'); }
        } catch (e) {
          diag.failure(String((e as Error).message));
        } finally { busy = false; }
      }
      // render every frame with the latest smoothed pose; fade when tracking is lost
      const tracking = frame && now - lastSeen < LOST_MS;
      opacity += ((tracking ? 1 : 0) - opacity) * 0.25;
      ctx.clearRect(0, 0, c.width, c.height);
      if (frame && garment.current && opacity > 0.02) {
        renderGarmentLayer(ctx, garment.current, applyAdjust(frame, adjRef.current), { cols: 6, rows: 8 });
        c.style.opacity = opacity.toFixed(2);
      }
      if (!tracking && now - lastSeen > 1500 && !hintNow) setHintOnce('Tracking lost — step back into the frame');
      frames++;
      if (now - fpsT > 1000) { diag.set({ liveFps: Math.round((frames * 1000) / (now - fpsT)), liveInterval: Math.round(interval), status: tracking ? 'tracking' : 'searching' }); frames = 0; fpsT = now; }
    };
    const schedule = () => {
      if (useRVFC) rvfc = (v as any).requestVideoFrameCallback(tick);
      else raf = requestAnimationFrame(tick);
    };
    schedule();
    loop.current = { stop: () => { alive = false; if (useRVFC) (v as any).cancelVideoFrameCallback?.(rvfc); cancelAnimationFrame(raf); ctx.clearRect(0, 0, c.width, c.height); } };
  }

  // pause (and release the camera) when the tab is hidden; release everything on exit
  useEffect(() => {
    const vis = () => { if (document.hidden && stream.current) { stopAll(); setState('paused'); } };
    document.addEventListener('visibilitychange', vis);
    addEventListener('pagehide', stopAll);
    return () => {
      document.removeEventListener('visibilitychange', vis);
      removeEventListener('pagehide', stopAll);
      stopAll();
      releaseLandmarker('VIDEO');
      diag.set({ liveFps: undefined, liveInterval: undefined });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot); }, [shot]);

  function snapshot() {
    const v = video.current!, o = overlay.current!;
    if (!v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    const ctx = c.getContext('2d')!;
    if (facing === 'user') { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(v, 0, 0);
    ctx.globalAlpha = Number(o.style.opacity || 1);
    ctx.drawImage(o, 0, 0);
    const out = labelledExport(c);
    c.width = 0;
    out.toBlob((b) => { out.width = 0; if (b) setShot(URL.createObjectURL(b)); }, 'image/jpeg', 0.9);
  }

  const pick = (p: Product, c: string) => { setProduct(p); setColor(c); history.replaceState(null, '', href('/mirror', { p: p.id, c })); };
  const fs = typeof document.documentElement.requestFullscreen === 'function' && document.fullscreenEnabled;

  return (
    <div className="wrap fr">
      <div className="fr-head">
        <div><span className="chip">Experimental</span><h1 style={{ marginTop: 8 }}>Live AR Mirror</h1></div>
        <p className="muted small" style={{ maxWidth: 460, margin: 0 }}>Real-time pose tracking on your device moves an illustrated garment with you. Expect some lag and drift: there’s no cloth physics, no sizing and nothing photorealistic about it.</p>
      </div>
      <div className="fr-layout">
        <div style={{ display: 'grid', gap: 14 }}>
          {!consent ? <Consent onAccept={() => setConsent(true)} /> : (
            <>
              <div ref={stage} className="live-stage" style={{ display: state === 'idle' || state === 'error' ? 'none' : undefined }}>
                <div className={facing === 'user' ? 'mirror-x' : ''} style={{ position: 'relative' }}>
                  <video ref={video} muted playsInline autoPlay aria-label="Live camera" />
                  <canvas ref={overlay} className="overlay" aria-hidden="true" />
                </div>
                {state === 'running' && hint && <div className="hint" role="status">{hint}</div>}
                {state === 'starting' && <div className="busy" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#fff', background: 'rgba(17,17,17,.6)', textAlign: 'center', padding: 20 }}>
                  <div><strong>{progress ? 'Loading the on-device pose model…' : 'Starting camera…'}</strong>
                    {progress && progress.total > 0 && <><div className="progress"><i style={{ width: `${(progress.loaded / progress.total) * 100}%` }} /></div><div className="small" style={{ marginTop: 6 }}>{(progress.loaded / 1048576).toFixed(1)} of {(progress.total / 1048576).toFixed(1)} MB</div></>}
                  </div></div>}
                {state === 'running' && <div className="label-strip" style={{ position: 'absolute' }}>Experimental Live AR Mirror · approximate visualization</div>}
              </div>
              {(state === 'idle' || state === 'error' || state === 'paused') && (
                <div className="panel" style={{ display: 'grid', gap: 12 }}>
                  <h3 style={{ margin: 0 }}>{state === 'paused' ? 'Paused' : 'Open the mirror'}</h3>
                  <p className="muted small" style={{ margin: 0 }}>{state === 'paused' ? 'The camera was released while this tab was in the background.' : 'Prop your phone up, step back about two metres, and face the camera. The first start downloads a ~20 MB model once.'}</p>
                  <div className="actions"><button className="btn ai" onClick={() => start()} disabled={!!cameraSupport()}><Icon.camera />{state === 'paused' ? 'Resume' : 'Start camera'}</button></div>
                </div>
              )}
              {error && <Alert kind="err" title="The live mirror couldn’t start">{error} <a href={href('/fitting-room', { p: product.id, c: color })}>Use photo upload instead</a>.</Alert>}
              {slow && <Alert kind="warn" title="This device is struggling with live tracking.">For a smoother result, <a href={href('/fitting-room', { p: product.id, c: color })}>take a photo instead</a> and preview it in the fitting room.</Alert>}
              {state === 'running' && (
                <div className="actions">
                  <button className="btn" onClick={snapshot}><Icon.camera />Snapshot</button>
                  {multi && <button className="btn ghost" onClick={() => { const f = facing === 'user' ? 'environment' : 'user'; setFacing(f); start(f); }}><Icon.switch />Switch camera</button>}
                  {fs && <button className="btn ghost" onClick={() => stage.current?.requestFullscreen().catch(() => {})}>Full screen</button>}
                  <button className="btn ghost" onClick={() => { stopAll(); setState('idle'); }}><Icon.stop />Stop camera</button>
                </div>
              )}
              {shot && (
                <div className="panel" style={{ display: 'grid', gap: 10 }}>
                  <strong>Snapshot</strong>
                  <img src={shot} alt="Snapshot of the live preview" style={{ borderRadius: 12 }} />
                  <div className="actions">
                    <a className="btn" href={shot} download={`mirra-live-${product.id}.jpg`}><Icon.download />Download</a>
                    <button className="btn ghost" onClick={() => setShot(null)}><Icon.trash />Delete snapshot</button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
        <aside className="fr-side" style={{ display: 'grid', gap: 14 }}>
          <div className="panel"><GarmentPicker product={product} color={color} onChange={pick} /></div>
          <div className="panel sliders">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><strong>Manual alignment</strong><button className="link small" onClick={() => setAdj(DEFAULT_ADJUST)}>Reset</button></div>
            {([['scale', 'Scale', 0.7, 1.4], ['width', 'Width', 0.7, 1.4], ['height', 'Length', 0.7, 1.4], ['dy', 'Move Y', -0.5, 0.5]] as const).map(([k, l, a, b]) => (
              <label key={k} className="slider"><span>{l}</span><input type="range" min={a} max={b} step={0.01} value={adj[k]} onChange={(e) => setAdj({ ...adj, [k]: +e.target.value })} /><output>{k === 'dy' ? Math.round(adj[k] * 100) : `${Math.round(adj[k] * 100)}%`}</output></label>
            ))}
          </div>
          <DiagPanel />
        </aside>
      </div>
    </div>
  );
}
