// Shared garment coordinate system. Used by the SVG generator (build time)
// and by the try-on renderer (run time), so the anchors always match the art.

/** Body piece canvas, in garment units. */
export const BODY_W = 400;
export const BODY_H = 440;

/**
 * Anchor points on the body piece. Shoulder anchors sit ~0.13 span below the
 * garment's shoulder line because pose landmarks mark the joints, not the
 * top of the shoulder contour.
 * "L" means the viewer's left (image left),
 * i.e. the wearer's right side on a front-facing garment.
 * Shoulder anchors sit on the shoulder joints, hip anchors on the hip joints,
 * which is what MediaPipe Pose reports as landmarks 11/12 and 23/24.
 */
export const ANCHORS = {
  shL: [120, 106] as const,
  shR: [280, 106] as const,
  hipL: [140, 300] as const,
  hipR: [260, 300] as const,
};
export const ANCHOR_SPAN = ANCHORS.shR[0] - ANCHORS.shL[0]; // 160
export const ANCHOR_TORSO = ANCHORS.hipL[1] - ANCHORS.shL[1]; // 194

/** Sleeve frames (local SVG units). The pivot is placed at the shoulder or elbow. */
export interface SleeveFrame { w: number; h: number; pivot: readonly [number, number]; end: number }
export const SLEEVE: Record<'short' | 'long' | 'forearm', SleeveFrame> = {
  short: { w: 100, h: 120, pivot: [50, 10], end: 116 },
  long: { w: 100, h: 200, pivot: [50, 10], end: 196 },
  forearm: { w: 84, h: 200, pivot: [42, 8], end: 194 },
};

/** Sleeve width in garment-body proportion: 100 sleeve units = this × shoulder span. */
export const SLEEVE_UNIT_TO_SPAN = 0.36;

/** Typical body proportions relative to shoulder-joint span (used for defaults/fallbacks). */
export const BODY_RATIO = {
  upperArm: 0.8,
  forearm: 0.68,
  torso: 1.35, // shoulder-joint midpoint to hip-joint midpoint
  hipHalf: (ANCHORS.hipR[0] - ANCHORS.hipL[0]) / 2 / ANCHOR_SPAN, // 0.375
};

export type SleeveType = 'short' | 'long';

export interface TryOnSpec {
  sleeve: SleeveType;
  /** Short sleeves: share of the upper arm covered (0–1). */
  sleeveFrac: number;
  /** Width multiplier for sleeves. */
  sleeveEase: number;
  /** Extra outward/downward shift of the sleeve pivot (dropped shoulders), in shoulder spans. */
  drop: number;
}
