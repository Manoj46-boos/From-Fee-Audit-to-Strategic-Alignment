/**
 * upgrade-a.ts — UPGRADE A: THE FEED-PROOF COUNSELLOR (R-1 + R-2)
 * ================================================================
 * From the market-standard visual audit (Part 3, ranked upgrades):
 *   R-1 · P0 — THE FEED-PROOF SUIT (fixes A-1): replace the scale-blind
 *     garment contour with a contour plan keyed to the rig ladder — full
 *     drawn-line register at hero (2.6), half at cameo (1.7), mass-only
 *     below 1.4 (fillFirst). Limbs stop reading as white outlines at the
 *     320px feed while the hero close-ups keep the drawn-ink look.
 *   R-2 · P0 — THE HAND THAT POINTS (fixes A-2): shrink the mitten mass to
 *     0.72 of its glyph unit, cut the cuff bar height, lengthen the index
 *     extension to ≥1.05 units at 0.34 width, draw the thumb crease at
 *     every scale. The hand becomes smaller than the mouth (the face-first
 *     hierarchy) and the point becomes legible at 160px. The aiming math
 *     (armIk + pointAt anchors) is untouched — only the glyph changes.
 * Free stack, Kaggle-safe (pure canvas math, no new deps, scrub-deterministic).
 */

// ── R-1. THE FEED-PROOF CONTOUR PLAN ────────────────────────────────────────
// The ivory contour is a hero-scale idea applied at every scale. Premium ink
// systems weight the OUTLINE by the mass it outlines: at hero (2.6) the suit
// needs the drawn line to separate navy-on-navy; at cameo (1.7) it needs half
// of that; below 1.4 the garment mass itself is the silhouette and the
// contour only erases it. One plan, every rig, no per-scene hand-tuning.
export type ContourPlan = {
  /** contour stroke width in LOCAL units (limb2's contourW consumes it) */
  limbW: number;
  /** torso outline alpha (0 = skip the torso contour pass entirely) */
  torsoAlpha: number;
  /** true when limbs should draw mass-only (fill, not line, carries feed) */
  fillFirst: boolean;
};

export function contourPlanForRig(rig: number): ContourPlan {
  if (rig >= 2.2) return { limbW: 2.2 / rig, torsoAlpha: 0.70, fillFirst: false }; // hero: full drawn-line register
  if (rig >= 1.4) return { limbW: 1.4 / rig, torsoAlpha: 0.45, fillFirst: false }; // cameo: half the line
  return { limbW: 0, torsoAlpha: 0, fillFirst: true };                             // wide/marker: mass only
}

// ── R-2. THE HAND: shrink the mitten, lengthen the point ────────────────────
// The mitten disc and cuff bar were sized so the hand out-massed the face's
// mouth at every rig below hero (the feed's "white paddles / boxing gloves").
// Two constants flip the hierarchy: the hand becomes smaller than the mouth,
// and the point finger becomes a real pointer at feed scale.
export const HAND_V3 = {
  /** glyph-wide mass scale (was ~1.0 of the glyph unit) — the mitten, the
   *  open palm, the point palm, the fist and the pinch all ride ONE scale
   *  so the hand keeps its single-language read at every rig */
  // CD-2 (visual review 2026-12): 0.72 -> 0.62 — the mitten measured
  // ~60% of the head width at hero rigs (the critique's "oversized
  // featureless balls"); the one-step drop puts the hand under 50%
  // while the contact finger keeps its absolute size.
  mittenR: 0.62,
  /** index-finger extension floor, LOCAL units (the audit's stub was ~0.55) */
  pointExt: 1.05,
  /** finger width — thin enough to read as a finger, thick enough at 320px */
  pointW: 0.34,
  /** cuff bar height scale (was ~0.5 of the wrist width) */
  cuffH: 0.34,
  /** draw the ink crease (thumb/palm notch) at ALL scales */
  creaseEverywhere: true,
} as const;
