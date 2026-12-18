// Converts MediaPipe Pose landmarks (normalised 0..1) into an image-space body
// frame used for garment placement. Pure functions, unit tested.

import { BODY_RATIO } from '../garments/geometry.ts';

export interface Pt { x: number; y: number }
export interface Landmark { x: number; y: number; z?: number; visibility?: number }

export interface BodyFrame {
  /** Image-left / image-right points (not anatomical left/right). */
  shL: Pt; shR: Pt; hipL: Pt; hipR: Pt;
  elL: Pt; elR: Pt; wrL: Pt; wrR: Pt;
  handL: Pt | null; handR: Pt | null;
  face: { c: Pt; r: number } | null;
  span: number;
  torso: number;
  /** Rotation of the shoulder line, radians (0 = level). */
  angle: number;
  hipsEstimated: boolean;
  /** [left, right] arm landmarks were confidently detected. */
  armsDetected: [boolean, boolean];
  /** Minimum shoulder visibility (0..1). */
  score: number;
  manual?: boolean;
}

export type PoseFailureReason = 'no-person' | 'low-confidence' | 'implausible';
export type BodyResult = { ok: true; frame: BodyFrame } | { ok: false; reason: PoseFailureReason; detail: string; score?: number };

export const MIN_SHOULDER_VIS = 0.5;

const vis = (l: Landmark | undefined) => (l ? (l.visibility ?? 1) : 0);
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
const len = (a: Pt) => Math.hypot(a.x, a.y);
const rot = (a: Pt, r: number): Pt => ({ x: a.x * Math.cos(r) - a.y * Math.sin(r), y: a.x * Math.sin(r) + a.y * Math.cos(r) });
export const dist = (a: Pt, b: Pt) => len(sub(a, b));
export const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Landmark indices for the image-left and image-right side of the body. */
function sides(lm: Landmark[]) {
  const A = { sh: 11, el: 13, wr: 15, hip: 23, pinky: 17, index: 19 }; // anatomical left
  const B = { sh: 12, el: 14, wr: 16, hip: 24, pinky: 18, index: 20 }; // anatomical right
  // Sort by image x so mirrored (selfie) images and photos both work.
  return lm[12].x <= lm[11].x ? { L: B, R: A } : { L: A, R: B };
}

export function computeBody(lm: Landmark[] | undefined, W: number, H: number): BodyResult {
  if (!lm || lm.length < 25) return { ok: false, reason: 'no-person', detail: 'No person was detected in this image.' };
  const px = (i: number): Pt => ({ x: lm[i].x * W, y: lm[i].y * H });
  const { L, R } = sides(lm);
  const score = Math.min(vis(lm[L.sh]), vis(lm[R.sh]));
  if (score < MIN_SHOULDER_VIS) {
    return { ok: false, reason: 'low-confidence', detail: 'Both shoulders need to be clearly visible.', score };
  }
  const shL = px(L.sh), shR = px(R.sh);
  const span = dist(shL, shR);
  const minSide = Math.min(W, H);
  if (span < minSide * 0.06) return { ok: false, reason: 'implausible', detail: 'The person is too small in the frame. Move closer or crop the photo.', score };
  const inFrame = (p: Pt) => p.x > -0.15 * W && p.x < 1.15 * W && p.y > -0.15 * H && p.y < 1.15 * H;
  if (!inFrame(shL) || !inFrame(shR)) return { ok: false, reason: 'implausible', detail: 'The shoulders are outside the frame.', score };

  const u = mul(sub(shR, shL), 1 / span);
  const down: Pt = { x: -u.y, y: u.x };
  const angle = Math.atan2(u.y, u.x);
  if (Math.abs(angle) > (60 * Math.PI) / 180) return { ok: false, reason: 'implausible', detail: 'The body is tilted too far. Hold the camera level and stand upright.', score };

  // Hips: use detected hips when confident and proportionate, otherwise estimate.
  const shMid = mid(shL, shR);
  let hipL = px(L.hip), hipR = px(R.hip);
  let hipsEstimated = false;
  const hipVis = Math.min(vis(lm[L.hip]), vis(lm[R.hip]));
  const torsoMeasured = dist(shMid, mid(hipL, hipR));
  const ratio = torsoMeasured / span;
  const hipDown = (hipL.x + hipR.x) / 2 - shMid.x; // sanity: hips should be "below" the shoulders along down
  const along = (mid(hipL, hipR).x - shMid.x) * down.x + (mid(hipL, hipR).y - shMid.y) * down.y;
  if (hipVis < 0.5 || ratio < 0.85 || ratio > 2.4 || along < span * 0.6 || !Number.isFinite(hipDown)) {
    hipsEstimated = true;
    const torso = span * BODY_RATIO.torso;
    const c = add(shMid, mul(down, torso));
    hipL = add(c, mul(u, -span * BODY_RATIO.hipHalf));
    hipR = add(c, mul(u, span * BODY_RATIO.hipHalf));
  }
  const torso = dist(shMid, mid(hipL, hipR));

  // Arms: detected when confident and proportionate, otherwise a relaxed default pose.
  const arm = (S: typeof L, side: -1 | 1) => {
    const sh = px(S.sh);
    const outward = mul(u, side);
    const defEl = add(sh, mul(rot(down, (-side * 10 * Math.PI) / 180), span * BODY_RATIO.upperArm));
    let el = px(S.el);
    const elOk = vis(lm[S.el]) > 0.45 && dist(el, sh) > span * 0.35 && dist(el, sh) < span * 1.5;
    if (!elOk) el = defEl;
    let wr = px(S.wr);
    const wrOk = elOk && vis(lm[S.wr]) > 0.45 && dist(wr, el) > span * 0.3 && dist(wr, el) < span * 1.4;
    if (!wrOk) {
      const dir = sub(el, sh);
      wr = add(el, mul(dir, (span * BODY_RATIO.forearm) / (len(dir) || 1)));
    }
    const handPts = [S.wr, S.index, S.pinky].filter((i) => vis(lm[i]) > 0.5).map(px);
    const hand = wrOk && handPts.length >= 2
      ? mul(handPts.reduce(add, { x: 0, y: 0 }), 1 / handPts.length)
      : null;
    void outward;
    return { el, wr, hand, ok: elOk && wrOk };
  };
  const a = arm(L, -1), b = arm(R, 1);

  let face: BodyFrame['face'] = null;
  if (vis(lm[0]) > 0.5) {
    const ears = vis(lm[7]) > 0.3 && vis(lm[8]) > 0.3 ? dist(px(7), px(8)) : 0;
    face = { c: px(0), r: Math.max(ears * 0.62, span * 0.22) };
  }

  return {
    ok: true,
    frame: {
      shL, shR, hipL, hipR, elL: a.el, elR: b.el, wrL: a.wr, wrR: b.wr, handL: a.hand, handR: b.hand,
      face, span, torso, angle, hipsEstimated, armsDetected: [a.ok, b.ok], score,
    },
  };
}

