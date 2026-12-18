import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import type { Product } from '../data/catalog.ts';
import { Alert, Icon } from '../components.tsx';
import { href } from '../router.ts';
import { t } from '../i18n.ts';
import { getLandmarker, detectImage, type Progress, type Variant } from '../tryon/pose.ts';
import { applyAdjust, computeBody, manualFrame, DEFAULT_ADJUST, type Adjust, type BodyFrame } from '../tryon/body.ts';
import { compositePhoto, labelledExport } from '../tryon/render.ts';
import { diag } from '../tryon/diagnostics.ts';
import { DiagPanel } from '../pages/Diagnostics.tsx';
import { photoFromFile, samplePhoto, wipe, type Photo } from './photo.ts';
import { CameraCapture } from './CameraCapture.tsx';
import { Consent, GarmentPicker, garmentFor, hasConsent, resolveSelection } from './shared.tsx';

type Detect =
  | { s: 'idle' }
  | { s: 'model'; progress: Progress | null }
  | { s: 'detecting' }
  | { s: 'ok'; frame: BodyFrame; ms: number }
  | { s: 'failed'; reason: string; detail: string }
  | { s: 'manual'; frame: BodyFrame; why: string };

const SLIDERS: { k: keyof Adjust; label: string; min: number; max: number; step: number; fmt: (v: number) => string }[] = [
  { k: 'scale', label: 'Scale', min: 0.7, max: 1.4, step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
  { k: 'width', label: 'Width', min: 0.7, max: 1.4, step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
  { k: 'height', label: 'Length', min: 0.7, max: 1.4, step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
  { k: 'rotate', label: 'Rotate', min: -25, max: 25, step: 0.5, fmt: (v) => `${v.toFixed(1)}°` },
  { k: 'dx', label: 'Move X', min: -0.5, max: 0.5, step: 0.005, fmt: (v) => `${Math.round(v * 100)}` },
  { k: 'dy', label: 'Move Y', min: -0.5, max: 0.5, step: 0.005, fmt: (v) => `${Math.round(v * 100)}` },
];

const fmtMB = (b: number) => (b / 1048576).toFixed(1);

export default function FittingRoom({ query }: { query: URLSearchParams }) {
  const sel = resolveSelection(query);
  const [product, setProduct] = useState<Product>(sel.product);
  const [color, setColor] = useState(sel.color);
  const [consent, setConsent] = useState(hasConsent());
  const [mode, setMode] = useState<'choose' | 'camera'>('choose');
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [det, setDet] = useState<Detect>({ s: 'idle' });
  const [variant, setVariant] = useState<Variant>('lite');
  const [adj, setAdj] = useState<Adjust>(DEFAULT_ADJUST);
  const [lighting, setLighting] = useState(0.3);
  const [occlusion, setOcclusion] = useState(true);
  const [compare, setCompare] = useState(false);
  const [split, setSplit] = useState(50);
  const [rendering, setRendering] = useState(false);
  const [drag, setDrag] = useState(false);
  const display = useRef<HTMLCanvasElement>(null);
  const result = useRef<HTMLCanvasElement | null>(null);
  const job = useRef(0);

  // keep selection in sync when arriving from a product page
  useEffect(() => { const s = resolveSelection(query); setProduct(s.product); setColor(s.color); }, [query.get('p'), query.get('c')]);

  const clearImages = useCallback(() => {
    wipe(result.current); result.current = null;
    setPhoto((p) => { wipe(p?.canvas); return null; });
    setDet({ s: 'idle' }); setAdj(DEFAULT_ADJUST); setCompare(false); setError(null);
    const d = display.current; if (d) { d.width = 0; d.height = 0; }
  }, []);
  // discard photos when leaving the page
  useEffect(() => () => { wipe(result.current); }, []);
  useEffect(() => () => { setPhoto((p) => { wipe(p?.canvas); return null; }); }, []);

  // load a synthetic sample if requested via the URL
  useEffect(() => {
    const s = query.get('sample');
    if (s === 'a' || s === 'b') samplePhoto(s).then(usePhoto).catch((e) => setError(String(e.message ?? e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.get('sample')]);

  async function detect(p: Photo, v: Variant) {
    const id = ++job.current;
    setDet({ s: 'model', progress: null });
    try {
      const totals = new Map<string, Progress>();
      const lm = await getLandmarker('IMAGE', v, (pr) => {
        totals.set(pr.label, pr);
        const all = [...totals.values()];
        if (id === job.current) setDet({ s: 'model', progress: { label: all.map((x) => x.label).join(' + '), loaded: all.reduce((a, x) => a + x.loaded, 0), total: all.reduce((a, x) => a + x.total, 0) } });
      });
      if (id !== job.current) return;
      setDet({ s: 'detecting' });
      diag.set({ status: 'detecting pose' });
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); // let the status paint
      const { result: res, ms } = detectImage(lm, p.canvas);
      const body = computeBody(res.landmarks?.[0], p.width, p.height);
      if (id !== job.current) return;
      if (body.ok) {
        setDet({ s: 'ok', frame: body.frame, ms });
        diag.set({ status: `pose found in ${Math.round(ms)} ms${body.frame.hipsEstimated ? ' (hips estimated)' : ''}` });
      } else {
        setDet({ s: 'failed', reason: body.reason, detail: body.detail });
        diag.failure(body.detail);
        diag.set({ status: `no usable pose (${body.reason})` });
      }
    } catch (e) {
      const msg = (e as Error)?.message ?? String(e);
      setDet({ s: 'failed', reason: 'model', detail: `The on-device model couldn’t run: ${msg}` });
      diag.failure(msg);
    }
  }

  function usePhoto(p: Photo) {
    setPhoto((old) => { if (old && old !== p) wipe(old.canvas); return p; });
    setMode('choose'); setError(null); setAdj(DEFAULT_ADJUST); setCompare(false);
    detect(p, variant);
  }

  async function onFile(f: File) {
    setError(null);
    try { usePhoto(await photoFromFile(f)); } catch (e) { setError((e as Error).message); }
  }

  const frame = det.s === 'ok' || det.s === 'manual' ? det.frame : null;

  // render the composite whenever inputs change (coalesced per animation frame)
  useEffect(() => {
    if (!photo || !frame) return;
    let cancelled = false;
    const raf = requestAnimationFrame(async () => {
      setRendering(true);
      try {
        const g = await garmentFor(product, color);
        if (cancelled) return;
        const out = compositePhoto(photo.canvas, g, applyAdjust(frame, adj), { lighting, armOcclusion: occlusion && !frame.manual, handFaceOcclusion: occlusion && !frame.manual });
        wipe(result.current);
        result.current = out;
        diag.preview();
        draw();
      } catch (e) {
        setError(`Garment image failed to load: ${(e as Error).message}`);
      } finally { if (!cancelled) setRendering(false); }
    });
    return () => { cancelled = true; cancelAnimationFrame(raf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo, frame, product, color, adj, lighting, occlusion]);

  const draw = useCallback(() => {
    const d = display.current, r = result.current;
    if (!d || !r || !photo) return;
    if (d.width !== r.width || d.height !== r.height) { d.width = r.width; d.height = r.height; }
    const ctx = d.getContext('2d')!;
    ctx.drawImage(r, 0, 0);
    if (compare) {
      const x = Math.round((r.width * split) / 100);
      if (x > 0) ctx.drawImage(photo.canvas, 0, 0, x, r.height, 0, 0, x, r.height);
      ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, 0, 2, r.height);
      ctx.font = `600 ${Math.max(12, r.width / 40)}px system-ui`;
      ctx.fillStyle = 'rgba(17,17,17,.7)';
      const pad = r.width / 60;
      ctx.fillText('Before', pad, pad * 3); ctx.fillText('After', r.width - pad - ctx.measureText('After').width, pad * 3);
    }
  }, [compare, split, photo]);
  useEffect(draw, [draw]);

  async function exportImage(share: boolean) {
    if (!result.current) return;
    const c = labelledExport(result.current);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92));
    wipe(c);
    if (!blob) { setError('Couldn’t create the image file on this device.'); return; }
    const name = `mirra-preview-${product.id}.jpg`;
    if (share) {
      const file = new File([blob], name, { type: 'image/jpeg' });
      try { await navigator.share({ files: [file], title: 'MIRRA preview', text: t().tryLabel }); return; } catch (e) { if ((e as DOMException).name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  const canShare = typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([new Blob()], 'x.jpg', { type: 'image/jpeg' })] });
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) onFile(f); };
  const pick = (p: Product, c: string) => { setProduct(p); setColor(c); history.replaceState(null, '', href('/fitting-room', { p: p.id, c })); };

  return (
    <div className="wrap fr">
      <div className="fr-head">
        <div><span className="chip"><Icon.spark /> AI Fitting Room</span><h1 style={{ marginTop: 8 }}>Try it on.</h1></div>
        <p className="muted small" style={{ maxWidth: 460, margin: 0 }}>{t().fitDisclaimer}</p>
      </div>
      {sel.unsupported && <Alert kind="warn" title={`${sel.unsupported.name} can’t be tried on yet.`}>Try-on currently supports upper-body garments. We’ve opened {product.name} instead.</Alert>}

      <div className="fr-layout">
        <div style={{ display: 'grid', gap: 14 }}>
          {!photo && mode === 'choose' && (
            !consent ? <Consent onAccept={() => setConsent(true)} /> : (
              <div className={`panel drop ${drag ? 'over' : ''}`} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop} style={{ textAlign: 'left', display: 'grid', gap: 14 }}>
                <h3 style={{ margin: 0 }}>Add a photo of yourself</h3>
                <p className="muted small" style={{ margin: 0 }}>Well lit, facing the camera, with your head, shoulders and hips visible. JPEG, PNG or WebP up to 15 MB. You can also drag a photo here.</p>
                <div className="source-grid">
                  <label className="source"><Icon.upload /><strong>Upload a photo</strong><span className="small muted">From your gallery or files</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" className="sr" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />
                  </label>
                  <button className="source" onClick={() => setMode('camera')}><Icon.camera /><strong>Take a photo</strong><span className="small muted">Use your camera now</span></button>
                  <a className="source" href={href('/mirror', { p: product.id, c: color })} style={{ textDecoration: 'none' }}><Icon.mirror /><strong>Live mirror</strong><span className="small muted">Experimental real-time AR</span></a>
                </div>
              </div>
            )
          )}
          {!photo && mode === 'choose' && (
            <div className="panel" style={{ display: 'grid', gap: 10 }}>
              <strong>No photo handy? Use a sample.</strong>
              <span className="small muted">Synthetic adults generated for this demo. The same on-device pipeline runs on them.</span>
              <div className="actions">
                <button className="btn ghost sm" onClick={() => samplePhoto('a').then(usePhoto).catch((e) => setError(e.message))}><Icon.person />Sample A</button>
                <button className="btn ghost sm" onClick={() => samplePhoto('b').then(usePhoto).catch((e) => setError(e.message))}><Icon.person />Sample B</button>
              </div>
            </div>
          )}
          {!photo && mode === 'camera' && <CameraCapture onPhoto={(p) => usePhoto(p)} onCancel={() => setMode('choose')} onFile={onFile} />}

          {photo && (
            <>
              <div className="stage" aria-busy={det.s === 'model' || det.s === 'detecting' || rendering}>
                {frame ? <canvas ref={display} role="img" aria-label={`Preview of ${product.name} on your photo`} /> : <img className="preview" src={photo.canvas.toDataURL('image/jpeg', 0.85)} alt="Your photo (original)" />}
                {frame && <div className={`label-strip ${frame.manual ? 'manual' : ''}`}>{frame.manual ? 'Manual placement — not AI-detected · approximate visualization' : t().tryLabel}</div>}
                {det.s === 'model' && (
                  <div className="busy"><div>
                    <strong>Loading the on-device pose model…</strong>
                    {det.progress && det.progress.total > 0 && <>
                      <div className="progress"><i style={{ width: `${Math.min(100, (det.progress.loaded / det.progress.total) * 100)}%` }} /></div>
                      <div className="small" style={{ marginTop: 6 }}>{fmtMB(det.progress.loaded)} of {fmtMB(det.progress.total)} MB · one-time download, cached by your browser</div>
                    </>}
                    {det.progress && !det.progress.total && <div className="small">{fmtMB(det.progress.loaded)} MB downloaded</div>}
                  </div></div>
                )}
                {det.s === 'detecting' && <div className="busy"><strong>Finding shoulders, hips and arms…</strong></div>}
              </div>
              {compare && frame && (
                <label className="slider"><span>Before/after</span><input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(+e.target.value)} aria-label="Before and after split position" /><output>{split}%</output></label>
              )}
              {det.s === 'failed' && (
                <Alert kind="warn" title={det.reason === 'no-person' ? 'No person detected' : det.reason === 'model' ? 'Model error' : 'Pose not clear enough'}>
                  {det.detail} {det.reason !== 'model' && 'Try a front-facing photo in good light with shoulders and hips visible.'}
                  <div className="actions" style={{ marginTop: 10 }}>
                    {variant === 'lite' && det.reason !== 'model' && <button className="btn sm" onClick={() => { setVariant('full'); detect(photo, 'full'); }}>Retry with high-accuracy model (+9 MB)</button>}
                    {det.reason === 'model' && <button className="btn sm" onClick={() => detect(photo, variant)}>Retry</button>}
                    <button className="btn ghost sm" onClick={() => setDet({ s: 'manual', frame: manualFrame(photo.width, photo.height), why: det.detail })}>Place manually</button>
                    <button className="btn ghost sm" onClick={clearImages}>Use another photo</button>
                  </div>
                </Alert>
              )}
              {det.s === 'ok' && det.frame.hipsEstimated && <Alert kind="info">Hips weren’t clearly visible, so the garment length is estimated from your shoulders. Use the Length slider if needed.</Alert>}
              {det.s === 'manual' && <Alert kind="warn" title="Manual placement">The pose model didn’t find a usable pose, so the garment is placed in a default position. Use the sliders to line it up. This is not AI-detected.</Alert>}
              <div className="actions">
                <button className="btn" disabled={!frame} onClick={() => exportImage(false)}><Icon.download />Download</button>
                {canShare && <button className="btn ghost" disabled={!frame} onClick={() => exportImage(true)}><Icon.share />Share</button>}
                <button className="btn ghost" disabled={!frame} aria-pressed={compare} onClick={() => setCompare(!compare)}>{compare ? 'Hide comparison' : 'Before / after'}</button>
                <button className="btn ghost" onClick={clearImages}><Icon.trash />Delete my images</button>
              </div>
            </>
          )}
          {error && <Alert kind="err" title="Something went wrong">{error}</Alert>}
        </div>

        <aside className="fr-side" style={{ display: 'grid', gap: 14 }}>
          <div className="panel"><GarmentPicker product={product} color={color} onChange={pick} /></div>
          {frame && (
            <div className="panel sliders">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><strong>Adjust placement</strong><button className="link small" onClick={() => setAdj(DEFAULT_ADJUST)}>Reset</button></div>
              {SLIDERS.map((s) => (
                <label key={s.k} className="slider"><span>{s.label}</span>
                  <input type="range" min={s.min} max={s.max} step={s.step} value={adj[s.k]} onChange={(e) => setAdj({ ...adj, [s.k]: +e.target.value })} />
                  <output>{s.fmt(adj[s.k])}</output>
                </label>
              ))}
              <label className="slider"><span>Lighting</span><input type="range" min={0} max={1} step={0.05} value={lighting} onChange={(e) => setLighting(+e.target.value)} /><output>{Math.round(lighting * 100)}%</output></label>
              <label className="check small"><input type="checkbox" checked={occlusion} onChange={(e) => setOcclusion(e.target.checked)} />Keep detected arms, hands and face in front</label>
              {det.s === 'ok' && <p className="tiny muted" style={{ margin: 0 }}>Pose detected on-device in {Math.round(det.ms)} ms · shoulder confidence {Math.round(det.frame.score * 100)}%</p>}
            </div>
          )}
          {photo && <button className="btn ghost" onClick={clearImages}>Try another photo</button>}
          <DiagPanel />
        </aside>
      </div>
    </div>
  );
}
