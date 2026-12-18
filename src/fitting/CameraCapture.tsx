import { useEffect, useRef, useState } from 'react';
import { attach, cameraSupport, hasMultipleCameras, openCamera, stopStream, type Facing } from './camera.ts';
import { toPhoto, wipe, type Photo } from './photo.ts';
import { Alert, Icon } from '../components.tsx';

/**
 * Mode B: capture a still from the camera. The front camera preview is
 * mirrored (like a mirror) and the captured image is mirrored the same way,
 * so what you see is exactly what gets analysed.
 */
export function CameraCapture({ onPhoto, onCancel, onFile }: { onPhoto: (p: Photo) => void; onCancel: () => void; onFile: (f: File) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<Facing>('user');
  const [state, setState] = useState<'starting' | 'live' | 'review' | 'error'>('starting');
  const [err, setErr] = useState(cameraSupport());
  const [multi, setMulti] = useState(false);
  const [shot, setShot] = useState<Photo | null>(null);
  const preview = useRef<HTMLDivElement>(null);

  // Generation token: a stream that resolves after stop()/unmount is stopped immediately.
  const gen = useRef(0);
  const stop = () => { gen.current++; stopStream(stream.current); stream.current = null; if (video.current) video.current.srcObject = null; };

  async function start(f: Facing) {
    stop();
    const my = gen.current;
    setState('starting');
    try {
      const s = await openCamera(f);
      if (my !== gen.current) { stopStream(s); return; }
      stream.current = s;
      if (video.current) await attach(video.current, s);
      setState('live');
      setErr(null);
      setMulti(await hasMultipleCameras());
    } catch (e) {
      setErr((e as Error).message);
      setState('error');
    }
  }

  useEffect(() => {
    if (!cameraSupport()) start(facing); else setState('error');
    const hide = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', hide);
    addEventListener('pagehide', stop);
    return () => { stop(); document.removeEventListener('visibilitychange', hide); removeEventListener('pagehide', stop); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (state === 'review' && shot && preview.current) {
      preview.current.replaceChildren(shot.canvas);
      shot.canvas.style.width = '100%';
    }
  }, [state, shot]);

  const capture = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    try {
      const p = toPhoto(v, 'camera', 'Camera capture', facing === 'user');
      setShot(p);
      setState('review');
      stop(); // release the camera while reviewing
    } catch (e) { setErr((e as Error).message); }
  };

  return (
    <div className="panel" style={{ display: 'grid', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <h3 style={{ margin: 0 }}>{state === 'review' ? 'Use this photo?' : 'Take a photo'}</h3>
        <button className="btn ghost sm" onClick={() => { stop(); wipe(shot?.canvas); onCancel(); }}><Icon.stop />Stop camera</button>
      </div>
      {state !== 'review' && (
        <div className="stage" style={{ aspectRatio: '3/4', maxHeight: '70vh' }}>
          <video ref={video} className={facing === 'user' ? 'mirror-x' : ''} muted playsInline autoPlay aria-label="Camera preview" style={{ width: '100%', height: '100%', objectFit: 'cover', maxHeight: 'none' }} />
          <svg className="cam-guide" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            <g fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeDasharray="6 6">
              <ellipse cx="150" cy="92" rx="34" ry="42" />
              <path d="M70 330 V205 Q70 150 115 145 H185 Q230 150 230 205 V330" />
            </g>
          </svg>
          {state === 'starting' && <div className="busy">Starting camera…<br /><span className="small">Allow camera access when your browser asks.</span></div>}
          {state === 'live' && <div className="label-strip">Stand back so your head, shoulders and hips fit the outline.</div>}
        </div>
      )}
      {state === 'review' && <div ref={preview} className="stage" />}
      {err && <Alert kind="err" title="Camera unavailable">{err}</Alert>}
      <div className="actions">
        {state === 'live' && <button className="btn ai" onClick={capture}><Icon.camera />Capture</button>}
        {state === 'live' && multi && <button className="btn ghost" onClick={() => { const f = facing === 'user' ? 'environment' : 'user'; setFacing(f); start(f); }}><Icon.switch />Switch camera</button>}
        {state === 'review' && shot && <button className="btn ai" onClick={() => onPhoto(shot)}>Use photo</button>}
        {state === 'review' && <button className="btn ghost" onClick={() => { wipe(shot?.canvas); setShot(null); start(facing); }}>Retake</button>}
        {state === 'error' && <button className="btn ghost" onClick={() => start(facing)}>Try again</button>}
        <label className="btn ghost" style={{ cursor: 'pointer' }}>
          Use the phone’s camera app
          <input type="file" accept="image/*" capture="user" className="sr" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { stop(); onFile(f); } }} />
        </label>
      </div>
    </div>
  );
}