/** A centred default body for manual placement when detection fails. */
export function manualFrame(W: number, H: number): BodyFrame {
  const span = Math.min(W * 0.36, H * 0.3);
  const cx = W / 2, sy = H * 0.3;
  const shL = { x: cx - span / 2, y: sy }, shR = { x: cx + span / 2, y: sy };
  const torso = span * BODY_RATIO.torso;
  const hipL = { x: cx - span * BODY_RATIO.hipHalf, y: sy + torso }, hipR = { x: cx + span * BODY_RATIO.hipHalf, y: sy + torso };
  const elL = { x: shL.x - span * 0.12, y: sy + span * 0.8 }, elR = { x: shR.x + span * 0.12, y: sy + span * 0.8 };
  const wrL = { x: elL.x - span * 0.05, y: elL.y + span * 0.68 }, wrR = { x: elR.x + span * 0.05, y: elR.y + span * 0.68 };
  return { shL, shR, hipL, hipR, elL, elR, wrL, wrR, handL: null, handR: null, face: null, span, torso, angle: 0, hipsEstimated: true, armsDetected: [false, false], score: 0, manual: true };
}

export interface Adjust { scale: number; width: number; height: number; rotate: number; dx: number; dy: number }
export const DEFAULT_ADJUST: Adjust = { scale: 1, width: 1, height: 1, rotate: 0, dx: 0, dy: 0 };

/**
 * Applies the user's manual adjustments to the torso anchors (bounded), and
 * moves the arm points with the shoulders so sleeves still follow the arms.
 */
export function applyAdjust(f: BodyFrame, a: Adjust): BodyFrame {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const s = clamp(a.scale, 0.5, 1.8), sw = clamp(a.width, 0.5, 1.8), sh = clamp(a.height, 0.5, 1.8);
  const r = (clamp(a.rotate, -45, 45) * Math.PI) / 180;
  const u = { x: Math.cos(f.angle), y: Math.sin(f.angle) };
  const v = { x: -u.y, y: u.x };
  const c = mid(mid(f.shL, f.shR), mid(f.hipL, f.hipR));
  const off = { x: clamp(a.dx, -1, 1) * f.span, y: clamp(a.dy, -1, 1) * f.span };
  const T = (p: Pt): Pt => {
    const q = sub(p, c);
    const pa = (q.x * u.x + q.y * u.y) * s * sw;
    const pb = (q.x * v.x + q.y * v.y) * s * sh;
    const local = add(mul(u, pa), mul(v, pb));
    return add(add(c, rot(local, r)), off);
  };
  const shL = T(f.shL), shR = T(f.shR);
  const dL = sub(shL, f.shL), dR = sub(shR, f.shR);
  return {
    ...f, shL, shR, hipL: T(f.hipL), hipR: T(f.hipR),
    elL: add(f.elL, dL), wrL: add(f.wrL, dL), elR: add(f.elR, dR), wrR: add(f.wrR, dR),
    span: dist(shL, shR), angle: f.angle + r,
  };
}
