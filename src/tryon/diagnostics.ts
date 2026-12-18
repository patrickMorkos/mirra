// Local-only diagnostics. Nothing here is sent anywhere or persisted, and no
// image data is ever recorded — only timings, counts and capability flags.

export interface DiagState {
  model: 'idle' | 'loading' | 'ready' | 'error' | 'released';
  variant?: string;
  delegate?: string;
  loadMs?: number;
  lastInferenceMs?: number;
  avgInferenceMs?: number;
  inferences: number;
  detections: number;
  previews: number;
  failures: number;
  liveFps?: number;
  liveInterval?: number;
  lastError?: string;
  status?: string;
}

type L = (s: DiagState) => void;
let state: DiagState = { model: 'idle', inferences: 0, detections: 0, previews: 0, failures: 0 };
const listeners = new Set<L>();

export const diag = {
  get: () => state,
  set(p: Partial<DiagState>) { state = { ...state, ...p }; listeners.forEach((l) => l(state)); },
  recordInference(ms: number, found: boolean) {
    const n = state.inferences + 1;
    const avg = state.avgInferenceMs == null ? ms : state.avgInferenceMs * 0.9 + ms * 0.1;
    this.set({ inferences: n, detections: state.detections + (found ? 1 : 0), lastInferenceMs: Math.round(ms * 10) / 10, avgInferenceMs: Math.round(avg * 10) / 10 });
  },
  preview() { this.set({ previews: state.previews + 1 }); },
  failure(msg: string) { this.set({ failures: state.failures + 1, lastError: msg }); },
  subscribe(l: L) { listeners.add(l); return () => { listeners.delete(l); }; },
};

export function capabilities() {
  const c = document.createElement('canvas');
  const gl2 = !!c.getContext('webgl2');
  return {
    secureContext: window.isSecureContext,
    camera: !!navigator.mediaDevices?.getUserMedia,
    webAssembly: typeof WebAssembly === 'object',
    webgl2: gl2,
    videoFrameCallback: 'requestVideoFrameCallback' in HTMLVideoElement.prototype,
    share: typeof navigator.share === 'function',
    deviceMemoryGB: (navigator as any).deviceMemory ?? 'unknown',
    cores: navigator.hardwareConcurrency ?? 'unknown',
    userAgent: navigator.userAgent,
  };
}
