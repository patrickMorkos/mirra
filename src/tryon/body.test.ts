import { describe, expect, it } from 'vitest';
import { applyAdjust, computeBody, DEFAULT_ADJUST, manualFrame, type Landmark } from './body.ts';
import { anchorMap } from './render.ts';
import { ANCHORS } from '../garments/geometry.ts';

/** A synthetic front-facing pose (normalised coords) — person's right shoulder (12) on image left. */
function pose(over: Partial<Record<number, Partial<Landmark>>> = {}): Landmark[] {
  const lm: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
  const set = (i: number, x: number, y: number) => { lm[i] = { x, y, visibility: 0.95 }; };
  set(0, 0.5, 0.15); set(7, 0.55, 0.15); set(8, 0.45, 0.15);
  set(12, 0.38, 0.3); set(11, 0.62, 0.3);
  set(14, 0.36, 0.48); set(13, 0.64, 0.48);
  set(16, 0.35, 0.63); set(15, 0.65, 0.63);
  set(18, 0.35, 0.66); set(20, 0.35, 0.67); set(17, 0.65, 0.66); set(19, 0.65, 0.67);
  set(24, 0.43, 0.62); set(23, 0.57, 0.62);
  for (const [k, v] of Object.entries(over)) lm[+k] = { ...lm[+k], ...v };
  return lm;
}

describe('computeBody', () => {
  it('maps landmarks to image pixels with image-left/right ordering', () => {
    const r = computeBody(pose(), 1000, 1000);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.frame.shL.x).toBeCloseTo(380);
    expect(r.frame.shR.x).toBeCloseTo(620);
    expect(r.frame.span).toBeCloseTo(240);
    expect(r.frame.hipsEstimated).toBe(false);
    expect(r.frame.armsDetected).toEqual([true, true]);
    expect(r.frame.angle).toBeCloseTo(0);
  });
  it('handles mirrored (selfie) images by sorting on x', () => {
    const m = pose().map((l) => ({ ...l, x: 1 - l.x }));
    const r = computeBody(m, 1000, 1000);
    expect(r.ok && r.frame.shL.x < r.frame.shR.x).toBe(true);
  });
  it('rejects low shoulder confidence', () => {
    const r = computeBody(pose({ 11: { visibility: 0.2 } }), 1000, 1000);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('low-confidence');
  });
  it('reports no person when there are no landmarks', () => {
    const r = computeBody(undefined, 100, 100);
    expect(r.ok === false && r.reason === 'no-person').toBe(true);
  });
  it('estimates hips when they are not visible', () => {
    const r = computeBody(pose({ 23: { visibility: 0.1 }, 24: { visibility: 0.1 } }), 1000, 1000);
    expect(r.ok && r.frame.hipsEstimated).toBe(true);
    if (r.ok) expect(r.frame.hipL.y).toBeGreaterThan(r.frame.shL.y + 200);
  });
  it('rejects a person too small in the frame', () => {
    const lm = pose().map((l) => ({ ...l, x: 0.5 + (l.x - 0.5) * 0.1, y: 0.5 + (l.y - 0.5) * 0.1 }));
    expect(computeBody(lm, 1000, 1000).ok).toBe(false);
  });
});

describe('placement maths', () => {
  it('anchor map sends garment anchors exactly onto the detected joints', () => {
    const r = computeBody(pose(), 1000, 1000);
    if (!r.ok) throw new Error('no body');
    const M = anchorMap(r.frame);
    const a = M(ANCHORS.shL[0], ANCHORS.shL[1]), b = M(ANCHORS.hipR[0], ANCHORS.hipR[1]);
    expect(a.x).toBeCloseTo(r.frame.shL.x); expect(a.y).toBeCloseTo(r.frame.shL.y);
    expect(b.x).toBeCloseTo(r.frame.hipR.x); expect(b.y).toBeCloseTo(r.frame.hipR.y);
  });
  it('default adjustment is the identity; scale grows the span', () => {
    const r = computeBody(pose(), 1000, 1000);
    if (!r.ok) throw new Error('no body');
    const same = applyAdjust(r.frame, DEFAULT_ADJUST);
    expect(same.shL.x).toBeCloseTo(r.frame.shL.x);
    const big = applyAdjust(r.frame, { ...DEFAULT_ADJUST, scale: 1.2 });
    expect(big.span).toBeCloseTo(r.frame.span * 1.2);
  });
  it('adjustments are bounded', () => {
    const f = manualFrame(800, 1000);
    const x = applyAdjust(f, { ...DEFAULT_ADJUST, scale: 50 });
    expect(x.span).toBeLessThanOrEqual(f.span * 1.8 + 1e-6);
    expect(f.manual).toBe(true);
  });
});
