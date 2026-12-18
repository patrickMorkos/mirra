import { Fragment, useEffect, useState } from 'react';
import { capabilities, diag, type DiagState } from '../tryon/diagnostics.ts';

export function useDiag() {
  const [s, setS] = useState<DiagState>(diag.get());
  useEffect(() => diag.subscribe(setS), []);
  return s;
}

export function DiagPanel({ open = false }: { open?: boolean }) {
  const s = useDiag();
  return (
    <details className="diag" open={open}>
      <summary style={{ cursor: 'pointer', minHeight: 28 }}>Diagnostics (local only)</summary>
      <dl style={{ marginTop: 8 }}>
        <dt>Model</dt><dd>{s.model}{s.variant ? ` · ${s.variant}` : ''}{s.delegate ? ` · ${s.delegate}` : ''}</dd>
        {s.loadMs != null && <><dt>Init time</dt><dd>{s.loadMs} ms</dd></>}
        <dt>Status</dt><dd>{s.status ?? '—'}</dd>
        <dt>Last inference</dt><dd>{s.lastInferenceMs != null ? `${s.lastInferenceMs} ms (avg ${s.avgInferenceMs} ms)` : '—'}</dd>
        <dt>Inferences</dt><dd>{s.inferences} ({s.detections} with a person)</dd>
        <dt>Previews made</dt><dd>{s.previews}</dd>
        <dt>Failures</dt><dd>{s.failures}</dd>
        {s.liveFps != null && <><dt>Live</dt><dd>{s.liveFps} fps render · inference every {s.liveInterval} ms</dd></>}
        {s.lastError && <><dt>Last error</dt><dd>{s.lastError}</dd></>}
      </dl>
    </details>
  );
}

export default function Diagnostics() {
  const caps = capabilities();
  return (
    <div className="wrap prose">
      <h1>Diagnostics</h1>
      <p className="muted">Local-only view of the on-device model and browser capabilities. Nothing here is sent or stored, and it never contains images.</p>
      <DiagPanel open />
      <h2>Browser capabilities</h2>
      <div className="diag"><dl>{Object.entries(caps).map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{String(v)}</dd></Fragment>)}</dl></div>
    </div>
  );
}
