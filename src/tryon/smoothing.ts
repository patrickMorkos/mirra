// One Euro filter (Casiez et al., 2012): low jitter when still, low lag when moving.

class LowPass {
  private y: number | null = null;
  filter(x: number, a: number) { this.y = this.y == null ? x : a * x + (1 - a) * this.y; return this.y; }
  last() { return this.y; }
  reset() { this.y = null; }
}

const alpha = (cutoff: number, dt: number) => { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); };

export class OneEuro {
  private x = new LowPass();
  private dx = new LowPass();
  private t: number | null = null;
  constructor(private minCutoff = 1.2, private beta = 0.02, private dCutoff = 1) {}
  filter(v: number, tMs: number) {
    const dt = this.t == null ? 1 / 30 : Math.max(1e-3, (tMs - this.t) / 1000);
    this.t = tMs;
    const prev = this.x.last();
    const d = prev == null ? 0 : (v - prev) / dt;
    const ed = this.dx.filter(d, alpha(this.dCutoff, dt));
    return this.x.filter(v, alpha(this.minCutoff + this.beta * Math.abs(ed), dt));
  }
  reset() { this.x.reset(); this.dx.reset(); this.t = null; }
}

/** Smooths a whole landmark list (x, y per point; visibility passes through). */
export class LandmarkSmoother {
  private f = new Map<number, [OneEuro, OneEuro]>();
  constructor(private minCutoff = 1.2, private beta = 0.02) {}
  apply<T extends { x: number; y: number }>(lms: T[], tMs: number, scale: number): T[] {
    return lms.map((l, i) => {
      let p = this.f.get(i);
      if (!p) { p = [new OneEuro(this.minCutoff, this.beta), new OneEuro(this.minCutoff, this.beta)]; this.f.set(i, p); }
      // filter in pixel units so beta behaves consistently across resolutions
      return { ...l, x: p[0].filter(l.x * scale, tMs) / scale, y: p[1].filter(l.y * scale, tMs) / scale };
    });
  }
  reset() { this.f.clear(); }
}
