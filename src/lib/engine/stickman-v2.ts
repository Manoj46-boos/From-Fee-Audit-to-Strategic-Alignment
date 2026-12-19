/**
 * Stickman v2 — the "premium ink" rendering upgrade (PATCH 3).
 *
 * v1 limbs were constant-width strokes: clean, but flat — like vector clip
 * art rather than drawn animation. v2 gives every limb a tapered polygon
 * (thick at the joint, thin at the extremity) with round caps, small hand
 * discs, rounded shoes, a two-layer radial ground shadow with a short gold
 * "stage" line, eye glints, and subtle cheek warmth.
 *
 * Skeletal math is 100% unchanged — poses still come from Stickman.poseAt,
 * so every existing scene, walk cycle and gesture blend keeps working.
 * Zero new dependencies. drawStickmanV2 is a drop-in for drawStickman at
 * any call site.
 *
 * AUDIT-2 (the 100-judge panel report) applied on top:
 *  §10.1/0.1 far limbs draw in occlusion INK (a value step), never alpha;
 *  §10.1/0.2 the blink runs a raised-cosine curve, not a step;
 *  §10.1/0.6 the mouth has four shapes keyed to the talk envelope;
 *  §10.2/1.1 LINE BOIL — endpoints jitter on a 3-phase 10Hz clock;
 *  §10.2/1.2 the expression rig: eyelids, brow shapes, pupil dilation;
 *  §10.2/1.3 mitten hand glyph below rig scale 1.0;
 *  §10.2/1.4 a collar break separates head from scarf;
 *  §10.3 foreground parallax factor 0.25 → 0.40 (D1);
 *  §8/C4 stroke weights + face features sized to survive the 320px feed.
 */

import { PALETTE, rgba, roundRect, hexLerp } from './theme';
import { clamp, clamp01, hash01, easeOutCubic, easeInOutSine } from './easing';
import { registerRect } from './collision';
import { camState, drawK } from './effects';
// U4 + U1 (visual review 2026-12): the resting-hand taper (idleHandScale)
// and the per-sentence verb rotation (gestureVerbOf) ride the review's
// delivered helpers in upgrade-v2.ts.
import { idleHandScale } from './upgrade-v2';
import { AMP, INK, INK_WORKING } from './perception';
// PHASE 3 COMPOSITION (Visual Audit — Composition & value): subject
// figures self-measure their drawn bbox and register the frame-area
// occupancy they own; the harness asserts the family floors.
import { frameContext, registerFigureArea } from './composition';
// R-1/R-2 (market-standard visual audit — UPGRADE A): the feed-proof contour
// plan keyed to the rig ladder + the hand glyph constants. See upgrade-a.ts.
import { contourPlanForRig, HAND_V3 } from './upgrade-a';
// PHASE 1 PROP LEDGER: the renderer reports every prop that actually fires
// so the harness gate can catch call sites that bypass resolveProp().
import { notePropDraw } from './scene-props';

const D2R = Math.PI / 180;

/**
 * PHASE 3 (Composition & value) — the figure's drawn-bbox tracker. One
 * figure at a time: drawStickmanV2 resets it at entry, the joint/anchor
 * sites touch it as they compute positions, and the subject registers
 * its frame-area occupancy at exit. Local (rig) units — the registrant
 * scales by the staging rig to screen px.
 */
const FIG_BB = { on: false, minX: 0, maxX: 0, minY: 0, maxY: 0 };
function bbReset(): void {
  FIG_BB.on = true;
  FIG_BB.minX = 1e9; FIG_BB.maxX = -1e9;
  FIG_BB.minY = 1e9; FIG_BB.maxY = -1e9;
}
function bbTouch(x: number, y: number, pad = 0): void {
  if (!FIG_BB.on) return;
  if (x - pad < FIG_BB.minX) FIG_BB.minX = x - pad;
  if (x + pad > FIG_BB.maxX) FIG_BB.maxX = x + pad;
  if (y - pad < FIG_BB.minY) FIG_BB.minY = y - pad;
  if (y + pad > FIG_BB.maxY) FIG_BB.maxY = y + pad;
}

/**
 * 100-JUDGE PANEL / Phase 1 item 1 — THE CHOSEN-ONE COLOR (report §6
 * Phase 1, "One owned color"): the host's body-mass color, ONE constant
 * for the whole film. goldDeep (#8F6E12) over the toned rooms is a
 * silhouette the thumbnail and the 320px feed both read — the single
 * biggest character-score item on the panel's list. Becker head,
 * hands, shoe wedges and limb strokes stay ink (the joints); the
 * prof/walker background variants keep ink (different PEOPLE, not the
 * brand). Referenced by the torso mass and the rolled-sleeve cuffs.
 */
const BODY_MASS = '#1C2F47';

/**
 * THE COUNSELLOR — the Suite's signature identity. The previous film's
 * host wore a mustard tee under a gold vest; this film's host wears a
 * TAILORED NAVY SUIT: jacket navy torso, ivory shirt chest band, a
 * champagne silk tie with a working knot, champagne lapel lines, a pocket
 * square at hero rigs, silver-grey hair, polished oxford shoes. The
 * two-tone silhouette a viewer can name in three seconds — and it is a
 * private banker, instantly.
 */
const OUTFIT = { tee: '#16273C', vest: '#F2EFE4', trouser: '#0E1926' } as const;
/** AUDIT-ROUND-3 iter-2 (ONE INK, ALL FOUR LIMBS): the gold near-arm
 *  sleeve (ARM_MASS) read to the re-review panel as "the near limb
 *  darker/warmer in tone than the far — the mismatched limb shading
 *  persists in a subtler form". The torso owns the gold; ALL limbs draw
 *  in the one ink. Depth is overlap + width + the knuckle joints. */

// ── MARKET-STANDARD VISUAL AUDIT (The Counsellor Film) — the C-register ──

/**
 * C2 — THE FACE INK. The face features drew in PALETTE.ink — the ROOM's
 * ivory text register — on the ivory egg: whisper values on their own
 * fill, the face the LOWEST-contrast zone of the silhouette. A premium
 * character's face is its highest-contrast zone. Every facial feature
 * (pupils, glasses, brows, nose, mouth, head contour) now draws in one
 * deep slate ink — the suit's own navy family — at every rig.
 */
const FACE_INK = '#141C28';

/** C2 — the feature-floor mechanism, extended to the glasses / nose /
 *  brow channel with the same screen-space discipline the eyes already
 *  run (the floors are 1080p screen px; featureFloor() converts). */
const FACE_FLOOR_PX = { glasses: 4.6, nose: 3.2, brow: 6.0, glint: 2.0 } as const;

/**
 * C1 — THE TAILORED SUIT REGISTER. The one-ink decision over-corrected
 * into no wardrobe at all: all four limbs drew in the ivory ink register
 * on a navy torso — a leotard, not a suit. The suit now DRESSES its
 * limbs: jacket-navy sleeves, trouser-navy legs, an ivory shirt cuff at
 * every wrist, oxford-black shoes, and one drawn ivory contour on every
 * garment mass (the line that lets navy read on the navy rooms — the
 * same language the torso already carried). Depth stays with the width
 * step + overlap: ONE garment value per limb pair, never two-tone.
 */
const SUIT = {
  sleeve: '#16273C',    // the jacket's own cloth (OUTFIT.tee)
  trouser: '#111B2A',   // the trouser navy — a step darker than the jacket
  shoe: '#0B0F14',      // oxford black — the frame's lowest value
  cuff: '#F7EFD8',      // the shirt cuff every sleeve ends at
  contour: '#F1ECE1',   // the drawn contour every garment mass carries
} as const;

/**
 * C3 — THE LOCKED HEAD RATIO. HEAD_SHRINK was re-keyed five audit rounds
 * running (0.93 → 0.67 → 0.71 → 0.78) on top of a faceScale default of
 * 1.1 that reaction windows pushed to 1.45 and the thumbnail to 1.8 — a
 * moving target, no reference of truth. The proportion is ONE locked
 * constant set now; docs/model-sheet.png is the committed model sheet and
 * any change here re-renders the sheet FIRST. Target: the head mass
 * (crest → chin) owns ≤ 26% of the drawn figure at EVERY staging —
 * inside the 4.5-to-5.2-head caricature band the playbook cites.
 */
export const HEAD_LOCK = {
  /** the skull-to-body scale — LOCKED (the model sheet is truth) */
  headShrink: 0.60,
  /** the body-proportional face default */
  faceScaleDefault: 1.0,
  /** every staging cap — reaction windows included */
  faceScaleMax: 1.10,
} as const;

/**
 * C10 — PER-CHARACTER LIFE CLOCKS. The blink (4.2s), gaze wander (7.4s),
 * breath (2.4s) and weight shift (7.2s) ran on ONE shared metronome for
 * host, prof and worker — the cast read as one puppet re-skinned. Each
 * clock now derives from the figure's own seed: same mechanism, one hash
 * per clock, a distinct tempo identity per character. Pure function of
 * seed — scrub-determinism preserved.
 */
export function lifeClocks(seed: number): {
  blinkMs: number; gazeMs: number; breathMs: number; weightMs: number;
} {
  return {
    blinkMs: 3600 + hash01(seed * 1.37 + 11.3) * 2200,   // 3.6 – 5.8 s
    gazeMs: 5800 + hash01(seed * 2.11 + 5.7) * 3600,     // 5.8 – 9.4 s
    breathMs: 2100 + hash01(seed * 3.07 + 9.1) * 1000,   // 2.1 – 3.1 s
    weightMs: 6200 + hash01(seed * 4.19 + 3.3) * 2600,   // 6.2 – 8.8 s
  };
}

const lerp2 = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Local hex mix for the suit's inner tones (no theme import cycle cost). */
function mixHexLocal(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (sa: number, sb: number) => Math.round(sa + (sb - sa) * t);
  const r = ch((pa >> 16) & 255, (pb >> 16) & 255);
  const g = ch((pa >> 8) & 255, (pb >> 8) & 255);
  const bl = ch(pa & 255, pb & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

/**
 * CONTACT VERBS (P2 grammar, dossier follow-up) — closed-form 2-bone IK.
 *
 * The P2 rule: every scene declares what the hand DOES to the object —
 * bracket the pie wedge, palm the rack face, tap the 493 wall. Poses are
 * angle-based, so "the hand lands ON the object" needs the two arm angles
 * SOLVED from a scene-space target. This solver is a pure function of
 * (shoulder, target, lengths) — no state, no integration, scrub-safe like
 * everything else in the engine.
 *
 * Angle convention matches limb2(): degrees from the DOWN axis, positive
 * toward screen-right (x = sin(a)·len, y = cos(a)·len). `bend` picks the
 * elbow side (+1 = elbow offset toward positive base rotation). When the
 * target is out of reach the arm straightens toward it (clamped inside
 * [12, lenU+lenL−2] so the elbow never inverts) — the hand always points
 * AT the object, and scenes place the host inside reach so it lands on it.
 */
// U-03 (Market-Standard Visual Audit): the solver goes PUBLIC — the cameo
// helper (scenes-audit.ts presenterCameo) and the angle-bucketed point-pose
// picker aim arms at scene-space targets; the audit found armIk() private
// though scenes need it.
export function armIk(
  sx: number, sy: number, tx: number, ty: number,
  lenU: number, lenL: number, bend: number
): { aU: number; aL: number } {
  const dx = tx - sx;
  const dy = ty - sy;
  const d = Math.max(12, Math.min(lenU + lenL - 2, Math.hypot(dx, dy)));
  const base = Math.atan2(dx, dy);
  const cosA = Math.max(-1, Math.min(1, (lenU * lenU + d * d - lenL * lenL) / (2 * lenU * d)));
  const A = Math.acos(cosA);
  const aU = base + bend * A;
  const ex = sx + Math.sin(aU) * lenU;
  const ey = sy + Math.cos(aU) * lenU;
  const aL = Math.atan2(tx - ex, ty - ey);
  return { aU: (aU * 180) / Math.PI, aL: (aL * 180) / Math.PI };
}

/**
 * v3 (panel P0-4) — deterministic talk envelope: max mouth openness across
 * words near local time t. `wordTimes` are ms-local to the beat — the same
 * array SceneCtx already carries for caption sync and head nods, so routing
 * it to the mouth costs nothing. Rise fast / fall slow reads as
 * articulation; between sentences the mouth returns to the smile/neutral
 * line. Pure function of t — scrub-determinism preserved.
 */
export function talkAt(t: number, wordTimes: number[]): number {
  let open = 0;
  let lastWordEnd = -1e9;
  for (const wt of wordTimes) {
    const a = t - wt;
    if (a >= -20 && a <= 260) {
      const p = a < 0 ? 0 : a / 260;
      // 100-JUDGE REPORT (fix R10 — THE HELD GAPE): the old envelope peaked
      // at p≈0.87 — 226ms INTO each word — so the mouth was widest just as
      // each word ended and never fully closed between words: the presenter
      // gasped through narration. The envelope now peaks at ~96ms (the
      // articulation lands with the syllable onset) and returns to zero for
      // the last ~70ms of every word slot — real inter-word closure.
      const env = Math.sin(Math.PI * Math.min(1, p * 1.35));
      open = Math.max(open, env);
    }
    if (wt + 260 <= t) lastWordEnd = Math.max(lastWordEnd, wt + 260);
    if (wt > t + 300) break;
  }
  // A8 FIX (100-JUDGE PANEL REPORT §2.1 — THE PHRASE-LEVEL SNAP): when a
  // sentence's word run ends, the openness hit zero on the NEXT sample —
  // the mouth snapped from its last viseme straight to the rest crescent
  // and speech read as flap-open/flap-closed at the phrase level. The
  // openness now decays over 200ms from its residual articulation read
  // (0.55) after the last word slot: articulation eases out, never snaps.
  // Pure function of t — scrub-determinism preserved.
  if (open === 0 && lastWordEnd > -1e8) {
    const d = t - lastWordEnd;
    if (d >= 0 && d < 200) open = (1 - d / 200) * 0.55;
  }
  return open;
}

/**
 * 100-JUDGE AUDIT (Part 8.2 — PRESTON BLAIR 9-SHAPE MOUTH). The shipped
 * 4-shape system (closed / small-open / wide-open / round-O) cannot carry
 * speech — premium lip sync needs at minimum the 9 Preston-Blair visemes:
 *   A (closed, MBP), B (slightly open, KST), C (open, EH), D (wide, FV),
 *   E (rounded, OW), F (pursed, UW), G (teeth-on-lip, TH), H (open wide, AH),
 *   X (rest). The engine already receives word-level timing (wordTimes) for
 * caption sync. This viseme estimator maps the active word's first letter
 * (cheap, no library) to a viseme shape. Pure function of (t, wordTimes,
 * words) — scrub-determinism preserved.
 */
export type Viseme = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'X';

const VISIEME_BY_FIRST_LETTER: Record<string, Viseme> = {
  b: 'A', m: 'A', p: 'A',                    // bilabial (closed)
  k: 'B', s: 'B', t: 'B', g: 'B', z: 'B', c: 'B',  // velar/alveolar (slightly open)
  e: 'C', a: 'C',                            // front vowel (open)
  f: 'D', v: 'D',                            // labiodental (wide)
  o: 'E',                                    // rounded back (OW)
  u: 'F', w: 'F',                            // rounded high (UW)
  i: 'H', y: 'H',                            // open back (AH)
};

export function visemeAt(t: number, wordTimes: number[], words: string[]): Viseme {
  let activeIdx = -1;
  let lastIdx = -1;
  for (let i = 0; i < wordTimes.length; i++) {
    if (wordTimes[i] <= t && t < wordTimes[i] + 280) activeIdx = i;
    if (wordTimes[i] + 280 <= t) lastIdx = i;
    if (wordTimes[i] > t + 50) break;
  }
  // A8 FIX (100-JUDGE PANEL REPORT §2.1 — VISEME CONTINUITY THROUGH PAUSES):
  // through a short pause (≤ 400ms after the last word's slot) the mouth
  // HOLDS the previous word's viseme shape instead of snapping to X — the
  // openness eases out via talkAt's 200ms decay while the shape stays
  // articulate. Pure function of (t, wordTimes, words).
  const idx = activeIdx >= 0 ? activeIdx
    : (lastIdx >= 0 && t - (wordTimes[lastIdx] + 280) < 400 ? lastIdx : -1);
  if (idx < 0 || idx >= words.length) return 'X';
  const w = words[idx].toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 'X';
  if (w.startsWith('th')) return 'G';
  if (w.startsWith('sh') || w.startsWith('ch')) return 'B';
  if (w.startsWith('oo')) return 'F';
  const v = VISIEME_BY_FIRST_LETTER[w[0]];
  return v ?? 'X';
}

/**
 * S-10 — THE JAW REGISTERS SMOOTH. The per-viseme openness factors, used
 * to blur the discrete register boundary at face-scale close-ups: when the
 * previous register differs from the current one, the drawn slot pulls 45%
 * toward the previous register's proportions (a ~140ms temporal blend).
 * Feed scale is untouched — the audit measured the coarseness only at the
 * reaction windows. Pure function of its arguments.
 */
function smoothVisemeDims(
  rw: number, rh: number,
  viseme: Viseme, visemePrev: Viseme,
  w: number, h: number, jawX: number, bigFace: boolean,
): [number, number] {
  if (!bigFace || visemePrev === 'X' || visemePrev === viseme) return [rw, rh];
  const prev = ((): [number, number] => {
    switch (visemePrev) {
      case 'C': return [w * 1.0, h * 0.8 * jawX];
      case 'H': return [w * 0.9, h * 1.05 * jawX];
      case 'E': return [w * 0.6, h * 1.06 * jawX];
      case 'F': return [w * 0.45, h * 0.5 * jawX];
      case 'A': return [w * 0.7, h * 0.12 * jawX];
      default: return [w * 0.75, h * 0.4 * jawX];
    }
  })();
  return [rw + (prev[0] - rw) * 0.45, rh + (prev[1] - rh) * 0.45];
}

/**
 * v3 mouth (panel P0-4) — when `talk` is high the mouth becomes an open,
 * articulate jaw (dark rounded interior + ivory teeth/tongue hint so it
 * stays light); otherwise the v2 smile/neutral line. The v1/v2 static
 * curve mouth ran for ~18 of ~21 minutes of speech — the single biggest
 * character-liveliness loss in the panel review.
 */
function drawMouthV2(
  ctx: CanvasRenderingContext2D,
  eyeDX: number,
  smile: number,
  talk: number,
  /** BLUEPRINT Phase 2: jaw multiplier for the reaction beats — the
   *  shock pose drives a 2x jaw opening (a gasp reads at distance; a
   *  polite 4px ellipse does not). 1 = normal speech. */
  jawX = 1,
  /** P1-1 (audit Table 3): mouth ink — '#FFFFFF' on the becker solid
   *  head, PALETTE.ink everywhere else. */
  col: string = PALETTE.ink,
  /** AUDIT-ROUND-2 (fix 9 — FACE FLOOR AT SCALE): true when the figure
   *  draws above rig scale 1.5 — the mouth's minimum width lifts to
   *  12px so the speaking mouth survives the 320px gate next to the
   *  enlarged eyes (a 7px-wide ellipse reads as a pinhole at feed
   *  scale). */
  bigFace = false,
  /** 100-JUDGE AUDIT (Part 8.2): the Preston Blair viseme shape. When
   *  provided, the mouth uses the 9-shape system instead of the 4-shape
   *  envelope. 'X' = rest (no viseme — falls back to envelope). */
  viseme: Viseme = 'X',
  /** U-07: the reaction-window jaw ceiling. Normal speech keeps the C1
   *  1.25 cap; during a reaction window the caller raises the ceiling to
   *  1.5 so the held-expression beat is FELT, not inferred
   *  (report Part 3 U-07: "jaw multiplier 1.4 during the window. Keep the
   *  general HEAD_LOCK cap untouched."). */
  jawCap = 1.25,
  /** S-10 (Market-Standard Visual Audit — THE JAW REGISTERS SMOOTH): the
   *  previous register (~140ms ago). At face-scale close-ups the discrete
   *  viseme switches read as coarse jaw snaps — the 'moving photograph'
   *  risk the audits fought returns at reaction windows. When the previous
   *  register differs, the open-slot dimensions pull 45% toward it over
   *  the switch, blurring the register boundary at close-ups while the
   *  feed-scale articulation stays crisp (applied only when bigFace). */
  visemePrev: Viseme = 'X',
  /** U-3 (fix-run 2026-12 — THE FACE ACTS): 'quote' beats press the mouth
   *  into a flat drawn line — the voiced quotation's face. Drawn when the
   *  talk envelope is at rest (the open registers own the speech). */
  pressed = false
): void {
  // 100-JUDGE REPORT (fix R1 — THE PERMANENT-ALARM GASP): the reaction
  // multiplier ran to 2.0 — at the shock close-up's faceScale the mouth
  // height hit ~79 screen px, the largest single feature on the face.
  // C1 FIX (market review §2.1): the gasp ceiling drops to 1.25x — speech
  // must never out-mass the eyes; the shock read comes from brows + jaw,
  // not from a mouth void. U-07: the ceiling itself is a parameter — the
  // reaction window raises it (the report's "jaw multiplier 1.4 during the
  // window"), normal speech keeps 1.25.
  jawX = Math.min(jawX, jawCap);
  // AUDIT-ROUND-2 (fix 9): the width floor — 12px minimum in the
  // face-floor regime, scaled smoothly below it.
  // PHASE-1 FACE FILL (audit §7 — FILLED VISEME INTERIOR): the mouth is a
  // filled cavity, and the cavity now READS as one: the width floors lift
  // (12 → 15 hero / 7 → 9 compact), every open shape runs ~25% taller, and
  // the interior gains a darker cavity wedge + warm tongue hint so the open
  // mouth reads as depth (a cavity), not as a flat ink blob.
  // B4 RE-SPEC (Visual Quality Audit §3.1 — THUMBNAIL-FACE PARITY): the
  // mouth is the face's third mass. C1 FIX re-caps the floors (17 → 13
  // hero / 10 → 9 compact): the mouth stays third behind the eyes and
  // brows — speech presence without the yelling void.
  const wFloor = bigFace ? 13 : 9;
  const mouthCavity = (cx: number, cy: number, rw: number, rh: number): void => {
    // C1 FIX: cavity alpha 0.50 → 0.32 and the tongue hint 0.38 → 0.26 —
    // the open mouth reads as a soft articulated shape, never as the black
    // void that out-massed the eyes in every talking frame.
    ctx.fillStyle = 'rgba(28,22,16,0.32)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + rh * 0.18, rw * 0.62, rh * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // the tongue hint — one warm arc at the cavity's floor
    ctx.fillStyle = rgba(PALETTE.down, 0.26);
    ctx.beginPath();
    ctx.ellipse(cx, cy + rh * 0.42, rw * 0.44, rh * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  const mx = eyeDX * 0.6;
  ctx.lineCap = 'round';
  ctx.strokeStyle = col;

  // 100-JUDGE AUDIT (Part 8.2) retired — PHASE-1 VISUAL AUDIT (Fix 4 —
  // MOUTH SHAPES REDUCED TO 4 THAT READ AT FEED): the 9-shape Preston
  // Blair viseme system produced distinctions (FV vs TH vs KST slots)
  // that collapse into the same 2-3px slot at the 320px gate — nine
  // shapes of mush. The mouth now runs FOUR open registers only — the
  // closed line, the small-open slot, the wide-open jaw, the round-O —
  // mapped by viseme class, then the proven 4-shape talk envelope below.
  if (viseme !== 'X' && talk > 0.15) {
    // C1 FIX: every open register caps at ~60% of its former height so the
    // talking mouth stays the face's SECOND mass behind the eyes.
    const w = Math.max(wFloor, 6 + talk * 4);
      // F-14 (Market-Standard Visual Audit — THE WHISPER MOUTH): the
      // viseme slots collapsed to 4-8 rig units (10-20 screen px on a 90px
      // head) — a talking head whose jaw barely moves, the classic
      // "moving photograph" read. The slot lifts ~40% so the open register
      // crosses the perceptual line while staying the face's second mass
      // (the ≤26% head budget holds).
      const h = (3.5 + talk * 6) * jawX;
    switch (viseme) {
      case 'A': // closed (MBP) — flat line, slightly compressed
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(mx - w * 0.7, 15);
        ctx.lineTo(mx + w * 0.7, 15);
        ctx.stroke();
        return;
      case 'C': // wide-open register (EH)
      case 'H': // wide-open register (AH) — full jaw drop
        {
          const rw = w * (viseme === 'H' ? 0.9 : 1.0);
          const rh = h * (viseme === 'H' ? 1.05 : 0.8) * jawX;
          const dims = smoothVisemeDims(rw, rh, viseme, visemePrev, w, h, jawX, bigFace);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(mx, 15, dims[0], dims[1], 0, 0, Math.PI * 2);
          ctx.fill();
          mouthCavity(mx, 15, dims[0], dims[1]);
          ctx.fillStyle = '#FDFCF8';
          ctx.beginPath();
          ctx.ellipse(mx, 15 - dims[1] * 0.32, dims[0] * 0.55, dims[1] * 0.22, 0, 0, Math.PI * 2);
          ctx.fill();
          return;
        }
      case 'E': // round-O register (OW)
      case 'F': // round-O register (UW) — small tight circle
        {
          const rw = w * (viseme === 'E' ? 0.6 : 0.45);
          const rh = h * (viseme === 'E' ? 1.06 : 0.5) * jawX;
          const dims = smoothVisemeDims(rw, rh, viseme, visemePrev, w, h, jawX, bigFace);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(mx, 15, dims[0], dims[1], 0, 0, Math.PI * 2);
          ctx.fill();
          if (viseme === 'E') {
            mouthCavity(mx, 15, dims[0], dims[1]);
            ctx.fillStyle = '#FDFCF8';
            ctx.beginPath();
            ctx.ellipse(mx, 15 - dims[1] * 0.35, dims[0] * 0.55, dims[1] * 0.2, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          return;
        }
      // B / D / G — the small-open slot register (one shape; G keeps its
      // single teeth bar — the only viseme-specific detail that survives
      // the transcode)
      // B4 RE-SPEC (Visual Quality Audit §3.1 — THE CURL-MOUTH): the G
      // teeth bar rendered as a white worm across the dark slot below hero
      // scales — the "bug on the face" read. The bar is a hero-scale detail
      // only: below bigFace the slot runs clean.
      default:
        {
          // S-10: the slot register blends too at face scale
          const dims = smoothVisemeDims(w * 0.75, h * 0.4 * jawX, viseme, visemePrev, w, h, jawX, bigFace);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.ellipse(mx, 15, dims[0], dims[1], 0, 0, Math.PI * 2);
          ctx.fill();
          if (viseme === 'G' && bigFace) {
            ctx.fillStyle = '#FDFCF8';
            ctx.fillRect(mx - w * 0.55, 13.8, w * 1.1, 2.5);
          }
          return;
        }
    }
  }

  // AUDIT-2 / 0.6 (report §10.1, C2): the FOUR-SHAPE mouth (original envelope).
  // two-state system (smile arc | one open ellipse) flapped; these
  // thresholds (0.18 / 0.55 / 0.85) carve the SAME talk envelope into
  // closed / small-open / wide-open / round-O shapes — articulation
  // from data the engine already receives.
  if (talk > 0.85) {
    // the round "O" — peak openness: C1 caps it (width floor 13, aspect
    // 0.85) so even the peak open mouth stays the face's SECOND mass.
    const w = Math.min(wFloor + 1, 7 + (talk - 0.85) * 6);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(mx, 15, w, w * 0.85 * jawX, 0, 0, Math.PI * 2);
    ctx.fill();
    mouthCavity(mx, 15, w, w * 0.85 * jawX);
    ctx.fillStyle = '#FDFCF8';
    ctx.beginPath();
    ctx.ellipse(mx, 15 - w * 0.38 * jawX, w * 0.5, w * 0.18 * jawX, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (talk > 0.55) {
    // wide-open articulate jaw — C1: height formula 5+20Δ → 4.5+9Δ (the
    // peak open mouth drops from ~14 to ~8 rig units). F-14: the successive
    // caps shrank the speech mouth below perception (10-20 screen px on a
    // 90px head) — the wide register lifts to 6+12Δ, still under the
    // second-mass budget, now visibly articulating at every rig.
    const w = Math.max(wFloor, 7.5 + talk * 3);
    const h = (6 + (talk - 0.55) * 12) * jawX;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(mx, 15, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    mouthCavity(mx, 15, w, h);
    ctx.fillStyle = '#FDFCF8';
    ctx.beginPath();
    ctx.ellipse(mx, 15 - h * 0.42, w * 0.55, h * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (talk > 0.18) {
    // small-open — mid-energy speech: a modest rounded opening (F-14: the
    // mid register lifts to 4.2+7.5Δ so ordinary sentences read as speech,
    // not a thin line).
    const w = Math.max(wFloor - 1, 6 + talk * 4);
    const h = (4.2 + talk * 7.5) * jawX;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(mx, 15, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    mouthCavity(mx, 15, w, h);
    ctx.fillStyle = '#FDFCF8';
    ctx.beginPath();
    ctx.ellipse(mx, 15 - h * 0.45, w * 0.55, h * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (smile > 0.05) {
    // FACE FILL — the rest smile is a FILLED crescent now, not a 5px
    // stroke: the mouth is the face's third mass (brows / eyes / mouth)
    // and a thin line was the first thing the feed dissolved.
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-9 + mx, 13);
    ctx.quadraticCurveTo(mx, 14 + smile * 11, 9 + mx, 13);
    ctx.quadraticCurveTo(mx, 16.5 + smile * 3, -9 + mx, 13);
    ctx.closePath();
    ctx.fill();
  } else if (pressed) {
    // U-3 — THE PRESSED LINE: the quote register's mouth. A straight,
    // slightly-set jaw line — the "stating someone else's words" face.
    // Narrower than the crescent and flat: reads as deliberate, not warm.
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-8.5 + mx, 14.2);
    ctx.quadraticCurveTo(mx, 15.4, 8.5 + mx, 14.2);
    ctx.quadraticCurveTo(mx, 16.6, -8.5 + mx, 14.2);
    ctx.closePath();
    ctx.fill();
  } else {
    // C1 FIX — the neutral mouth: the old flat slot read as a downturned
    // line (the "grumpy" rest face, t17m50s). It is now a soft closed
    // smile — one filled crescent with a gentle upturn, the warm default
    // between sentences.
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-8.5 + mx, 13.6);
    ctx.quadraticCurveTo(mx, 16.2, 8.5 + mx, 13.6);
    ctx.quadraticCurveTo(mx, 17.6, -8.5 + mx, 13.6);
    ctx.closePath();
    ctx.fill();
  }
}

// ── AUDIT-2 / 1.1 (report §10.2): LINE BOIL ─────────────────────────────────
// The cheapest "premium ink" upgrade available to a deterministic canvas
// engine: a 3-phase boil clock at 10Hz (one phase every 100ms — animation
// "on threes" at 30fps), every limb endpoint jittered ±0.8px by a hash
// keyed on (joint, phase). Clean vectors read as puppets; boiling ink
// reads as drawn. Scrub-determinism survives because the jitter is a pure
// function of QUANTIZED time.
const BOIL_MS = 100;
let boilT = -1; // set per drawStickmanV2 call; -1 disables (direct taper() calls)
let boilJoint = 0; // per-draw joint counter so each joint boils independently
// P2-6 (100-judge audit, Table 4 — THE MOTION-SCALED BOIL): the audit's
// §5.2 law — "quiet poses boil on threes at the full 4.5px, but statement
// frames and fast gestures drop to on-twos at half amplitude... Type
// should never boil; only ink boils." At 30fps the 10Hz 3-phase boil can
// STROBE at the phone gate (the downsample leaves ~1.4px of wobble —
// flicker reads as compression artifacts). The register now scales:
//   boilFast (set per draw when the figure is mid-gesture-spring, smear
//   > 0.45): ON-TWOS at HALF amplitude — the trail carries the motion,
//   the jitter must not fight it;
//   boilQuiet (statement frames — the director's calm plates): on-twos
//   at half amplitude too (the typography already carries no boil; the
//   figure calm beside it reads composed, not frozen).
let boilFast = false;
/** AUDIT-ROUND-3 (Fix 1 — THE SCALE-AWARE BOIL): the boil register is in
 *  LOCAL rig units, so at the host's rig 2.6 the old 4.5 displaced every
 *  joint endpoint ±11.7px of SCREEN wobble at 10Hz — a shiver the phone
 *  gate reads as compression noise and 1080p reads as a nervous puppet.
 *  boilReset now receives the rig scale and boilOff caps the amplitude
 *  to BOIL_CAP_PX of SCREEN wobble at ANY scale: ±4px at the host, less
 *  per-joint at smaller rigs — alive ink, never a shiver. */
let boilRigScale = 1;
const BOIL_CAP_PX = 4.0;
function boilReset(t: number, fast = false, rigScale = 1): void {
  boilT = t;
  boilJoint = 0;
  boilFast = fast;
  boilRigScale = Math.max(0.5, rigScale);
  // 100-JUDGE AUDIT (Part 8.3): reset the line-texture joint counter too,
  // so each draw call cycles through the 6 variations deterministically.
  lineTexReset();
}
function boilOff(): { dx: number; dy: number } {
  if (boilT < 0) return { dx: 0, dy: 0 };
  // A1 (market review, defect A1 — ONE INK AT EVERY RIG): the old rig < 1.5
  // gate drew clean vectors on every working staging and alive ink only at
  // hero rigs — two art styles in one film, the style changing with camera
  // distance. The gate is RETIRED: the amplitude formula below already caps
  // the wobble in SCREEN space (capPx / rig), so every rig now carries the
  // same alive-ink register — ±2px of screen wobble at the side hosts,
  // ±4-6 at hero. One hand drew every frame.
  // P2-6: quiet = on-threes (3 phases, full amplitude); fast = on-twos
  // (2 phases), half amplitude.
  const mod = boilFast ? 2 : 3;
  const capPx = boilRigScale >= 2 ? 6.0 : BOIL_CAP_PX;
  const amp = (boilFast ? 0.5 : 1) * Math.min(AMP.boilPx, capPx / boilRigScale);
  const phase = Math.floor(boilT / BOIL_MS) % mod;
  const j = boilJoint++;
  // BLUEPRINT Phase 1 (AMP.boilPx): ±0.85 -> ±2.2 px — the drawn-ink
  // wobble must survive the 6x downscale to the 320px feed; at ±0.85 it
  // was 0.22px there, i.e. a clean vector, i.e. a puppet.
  // B14 RE-SPEC (Visual Quality Audit — UNIFORM NOISE, NOT HAND-DRAWN
  // LIFE): the uniform per-joint hash read as render noise — every
  // endpoint wobbled independently, so strokes shimmered instead of
  // wobbling. Hand-drawn ink wobbles as a CURVE: the offset now derives
  // from the STROKE (a limb's two endpoints share one stroke id, 60% of
  // the amplitude travels together) with a ±25% per-endpoint variation
  // (curvature change, not noise). Same clock, same caps — coherent ink.
  const stroke = j >> 1; // a limb's two endpoints share one stroke id
  const sx = (hash01(stroke * 13.71 + phase * 7.7) - 0.5) * amp * 1.2;
  const sy = (hash01(stroke * 29.7 + phase * 11.3 + 5) - 0.5) * amp * 1.2;
  const vx = (hash01(j * 17.31 + phase * 3.1) - 0.5) * amp * 0.5;
  const vy = (hash01(j * 29.7 + phase * 5.9 + 5) - 0.5) * amp * 0.5;
  return { dx: sx + vx, dy: sy + vy };
}

// 100-JUDGE AUDIT (Part 8.3 — HAND-DRAWN LINE TEXTURE). The boil alone is
// uniform — every joint jitters by the same amplitude distribution, so the
// eye reads "rendered" instead of "drawn". Real hand-drawn animation has
// line texture that VARIES: some strokes are heavier, some are lighter,
// some have a flick at the end. The fix: 6 pre-baked stroke-weight
// variations per limb segment, cycled deterministically by (joint, phase).
// Each variation multiplies the limb's w0/wJ/w1 taper widths by a slightly
// different factor (0.92, 0.96, 1.00, 1.04, 1.08, 0.98) so the line weight
// itself varies per frame — the audience reads "a hand drew each frame"
// without knowing why. Pure function of (joint, quantized time).
const LINE_TEX_VARIATIONS = [0.92, 0.96, 1.00, 1.04, 1.08, 0.98];
function lineTexScale(jointIdx: number): number {
  // B14: the width texture keys on the STROKE (jointIdx >> 1) so a whole
  // stroke draws heavier/lighter together — the hand-drawn read the
  // per-endpoint cycle could not produce.
  if (boilT < 0) return 1;
  const phase = Math.floor(boilT / BOIL_MS);
  const idx = ((jointIdx >> 1) * 7 + phase) % LINE_TEX_VARIATIONS.length;
  return LINE_TEX_VARIATIONS[(idx + LINE_TEX_VARIATIONS.length) % LINE_TEX_VARIATIONS.length];
}
let lineTexJoint = 0;
function lineTexReset(): void { lineTexJoint = 0; }
function lineTexNext(): number { return lineTexScale(lineTexJoint++); }

/** THE DRAWN LINE (AUDIT-ROUND-3, Fix 1). The external panel's close-up
 *  verdict on the shipped taper — "every limb is a filled vector polygon...
 *  geometry masquerading as draftsmanship... a shape-built Flash/After
 *  Effects puppet, not an animated drawing" — convicted the construction,
 *  not the tuning: a filled quad with cap arcs renders as clip-art no
 *  matter the widths. Every limb now renders as INK LAID BY A BRUSH: a
 *  curved stroked path (see drawnBone) sampled in short segments, each
 *  segment carrying its own stepped width (the pressure taper), round
 *  caps blending the steps into a smooth drawn line. Canvas stroke
 *  anti-aliasing + the per-frame lineTex width variation = the line
 *  weight varies the way a hand-drawn line's does. */
export function taper(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, ex: number, ey: number,
  w0: number, w1: number, col: string
): void {
  drawnBone(ctx, x, y, ex, ey, w0, w1, col, 0);
}

/** A curved, pressure-tapered bone — ONE continuous shape. PHASE-4
 *  (report §11 Phase 4 — the single stroked path): the bone was sampled as
 *  4 separately-stroked segments with round caps; at every alpha the cap
 *  discs double-painted at the three joints and read as a bead chain, and
 *  the taper stepped 4 times. The bone is now ONE ribbon: the same
 *  quadratic the old code computed (de Casteljau, `bow` unchanged) sampled
 *  at 14 points, offset along the normal by the pressure width —
 *  smooth taper as width along the path — and closed with round brush
 *  ends. One fill call (cheaper than four strokes), one paint everywhere
 *  (uniform alpha — the beads die at every alpha), round-cap AA quality
 *  identical to a stroke. */
function drawnBone(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, ex: number, ey: number,
  w0: number, w1: number, col: string,
  bow: number,
  /** C1 — the garment contour: suit masses carry the film's drawn ivory
   *  line so the navy garment reads on the navy rooms (the torso's own
   *  outline language, extended to the limbs). */
  contourCol?: string,
  contourW = 0
): void {
  const SEG = 14;
  const mx = (x + ex) / 2, my = (y + ey) / 2;
  const dx = ex - x, dy = ey - y;
  const L = Math.hypot(dx, dy) || 1;
  const cx = mx + (-dy / L) * bow, cy = my + (dx / L) * bow;
  // sample the quadratic once: points, tangents, widths
  const qx: number[] = [], qy: number[] = [], tx: number[] = [], ty: number[] = [], ww: number[] = [];
  for (let i = 0; i <= SEG; i++) {
    const k = i / SEG;
    const ax = lerp2(x, cx, k), ay = lerp2(y, cy, k);
    const bx = lerp2(cx, ex, k), by = lerp2(cy, ey, k);
    const px = lerp2(ax, bx, k), py = lerp2(ay, by, k);
    // derivative of the quadratic — the tangent
    const dax = 2 * (cx - x), day = 2 * (cy - y);
    const dbx = 2 * (ex - cx), dby = 2 * (ey - cy);
    const vx = lerp2(dax, dbx, k), vy = lerp2(day, dby, k);
    const vl = Math.hypot(vx, vy) || 1;
    qx.push(px); qy.push(py); tx.push(vx / vl); ty.push(vy / vl);
    ww.push(Math.max(lerp2(w0, w1, k), 0.5));
  }
  ctx.fillStyle = col;
  ctx.beginPath();
  // left offset forward, around the wrist cap, right offset back, around
  // the shoulder cap
  for (let i = 0; i <= SEG; i++) {
    const nx = -ty[i], ny = tx[i], hw = ww[i] / 2;
    const lx = qx[i] + nx * hw, ly = qy[i] + ny * hw;
    if (i === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly);
  }
  const endA = Math.atan2(ty[SEG], tx[SEG]);
  ctx.arc(qx[SEG], qy[SEG], ww[SEG] / 2, endA + Math.PI / 2, endA - Math.PI / 2, true);
  for (let i = SEG; i >= 0; i--) {
    const nx = -ty[i], ny = tx[i], hw = ww[i] / 2;
    ctx.lineTo(qx[i] - nx * hw, qy[i] - ny * hw);
  }
  const startA = Math.atan2(ty[0], tx[0]);
  ctx.arc(x, y, ww[0] / 2, startA - Math.PI / 2, startA + Math.PI / 2, true);
  ctx.closePath();
  ctx.fill();
  // U4d (Counsellor fix pack — ONE LIGHT-SIDE LINE): the ivory garment
  // contour used to stroke the ENTIRE bone path — all-round ivory piping
  // down both jacket sides and both trouser seams (the pyjama-stripe read
  // at hero scale). Premium garments are defined by silhouette + ONE
  // highlight: the contour now draws only on the key-light side (the edge
  // facing screen-right / the upper-right key), at half width, alpha 0.7.
  if (contourCol && contourW > 0) {
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = contourCol;
    ctx.lineWidth = contourW * 0.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= SEG; i++) {
      const nx = -ty[i], ny = tx[i];
      // the light side: the edge facing +screen-x (or the top edge on
      // horizontal bones — the key light sits upper-right)
      const sgn = Math.abs(nx) >= Math.abs(ny) ? (nx >= 0 ? 1 : -1) : (ny >= 0 ? -1 : 1);
      const ex2 = qx[i] + nx * sgn * (ww[i] / 2), ey2 = qy[i] + ny * sgn * (ww[i] / 2);
      if (i === 0) ctx.moveTo(ex2, ey2); else ctx.lineTo(ex2, ey2);
    }
    ctx.stroke();
    ctx.restore();
  }
}

/** Two-bone drawn limb ending in a hand disc. Returns the hand position.
 *  AUDIT-ROUND-3 (Fix 1 — THE DRAWN LIMB): the shipped limb was two
 *  straight filled quads meeting at a hard miter — the close-up judge
 *  read "two tapered quadrilaterals hinged at a kinked elbow with a
 *  hard-cornered bend". Three changes make it a drawn limb:
 *   1. each BONE BOWS — a small quadratic curvature to the OUTSIDE of
 *      the joint's bend (the way drawn limbs curve; straight bones read
 *      as rig rods);
 *   2. the joint carries a KNUCKLE mass — a rounded disc slightly wider
 *      than the line, the elbow/knee anatomy that replaces the miter;
 *   3. the bones render as pressure-tapered stroked ink (drawnBone).
 *  Boil jitter (AUDIT-2 / 1.1) and the `lift` term ride unchanged. */
export function limb2(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,
  aUpper: number, aLower: number,
  lenU: number, lenL: number,
  w0: number, wJ: number, w1: number,
  col: string,
  lift = 0,
  /** AUDIT-ROUND-3 iter-3 (panel: "the knee balls are identical to the
   *  elbow balls, which no joint logic supports"): the knuckle mass
   *  multiplier. Knees carry more mass than elbows — legs call with
   *  1.14, arms with 0.92. */
  jointK = 1,
  /** C1 — the garment contour width (LOCAL units; 0 = no contour). The
   *  suited limbs pass 2.2/scale so the ivory line is screen-constant. */
  contourW = 0
): { ex: number; ey: number } {
  const mx = x + Math.sin(aUpper * D2R) * lenU;
  const my = y + Math.cos(aUpper * D2R) * lenU;
  let ex = mx + Math.sin(aLower * D2R) * lenL;
  let ey = my + Math.cos(aLower * D2R) * lenL - lift;
  const b1 = boilOff();
  const b2 = boilOff();
  const jx = mx + b1.dx, jy = my + b1.dy;
  ex += b2.dx; ey += b2.dy;
  // 100-JUDGE AUDIT (Part 8.3 — HAND-DRAWN LINE TEXTURE): each limb segment
  // picks up a slightly different stroke weight from the 6-variation cycle,
  // so the line itself reads as "drawn by hand" instead of "rendered".
  const t0 = lineTexNext();
  const t1 = lineTexNext();
  // the bow: each bone curves to the OUTSIDE of the joint's bend,
  // proportional to how far the joint actually bends (straight limb =
  // near-zero bow). sin of the turn angle, floored low so a resting limb
  // still carries a whisper of curvature.
  const v1x = jx - x, v1y = jy - y, v2x = ex - jx, v2y = ey - jy;
  const L1 = Math.hypot(v1x, v1y) || 1, L2 = Math.hypot(v2x, v2y) || 1;
  // AUDIT-ROUND-3 iter-2: the bow floor rises 0.15 → 0.25 — a resting
  // limb still carries a whisper of curvature ("still no knee
  // articulation — two straight tapered columns").
  // 100-JUDGE PANEL REPORT (fix A4): the RAW bend (no floor) is kept for
  // the joint-mass gate — a rest-pose limb's near-straight geometry must
  // not carry a knuckle disc.
  const rawBend = Math.min(1, Math.abs((v1x * v2y - v1y * v2x) / (L1 * L2)));
  const bend = Math.min(1, Math.max(0.25, rawBend));
  // C4 FIX (market review §2.1 — THE PIPE-CLEANER READ): the drawn bow
  // gains a floor (1.5) so even near-straight rest limbs carry the drawn
  // curve's life instead of reading as two straight columns.
  // CR-1 (visual review 2026-12 — THE WIRE ELBOW): at full reach rawBend
  // ≈ 0 and the two bones met as a sharp V — "wire, not cloth". The bow
  // floor rises to 2.6 near-straight AND a soft fold crease (below) breaks
  // the joint: cloth folds at the sleeve, wire kinks.
  const BOW = Math.max(2.8 * bend, rawBend < 0.2 ? 2.6 : 1.5);
  const n1x = -v1y / L1, n1y = v1x / L1;
  const side1 = (n1x * v2x + n1y * v2y) < 0 ? 1 : -1;
  const n2x = -v2y / L2, n2y = v2x / L2;
  const side2 = (n2x * v1x + n2y * v1y) < 0 ? 1 : -1;
  // C1: the two main bones carry the garment contour (the spine stroke
  // stays interior — a line inside the cloth, not on its edge)
  const cc = contourW > 0 ? SUIT.contour : undefined;
  drawnBone(ctx, x, y, jx, jy, w0 * t0, wJ * t0, col, side1 * BOW, cc, contourW);
  drawnBone(ctx, jx, jy, ex, ey, wJ * t1, w1 * t1, col, side2 * BOW, cc, contourW);
  // CR-1: the near-straight fold crease — one soft dark arc across the
  // joint, perpendicular to the bone, on the sleeve's compressed side. A
  // drawn cloth fold at the exact poses the film uses most (the point is
  // the character's main verb), instead of the wire V.
  if (rawBend < 0.2 && wJ > 2.5) {
    ctx.save();
    ctx.strokeStyle = rgba(PALETTE.shadow, 0.38);
    ctx.lineWidth = Math.max(1.6, wJ * 0.32);
    ctx.lineCap = 'round';
    const nx3 = -v1y / L1, ny3 = v1x / L1;
    const fold = wJ * 0.62;
    ctx.beginPath();
    ctx.moveTo(jx - nx3 * fold, jy - ny3 * fold);
    ctx.quadraticCurveTo(jx + v1x / L1 * fold * 0.4, jy + v1y / L1 * fold * 0.4, jx + nx3 * fold, jy + ny3 * fold);
    ctx.stroke();
    ctx.restore();
  }
  // AUDIT-ROUND-3 iter-2 — THE INK SPINE: a wide solid limb reads as a
  // flat ribbon no matter how it is constructed ("silhouette-fills
  // pretending to be linework... zero pressure variation"). A second,
  // narrower stroke along the same curved path — offset toward the
  // film's upper-right light, in a lifted tone — gives every limb a
  // visible line-weight interior: the lit side of a drawn cylinder.
  // One light, every limb, always the same side.
  // AUDIT-ROUND-3 iter-3 (panel: "one uniform-width stroke applied like
  // a decal — a true pressure spine TAPERS"): the spine now enters at
  // 55% of the bone's width at the root and feathers to 25% at the
  // extremity — thick where the muscle is, hairline at the wrist/ankle.
  const inner = hexLerp(col, '#FFFFFF', 0.18);
  const ls1 = (n1x * 0.7 + n1y * -0.7 >= 0) ? 1 : -1;
  const ls2 = (n2x * 0.7 + n2y * -0.7 >= 0) ? 1 : -1;
  drawnBone(ctx, x + n1x * ls1 * w0 * t0 * 0.15, y + n1y * ls1 * w0 * t0 * 0.15,
             jx + n1x * ls1 * wJ * t0 * 0.15, jy + n1y * ls1 * wJ * t0 * 0.15,
             w0 * t0 * 0.55, wJ * t0 * 0.32, inner, side1 * BOW * 0.85);
  drawnBone(ctx, jx + n2x * ls2 * wJ * t1 * 0.15, jy + n2y * ls2 * wJ * t1 * 0.15,
             ex + n2x * ls2 * w1 * t1 * 0.15, ey + n2y * ls2 * w1 * t1 * 0.15,
             wJ * t1 * 0.55, w1 * t1 * 0.25, inner, side2 * BOW * 0.85);
  // the knuckle — the joint mass (elbow/knee) that kills the miter read.
  // 100-JUDGE PANEL REPORT (fix A4): the disc draws ONLY on a real bend.
  // PHASE-1 VISUAL AUDIT (report Phase 1 — Joints, frame evidence
  // BEFORE_fix2-joints): the audit's "lumps" verdict — the disc fired on
  // EVERY mid bend (sin 35°) at 0.55×wJ, so ordinary poses carried beads
  // at the elbows. The gate TIGHTENS to sin 45° (0.707 — the bend where a
  // knee/elbow VISUALLY articulates) and the radius SHRINKS 40%
  // (0.55 → 0.33×wJ): a knuckle is a hinge hint, not a pad.
  // C4 FIX (market review §2.1 — INVISIBLE ARTICULATION): the knuckle gate
  // lowers 0.707 → 0.45 so ordinary poses (the gentle bends every rest and
  // presenting pose actually carries) show the elbow/knee hinge, and the
  // disc radius rises 0.33 → 0.42×wJ so the joint reads as anatomy, not as
  // a bump the eye must find.
  if (rawBend > 0.45) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(jx, jy, wJ * 0.42 * jointK, 0, Math.PI * 2);
    ctx.fill();
  }
  // PHASE-1 VISUAL AUDIT (Fix 1 — the WRIST TAPER): the end disc was
  // 0.72×w1 — as wide as the hand mass root, so forearm met hand at full
  // width ("a mitten welded to a tube"). The disc shrinks to a WRIST BALL
  // (0.46×w1): the forearm now visibly narrows before the hand glyph's
  // mass flares past it — the drawn-character wrist every glyph below
  // inherits for free.
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(ex, ey, w1 * 0.46 * t1, 0, Math.PI * 2);
  ctx.fill();
  return { ex, ey };
}

/**
 * PHASE-1 (100-judge report §11 Phase 1 — ONE HAND LANGUAGE).
 *
 * The hand vocabulary is exactly three glyphs at EVERY scale:
 *   MITTEN — rounded palm mass (+30% thickened) + thumb lobe; the film's
 *            single resting and presenting hand;
 *   POINT  — the mitten with one extended index finger; pointR/pointL
 *            poses and every contact-verb scene (the 'palm' override
 *            maps here — touch/bracket = point);
 *   FIST/COUNT — the closed mass with N fingers rooted deep in the mass.
 * The four-finger splay fan (the panel's "claw") and the fan/mitten tier
 * split are retired — `rigScale` no longer picks a tier and is kept only
 * for call-site compatibility.
 */
// 100-JUDGE PANEL / Phase 1 — HAND VOCABULARY: 'point' joins the glyph
// set (the contact/pointing hand); 'palm' survives as a call-site alias
// that maps to it.
// 100-JUDGE VISUAL AUDIT (Phase 1 — HANDS TO FIVE GLYPHS): 'open' (the
// fingers-separated open palm) and 'pinch' (the "let me show you exactly
// this" hand) join the vocabulary. The tier rule below retires the bare
// mitten at hero scales: rig ≥ 2 renders resting/presenting hands OPEN
// and the count-one gesture as the PINCH — the close-up hand finally has
// fingers; the feed keeps the readable mitten.
type HandMode = 'fist' | 'grip' | 'count1' | 'count2' | 'count3' | 'palm' | 'point' | 'open' | 'pinch' | 'thumb' | undefined;

/** The v2 rig's leg-bone lengths (LOCAL units) — exported for scene-level
 *  perch staging (the A-4 thigh wedges solve the pose's own knee with the
 *  same geometry the renderer uses, so the shin bones leave the thigh mass
 *  exactly at the joint). */
export const LEG_GEOMETRY = { u: 50, l: 46 } as const;

/** roundRect as a SUBPATH of the CURRENT path — identical geometry to
 *  theme.roundRect (same arcTo corner sequence, same <10px rect fallback)
 *  but WITHOUT the internal beginPath. PHASE-1 VISUAL AUDIT (Fix 1): the
 *  pre-inked hand glyphs are multi-part masses (palm + separated finger
 *  bars) unioned in ONE nonzero-winding fill; the theme helper's internal
 *  beginPath wiped the palm subpath, leaving only the last bar on the
 *  path — the hands drew as bare fingers. */
function rrSub(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
): void {
  if (w < 10 || h < 10) {
    ctx.rect(x, y, w, h);
    ctx.closePath();
    return;
  }
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr); // top-right corner
  ctx.arcTo(x + w, y + h, x, y + h, rr); // bottom-right corner
  ctx.arcTo(x, y + h, x, y, rr);         // bottom-left corner
  ctx.arcTo(x, y, x + w, y, rr);         // top-left corner
  ctx.closePath();
}

// exported for tools/pose-sheet.mjs — the character model-sheet renderer
export function handGlyph(
  ctx: CanvasRenderingContext2D,
  x: number, y: number,          // hand position from limb2()
  forearmAngle: number,          // the pose's lower-arm angle, degrees
  s: number, col: string,        // glyph size unit (16 near / 12 far at the call sites)
  rigScale = 1,                  // P1-2 r3: the figure's rig scale — picks the glyph tier
  mode: HandMode = undefined,    // P1-2: explicit glyph override (fist / countN)
  grip = 1                       // PANEL ACCEPTANCE (audit FIX 5): the re-grip flex
                                 // 0.84..1.16 — finger splay breathes on a slow clock
): void {
  const a = forearmAngle * D2R;
  // CD-2 (visual review 2026-12 — THE IVORY GLOVE TONE): the hands drew in
  // the same near-white as the shirt — the figure's brightest masses after
  // the face, reading as "pure white balls". Every glyph's fill drops one
  // ivory step (a warm drawn-skin tone) at rigs where the hand is large
  // enough for the tone to read; the feed keeps the brighter register.
  if (typeof col === 'string' && col !== 'transparent') {
    col = rigScale >= 1.4 ? mixHexLocal(col, '#CFC4AC', 0.32) : mixHexLocal(col, '#CFC4AC', 0.16);
  }
  // U4c (Counsellor fix pack — THE HERO HAND STOPS BEING AN OVEN GLOVE):
  // the hand glyph's mass ran ~1.5× the head's eye spacing at rig 2.0+ —
  // the audit's "white mitten reads as an oven glove". The whole glyph
  // scales ×0.82 at hero rigs (the report's own number); the screen-space
  // floors below keep every fingertip readable.
  if (rigScale >= 2.0) s *= 0.82;
  // R-2 (market-standard visual audit — THE HAND THAT POINTS, fixes A-2):
  // the mitten/cuff/palm masses were the BRIGHTEST body mass and out-massed
  // the mouth at every rig below hero (the feed's white paddles). Every
  // glyph mass now rides HAND_V3.mittenR (0.72 of the glyph unit) — the
  // hand drops under the mouth's mass and the face-first hierarchy
  // returns. The point finger's reach/width constants are compensated
  // (÷0.72) below so the finger keeps its absolute size while the palm
  // shrinks around it: the point READS as a point at 160px.
  s *= HAND_V3.mittenR;
  // FP0 (Verdict P0 — SCREEN-SPACE HAND FLOORS): hands were sized in fixed
  // local units, so at side-host rigs the palm was ~11px and the index tip
  // dissolved to a nub — the film's entire contact vocabulary was invisible
  // at exactly the scales where contact verbs fire. The glyph unit now
  // clamps to a screen-space palm floor (>= 12px at 1080p), and the point
  // glyph's fingertip carries its own floor below (>= 12px at 1080p = 2px
  // at the 320 twin for contact verbs).
  // B2 RE-SPEC (Visual Quality Audit §3.1 — WITHERED HANDS): the 13px floor
  // still shipped nub hands on the re-specified ink limbs — a hand must
  // read as a HAND at every staging, so the palm floor rises to 20px
  // screen space (the smallest hand a cold viewer names as a hand on a
  // 1080p frame) and the point glyph's fingertip floor rises to 14px.
  // A3 FIX (100-JUDGE PANEL REPORT §2.1 — HAND VOCABULARY COLLAPSE): the
  // 20px floor still shipped stick-tip hands at the 1.1-1.5 stagings where
  // the contact verbs fire. The palm floor rises to 24px screen space and
  // the fingertip to 16px (below) — the smallest hand that reads as a
  // hand WITH a gesture at a side rig, per the report's own floors.
  // R-2 compensation: the glyph mass scale (0.72) shrinks the drawn palm,
  // so the unit floor rises 24 → 26 to keep the drawn palm at the panel's
  // readable band (0.84·26·0.72 ≈ 15.7px at side rigs).
  // U4 (visual review 2026-12 — THE RESTING HAND, flaw CD-2): the 26px
  // screen-space floor applied to EVERY hand state — the at-rest open hand
  // drew as a large cream oval at hip level ("a blob, not a hand" — the
  // figure's second-brightest mass idle). The floor now routes through
  // idleHandScale (upgrade-v2.ts — the review's own helper): contact verbs
  // (point / press / count / fist / grip / pinch) keep the readable floor,
  // the RESTING open hand tapers by rig band (×0.90 at side rigs, ×0.82 at
  // 1.5+, ×0.74 at hero, 12px floor) so the idle hand stops out-massing the
  // mouth.
  {
    const RAW = mode; // the pre-alias mode decides the verb class
    const contactVerb = RAW === 'point' || RAW === 'palm' || RAW === 'fist' || RAW === 'grip'
      || RAW === 'count1' || RAW === 'count2' || RAW === 'count3' || RAW === 'pinch';
    s = Math.max(s, idleHandScale(rigScale, RAW === 'palm' ? 'point' : RAW === 'pinch' ? 'point' : RAW as 'open' | 'point' | 'press' | 'count' | 'fist' | undefined, contactVerb));
  }
  // P1-2 (100-judge audit, Table 3 — HANDS): the FIST + COUNT glyphs.
  // "Featureless mitts in every pose" / "a withered claw" — and the
  // count poses had nothing to count WITH. The fist: a rounded mass + a
  // thumb bar; countN: the same fist with N fingers extended — a hand
  // that literally counts, at any scale.
  // PHASE-1 (100-judge report §11 Phase 1 — ONE HAND LANGUAGE): the
  // presenting override is RETIRED with the splay fan — an unadorned hand
  // at ANY scale is the MITTEN (resting and presenting alike), and the
  // contact override ('palm' = touch/bracket) joins the POINT glyph: a
  // mitten with one extended index finger lands the touch and names the
  // direction. The vocabulary is exactly three glyphs: mitten, point,
  // fist/count.
  if (mode === 'palm') {
    mode = 'point';
  }
  // PHASE-1 VISUAL AUDIT (report Phase 1 — Hands): 'grip' joins as the
  // canonical closed-contact glyph name ('fist' survives as its alias) —
  // the poses say grip because the hand GRIPS an object.
  // P1 U2 (HANDS THAT CAN ACT — the hold-card read): the grip mapped
  // straight to the FIST — zero fingers on every held-card/coin-stack
  // frame, exactly the blob the audit convicts. The grip renders the
  // OPEN four-finger hand (the fingers wrap the held edge) at hero rigs;
  // below, the fist mass holds (the feed twin).
  // C4 REWORK (Market-Standard Visual Audit — ONE READABLE HAND PER
  // BAND): the tier boundaries kept trading one failure mode for another
  // (the club at hero, the fork at working rigs, the dissolving fan on
  // held objects). The bands are now LOCKED to where each glyph actually
  // reads: open ≥ 1.5 (four fingers with real gaps), the pre-inked fist
  // 1.0–1.5, the clean mitten below 1.0. A held object gets fingers only
  // where fingers survive the rig.
  if (mode === 'grip') {
    mode = rigScale >= 1.5 ? 'open' : 'fist';
  }
  // 100-JUDGE VISUAL AUDIT (Phase 1 — HANDS TO FIVE GLYPHS): the hero-tier
  // swap. At rig ≥ 2 (the editorial and reaction stagings — the frames the
  // panel studies) the bare mitten retires: a resting/presenting hand
  // renders OPEN (fingers separated at close-up scale), and the count-one
  // gesture renders as the PINCH — the thumb-and-index "exactly this" hand.
  // Below rig 2 the feed-scale vocabulary is unchanged (mitten/count read
  // at 320px; fingers would dissolve to noise).
  // B2 RE-SPEC (Visual Quality Audit §3.1): the open four-finger hand is
  // the DEFAULT resting hand from rig 1.4 up — one hand language on every
  // staging a viewer can see a face at, not just the hero frames; below
  // 1.4 the mitten holds (fingers dissolve to noise at feed scale).
  // C4 REWORK (continues): the default resting/presenting hand runs the
  // same locked bands — open ≥ 1.5, mitten below. One readable hand at
  // every scale band; the fork band is retired with the tiers that made it.
  if (!mode && rigScale >= 1.5) {
    mode = 'open';
  }
  if (mode === 'count1' && rigScale >= 1.5) {
    mode = 'pinch';
  }
  if (mode === 'fist' || mode === 'count1' || mode === 'count2' || mode === 'count3') {
    const n = mode === 'fist' ? 0 : Number(mode.slice(5));
    // A2 (100-JUDGE PANEL REPORT): ONE filled path — the fist mass and the
    // N extended fingers are subpaths of a single beginPath/fill (nonzero
    // winding), rooted INSIDE the mass so the union silhouette is one hand
    // (the old per-stroke tapers read as disconnected splat legs).
    // PHASE-5 FIX (D-09 — THE LEMON HANDS): the fillStyle was set INSIDE
    // the save/translate/rotate block and the fill() ran AFTER restore() —
    // restore pops fillStyle back to whatever the caller last filled with
    // (the #A8851B rolled sleeve, the scarf's gold, gold numerals), so
    // every fist at a contact/point call site rendered in that leftover
    // gold: the panel's "cast hands read as blobs/lemon at 1080p". The
    // fill now happens AFTER restore with col set explicitly — hands are
    // ink, the documented PHASE-1 language.
    ctx.save();
    ctx.translate(x + Math.sin(a) * s * 0.1, y + Math.cos(a) * s * 0.1);
    ctx.rotate(a);
    ctx.beginPath();
    // PHASE-1 VISUAL AUDIT (Fix 1 — THE PRE-INKED GRIP): the capsule ran
    // the FULL hand (-0.4s..+0.4s) with two unioned scallops — a mitten
    // with lumps. The mass now stops at the palm (+0.14s) and the FOUR
    // fingers wrap as SEPARATE rounded bars rooted in it, real gaps
    // between them: the drawn-character grip the report prescribes
    // ("pre-inked glyphs drawn with finger breaks"), reading at close-up;
    // below rig 1.25 the plain mass silhouette holds (feed).
    roundRect(ctx, -s * 0.42, -s * 0.34, s * 0.56, s * 0.7, s * 0.26);
    // the wrapped thumb — a capsule ACROSS the lower mass (the folded
    // thumb over the fingers), one subpath of the fist's own fill. It
    // OVERLAPS the mass (union, no gaps), so it stays under the U-4
    // one-language law — only the finger BARS carried see-through gaps.
    rrSub(ctx, -s * 0.34, s * 0.08, s * 0.62, s * 0.26, s * 0.13);
    ctx.restore();
    // the N extended fingers — PHASE-1: roots buried DEEP in the fist mass
    // (0.30s → 0.14s along the axis, base width 0.30s → 0.34s) so the
    // fingers leave the mass as one webbed bundle — never as separate
    // splinters; the ±0.34 rad splay still breathes with the re-grip clock
    for (let f = 0; f < n; f++) {
      const off = (f - (n - 1) / 2) * 0.34 * grip;
      const fa = a + off;
      const bx = x + Math.sin(a) * s * 0.14, by = y + Math.cos(a) * s * 0.14;
      const ex = x + Math.sin(fa) * s * 1.04, ey = y + Math.cos(fa) * s * 1.04;
      const px2 = Math.sin(fa + Math.PI / 2), py2 = Math.cos(fa + Math.PI / 2);
      const w0 = s * 0.34, w1 = s * 0.15, dx = Math.sin(fa), dy = Math.cos(fa);
      ctx.moveTo(bx - px2 * w0 / 2, by - py2 * w0 / 2);
      ctx.lineTo(ex - px2 * w1 / 2, ey - py2 * w1 / 2);
      ctx.quadraticCurveTo(ex + dx * w1 * 0.7, ey + dy * w1 * 0.7, ex + px2 * w1 / 2, ey + py2 * w1 / 2);
      ctx.lineTo(bx + px2 * w0 / 2, by + py2 * w0 / 2);
      ctx.closePath();
    }
    ctx.fillStyle = col; // AFTER restore — the fix that un-lemons the hand
    ctx.fill();
    // U-4 (fix-run 2026-12 — ONE HAND, ONE LANGUAGE): the close-scale grip
    // retired its see-through finger BARS — four ivory slats with dark
    // room showing in the gaps read as a RAKE / a near-black claw (CD-3's
    // conviction on the model sheet: "the grip looks like a rake"). The
    // grip is now the ONE hand at every scale: the ivory glove mass with
    // the film's INK CREASE language drawn between the fingers — the same
    // pre-inked-break read, carried by drawn lines instead of holes.
    if (rigScale >= 1.25) {
      ctx.save();
      ctx.translate(x + Math.sin(a) * s * 0.1, y + Math.cos(a) * s * 0.1);
      ctx.rotate(a);
      ctx.strokeStyle = FACE_INK;
      ctx.lineWidth = Math.max(1.1, s * 0.085);
      ctx.lineCap = 'round';
      for (const fy of [-0.235, -0.02, 0.195]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.02, fy * s);
        ctx.lineTo(s * 0.42, fy * s);
        ctx.stroke();
      }
      ctx.restore();
    }
    return;
  }
  // A mitten with a single extended index finger: the film's ONE contact
  // and pointing hand. pointR/pointL poses and every contact-verb scene
  // (pie bracket, wall brace, pump point — they all pass the 'palm'
  // override, mapped to 'point' above) land here. The finger continues
  // the forearm's axis, rooted DEEP inside the mass, and the thickened
  // mitten mass + thumb lobe carry the hand's volume behind it. The read
  // is touch + direction; the splayed claw is retired.
  if (mode === 'point') {
    // CD-2 (review round 2): the POINT hand carries the same knuckle
    // crease pair — the contact hand was a smooth mass at the 1.7 rig
    // (the panel's "no knuckle line" catch fired on the film's main verb).
    {
      const cr = s * 0.16;
      ctx.strokeStyle = FACE_INK;
      ctx.lineWidth = Math.max(1.9, cr);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(
        x + Math.sin(a) * s * 0.40, y + Math.cos(a) * s * 0.40,
        s * 0.24, s * 0.46, a, Math.PI * 0.66, Math.PI * 1.34
      );
      ctx.stroke();
    }
    // U-7: the pointing glyph lengthens the index line AND carries the same
    // wrist break — the sleeve must never flow into the hand at close-up
    // rigs (the audit's "no wrist break" mitten tell on the point variant).
    // R-2: the reach/width constants are compensated for the 0.72 mass
    // scale (÷0.72) so the finger keeps the pack's absolute geometry —
    // extension ≥ 1.05 glyph units at 0.34-unit width, collinear with the
    // shoulder→anchor axis armIk already solved.
    // RUBRIC ITERATION (panel pass 1): the 10-15px SCREEN floors made the
    // finger FATTER than the shrunk palm (a tube, not a finger). The finger
    // now tapers from the pack's pointW of the glyph unit with thin floors —
    // the arm's direction carries the feed read; the taper carries the close read.
    const tipW = Math.max(s * 0.20, 3.5);
    const distW = Math.max(s * 0.30, 5);
    const proxW = Math.max(s * 0.44, 7.5);
    const knX = x + Math.sin(a) * s * 1.11, knY = y + Math.cos(a) * s * 1.11;
    const tiX = x + Math.sin(a) * s * 2.06, tiY = y + Math.cos(a) * s * 2.06;
    taper(ctx, x + Math.sin(a) * s * 0.06, y + Math.cos(a) * s * 0.06,
      knX, knY, proxW, distW, col); // proximal phalanx
    taper(ctx, knX, knY, tiX, tiY, distW, tipW, col); // distal phalanx
    ctx.fillStyle = col; // the knuckle — the joint the eye reads as a finger
    ctx.beginPath();
    ctx.arc(knX, knY, s * 0.185, 0, Math.PI * 2);
    ctx.fill();
    // the palm mass — stops at the index root; the folded pair leave it
    // as SEPARATE bars with real gaps (the pre-inked finger breaks)
    ctx.save();
    ctx.translate(x + Math.sin(a) * s * 0.36, y + Math.cos(a) * s * 0.36);
    ctx.rotate(a);
    ctx.beginPath();
    roundRect(ctx, -s * 0.62, -s * 0.44, s * 0.84, s * 0.9, s * 0.4);
    ctx.restore();
    // the thumb lobe — a rounded bump on the wrist side, ONE subpath of
    // the mass's own path (PHASE-5 D-09: the stale beginPath here used to
    // wipe the palm mass before its fill — the point hand drew as a bare
    // finger + floating lobe; the mass path now survives to the fill)
    {
      const fa = a + 1.05;
      const bx = x + Math.sin(a) * s * 0.36, by = y + Math.cos(a) * s * 0.36;
      const ex = x + Math.sin(fa) * s * 0.78, ey = y + Math.cos(fa) * s * 0.78;
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(ex + Math.sin(a) * s * 0.18, ey + Math.cos(a) * s * 0.18, ex, ey);
      ctx.quadraticCurveTo(
        x + Math.sin(a) * s * 0.28 + Math.sin(a + Math.PI / 2) * s * 0.32,
        y + Math.cos(a) * s * 0.28 + Math.cos(a + Math.PI / 2) * s * 0.32,
        bx, by
      );
      ctx.closePath();
    }
    ctx.fillStyle = col; // AFTER restore — the fix that un-lemons the hand
    ctx.fill();
    // U-4: the pointing palm's folded pair — ink creases, not see-through
    // bars (the same one-language law as the grip above).
    if (rigScale >= 1.25) {
      ctx.save();
      ctx.translate(x + Math.sin(a) * s * 0.36, y + Math.cos(a) * s * 0.36);
      ctx.rotate(a);
      ctx.strokeStyle = FACE_INK;
      ctx.lineWidth = Math.max(1.0, s * 0.08);
      ctx.lineCap = 'round';
      for (const fy of [-0.24, -0.06]) {
        ctx.beginPath();
        ctx.moveTo(s * 0.06, fy * s);
        ctx.lineTo(s * 0.42, fy * s);
        ctx.stroke();
      }
      ctx.restore();
    }
    // R-2 (creaseEverywhere): the palm/index junction's ink crease — the
    // drawn-anatomy line the open hand ships — now draws on the pointing
    // hand at EVERY scale (the pack drops the big-rig gate).
    {
      const cs = Math.max(1.2, s * 0.11);
      ctx.strokeStyle = FACE_INK;
      ctx.lineWidth = cs;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + Math.sin(a) * s * 0.86 + Math.sin(a + Math.PI / 2) * s * 0.30,
                 y + Math.cos(a) * s * 0.86 + Math.cos(a + Math.PI / 2) * s * 0.30);
      ctx.lineTo(x + Math.sin(a) * s * 0.86 - Math.sin(a + Math.PI / 2) * s * 0.30,
                 y + Math.cos(a) * s * 0.86 - Math.cos(a + Math.PI / 2) * s * 0.30);
      ctx.stroke();
    }
    // U-7: the wrist break on the pointing hand — RETIRED (U5 final: the
    // transverse ivory stroke read as the second bar of the dumbbell pair;
    // the seated cuff carries the separation).
    void rigScale;
    return;
  }
  // ── 100-JUDGE VISUAL AUDIT (Phase 1) — THE OPEN PALM ──
  // Five glyphs now: mitten, point, fist/count, OPEN, PINCH. The open palm
  // is the hero-scale resting/presenting hand: a palm wedge whose FOUR
  // fingers leave the mass as separated taper strokes (roots buried in the
  // wedge, tips fanned on the re-grip clock) plus the thumb lobe. At rig ≥ 2
  // the hand is ~44px on a 1080p frame — 5px fingers survive the transcode;
  // the splay reads as a hand, not a paddle.
  if (mode === 'open') {
    // U-7 (Market-Standard Visual Audit — THE HERO HAND STOPS BEING A
    // BALLOON): above rig 1.5 the open hand draws as TWO MASSES (palm +
    // index extension) with a visible WRIST PINCH — the wrist break that
    // separates the hand from the sleeve mass. The old single wedge's
    // fingers emerged only 0.28hs past the palm edge, so at hero rigs the
    // hand read as a large white mitten ball (the classic cheap-whiteboard
    // tell) that out-massed the shoes and competed with the face. Below
    // 1.5 the proven four-finger band holds (feed scale).
    if (rigScale >= 1.5) {
      // the glyph unit rides s (the caller's 15/16 units, hero-scaled ×0.82)
      // — NOT the 24px palm floor: flooring the unit here doubled the drawn
      // mass at hero rigs (a 110px two-lobed cloud out-massing the shoe).
      // The report's r*0.78 / r*0.95 proportions ride r = s directly; the
      // screen-space floors live in the four-finger band below (rigs < 1.5
      // keep the old behavior; contact calls pass s=19 already floored).
      const r2 = s;
      // the palm mass
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(a) * r2 * 0.12, y + Math.cos(a) * r2 * 0.12,
        r2 * 0.78, r2 * 0.95, a, 0, Math.PI * 2);
      ctx.fill();
      // the index extension — the second mass that reads as a HAND, not a
      // balloon (collinear with the forearm axis)
      ctx.beginPath();
      ctx.ellipse(x + Math.sin(a) * r2 * 0.92, y + Math.cos(a) * r2 * 0.92,
        r2 * 0.30, r2 * 0.62, a, 0, Math.PI * 2);
      ctx.fill();
      // the MASS SEPARATION — a DRAWN INK CREASE at the palm/index junction
      // (the film's own line language: ink lines carry the face's features
      // on the same ivory skin). destination-out notches exposed the noisy
      // film grain and read as dirt; a drawn crease reads as anatomy at
      // every arm angle.
      ctx.strokeStyle = FACE_INK;
      // CD-2 (review round): the crease weight rises — the panel measured no visible knuckle line at the 1.7 rig.
      ctx.lineWidth = Math.max(1.9, r2 * 0.16);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(
        x + Math.sin(a) * r2 * 0.86, y + Math.cos(a) * r2 * 0.86,
        r2 * 0.30, r2 * 0.62, a, Math.PI * 0.62, Math.PI * 1.38
      );
      ctx.stroke();
      // CD-2 — THE KNUCKLE READ: a second short crease pair across the
      // palm mass (the finger bases) so the hero hand reads as a drawn
      // hand, not an egg — the critique's "no knuckle line".
      ctx.beginPath();
      ctx.ellipse(
        x + Math.sin(a) * r2 * 0.44, y + Math.cos(a) * r2 * 0.44,
        r2 * 0.26, r2 * 0.5, a, Math.PI * 0.66, Math.PI * 1.34
      );
      ctx.stroke();
      // the thumb lobe — keeps the hand's asymmetry (one subpath, same ink)
      taper(ctx, x + Math.sin(a) * r2 * 0.14, y + Math.cos(a) * r2 * 0.14,
        x + Math.sin(a + 1.1) * r2 * 0.72, y + Math.cos(a + 1.1) * r2 * 0.72,
        r2 * 0.26, r2 * 0.14, col);
      // THE WRIST PINCH — separates hand from sleeve mass (the tailor's
      // break the premium read expects); SUIT.contour ink, screen-floored
      // width so the break survives the transcode
      ctx.strokeStyle = SUIT.contour; ctx.lineWidth = Math.max(2, 3 * rigScale * 0.4);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - Math.sin(a) * r2 * 1.15, y - Math.cos(a) * r2 * 1.15);
      ctx.lineTo(x - Math.sin(a) * r2 * 1.5, y - Math.cos(a) * r2 * 1.5);
      ctx.stroke();
      return;
    }
    const fa = a;
    const pxn = Math.sin(fa + Math.PI / 2), pyn = Math.cos(fa + Math.PI / 2);
    // the palm wedge — slightly longer than the mitten mass, the fingers'
    // shared root (one subpath of the same filled path)
    // B2 RE-SPEC (Visual Quality Audit — the palm that never was): the
    // wedge path was built inside save/translate/rotate and then DISCARDED
    // by the fingers' own beginPath — the open hand rendered as four
    // floating finger strokes with a hole where the palm belongs (the
    // detached-ring read at side rigs). The wedge now FILLS in its own
    // transform, before the fingers layer over it.
    // P1 U2 (Visual Quality Audit §4.1 — HANDS THAT CAN ACT): the palm is
    // floored at 20 SCREEN px and the fingers clamp to the 5–7px band —
    // the audit's own numbers. The old math (s*1.04 wide, w0 floored at
    // 7/rigScale) gave a 18.7px palm and 4.7px fingers at rig 1.5 —
    // under every floor the audit set, so working hands read as blobs.
    // The whole glyph lifts to the palm floor so the hand stays
    // proportionate (lengths ride the same unit).
    // A3 FIX (100-JUDGE PANEL REPORT §2.1): the open-hand palm lifts to the
    // 24px floor (riding the same screen-space floor as the palm glyph) —
    // proportionate at every staging.
    const hs = Math.max(s, 24 / 1.04);
    ctx.save();
    ctx.translate(x + Math.sin(fa) * hs * 0.30, y + Math.cos(fa) * hs * 0.30);
    ctx.rotate(fa);
    ctx.fillStyle = col;
    ctx.beginPath();
    roundRect(ctx, -hs * 0.52, -hs * 0.40, hs * 1.04, hs * 0.82, hs * 0.32);
    ctx.fill();
    ctx.restore();
    // four separated fingers — the count glyph's PROVEN finger path (roots
    // buried in the wedge, quadratic-capped tips, fan ±0.30 rad breathing
    // with the re-grip clock); drawn as ONE path so the union silhouette
    // stays a single hand at every angle
    ctx.beginPath();
    // A3 FIX (100-JUDGE PANEL REPORT §2.1 — THE FORK READ): the C4 rework
    // retires the fork band at its root — the open hand fires only ≥ 1.5,
    // where four fingers carry real width and real gaps. The count is a
    // constant 4 with the spread widened (0.20 → 0.23 rad) so the fan
    // reads as fingers, never as a dissolving fork.
    const fingerN = 4;
    for (let f = 0; f < fingerN; f++) {
      const off = (f - (fingerN - 1) / 2) * 0.23 * grip;
      const ffa = fa + off;
      const bx = x + Math.sin(fa) * hs * 0.48 + pxn * off * hs * 1.1;
      const by = y + Math.cos(fa) * hs * 0.48 + pyn * off * hs * 1.1;
      const ex = x + Math.sin(ffa) * hs * 1.10, ey = y + Math.cos(ffa) * hs * 1.10;
      const px2 = Math.sin(ffa + Math.PI / 2), py2 = Math.cos(ffa + Math.PI / 2);
      const w0 = Math.min(7.5, Math.max(hs * 0.20, 5.5)), w1 = Math.min(4.8, Math.max(hs * 0.14, 3.6)), dx2 = Math.sin(ffa), dy2 = Math.cos(ffa);
      ctx.moveTo(bx - px2 * w0, by - py2 * w0);
      ctx.lineTo(ex - px2 * w1, ey - py2 * w1);
      ctx.quadraticCurveTo(ex + dx2 * w1 * 0.9, ey + dy2 * w1 * 0.9, ex + px2 * w1, ey + py2 * w1);
      ctx.lineTo(bx + px2 * w0, by + py2 * w0);
      ctx.closePath();
    }
    ctx.fillStyle = col;
    ctx.fill();
    // the thumb lobe — the mitten's own grammar, one bump on the wrist side
    taper(ctx, x + Math.sin(fa) * hs * 0.14, y + Math.cos(fa) * hs * 0.14,
      x + Math.sin(fa + 1.1) * hs * 0.72, y + Math.cos(fa + 1.1) * hs * 0.72,
      hs * 0.26, hs * 0.14, col);
    return;
  }
  // ── THE PINCH  // ── THE PINCH — "let me show you exactly this" ──
  // The hero-scale count-one gesture: index curls forward to meet the
  // thumb tip (the teardrop loop at the tips reads as the precise hold),
  // the remaining three fingers stay folded (knuckle scallops), the mass
  // carries the volume. The gesture a presenter makes ON a detail.
  if (mode === 'pinch') {
    const fa = a;
    // the folded mass — stops at the palm; the three folded fingers leave
    // it as separate bars with gaps (the pre-inked breaks)
    // B2 RE-SPEC (Visual Quality Audit — the same discarded-path bug the
    // wedge had): the mass path was built inside save/translate/rotate and
    // then DISCARDED by the restore — the pinch rendered as a bare curled
    // index + the stroked loop ("the detached-ring read"). The mass now
    // FILLS in its own transform, under the index curl.
    ctx.save();
    ctx.translate(x + Math.sin(fa) * s * 0.08, y + Math.cos(fa) * s * 0.08);
    ctx.rotate(fa);
    ctx.fillStyle = col;
    ctx.beginPath();
    roundRect(ctx, -s * 0.4, -s * 0.34, s * 0.62, s * 0.7, s * 0.26);
    ctx.fill();
    // U-4: the folded trio — ink creases (the rake read dies here too).
    if (rigScale >= 1.25) {
      ctx.strokeStyle = FACE_INK;
      ctx.lineWidth = Math.max(1.0, s * 0.08);
      ctx.lineCap = 'round';
      for (const fy of [-0.14, 0.06]) {
        ctx.beginPath();
        ctx.moveTo(s * 0.04, fy * s);
        ctx.lineTo(s * 0.38, fy * s);
        ctx.stroke();
      }
    }
    ctx.restore();
    // the index — curls from the mass to the pinch point (1.0s out)
    taper(ctx, x + Math.sin(fa) * s * 0.18, y + Math.cos(fa) * s * 0.18,
      x + Math.sin(fa) * s * 0.86, y + Math.cos(fa) * s * 0.86,
      s * 0.22, s * 0.13, col);
    // the pinch loop — the thumb meets the index tip: a small ring, the
    // held-nothing circle that reads "this exact thing" at close-up
    const tx = x + Math.sin(fa) * s * 0.98, ty = y + Math.cos(fa) * s * 0.98;
    ctx.strokeStyle = col;
    ctx.lineWidth = s * 0.13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(tx, ty, s * 0.16, s * 0.19, fa, 0, Math.PI * 2);
    ctx.stroke();
    // (the folded finger bars live in the mass path above — the old
    // knuckle-dot pair retired with the pre-inked break rebuild)
    return;
  }
  // ── A-7 (market-standard visual audit) — THE THUMBS-UP ──
  // The farewell gesture shipped the open-palm glyph — a raised white
  // mitten that read as a WAVE at hero scale (Sheet D, endScreen crop).
  // The thumbs-up is its own glyph: a closed fist mass + ONE upward thumb
  // capsule with a crease at the base — the "confirmed" read the last
  // frame of the film owes the subscriber. The thumb points OPPOSITE the
  // forearm's roll axis (a - 1.15 rad) so a raised forearm shows it UP.
  if (mode === 'thumb') {
    ctx.save();
    ctx.translate(x + Math.sin(a) * s * 0.1, y + Math.cos(a) * s * 0.1);
    ctx.rotate(a);
    ctx.beginPath();
    // the fist mass — the count glyph's proven capsule
    roundRect(ctx, -s * 0.42, -s * 0.34, s * 0.56, s * 0.7, s * 0.26);
    if (rigScale >= 1.25) {
      for (const fy of [-0.33, -0.115, 0.10, 0.315]) {
        rrSub(ctx, s * 0.05, fy * s, s * 0.44, Math.max(s * 0.115, 4.5), s * 0.05);
      }
    }
    ctx.restore();
    ctx.fillStyle = col; // AFTER restore — the fix that un-lemons the hand
    ctx.fill();
    // the raised thumb — its own capsule, ~90° off the fist's roll axis,
    // rooted at the fist's edge with a real slit (the separated-thumb
    // anatomy the mitten's grammar already ships). Drawn AFTER the fist's
    // fill (taper() begins its own path, which would wipe the fist's).
    const ta = a - 1.15;
    const bx = x + Math.sin(a) * s * 0.16 + Math.sin(a + Math.PI / 2) * s * 0.28;
    const by = y + Math.cos(a) * s * 0.16 + Math.cos(a + Math.PI / 2) * s * 0.28;
    taper(ctx, bx, by,
      bx + Math.sin(ta) * s * 0.62, by + Math.cos(ta) * s * 0.62,
      s * 0.26, s * 0.17, col);
    // the thumb-base crease — the one ink line that says THUMB, at every scale
    ctx.strokeStyle = FACE_INK;
    ctx.lineWidth = Math.max(1.2, s * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + Math.sin(ta + Math.PI / 2) * s * 0.20, by + Math.cos(ta + Math.PI / 2) * s * 0.20);
    ctx.lineTo(bx - Math.sin(ta + Math.PI / 2) * s * 0.20, by - Math.cos(ta + Math.PI / 2) * s * 0.20);
    ctx.stroke();
    // the wrist break — RETIRED (U5 final, panel pass 2): the transverse
    // ivory stroke behind the thumb read as the dumbbell's second bar.
    return;
  }
  // ── THE MITTEN — the film's single resting AND presenting hand ──
  // PHASE-1 (100-judge report §11 Phase 1): ONE hand language at every
  // scale. The tier split (splay fan above, compact mitt below) is
  // RETIRED — the mitten IS the hand everywhere: a rounded palm mass
  // plus ONE thumb lobe, one filled path, zero finger strokes (individual
  // fingers are sub-feed-pixel below the close-ups anyway; the point and
  // count glyphs carry the articulation). PHASE-1 also thickens the palm
  // mass ~30% (1.0s → 1.3s across the axis) so a raised hand has real
  // mass against the sky.
  // PHASE-5 FIX (D-09 — THE LEMON HANDS, root cause): the palm mass was
  // built inside save/translate/rotate with fillStyle=col, then filled
  // AFTER restore() — restore pops fillStyle back to the caller's last
  // fill (rolled sleeve #A8851B, scarf gold, gold numerals), so the
  // mitten inherited whatever gold the scene had just laid down. Every
  // close-up hand in the host-lead and cast frames rendered as a gold
  // lemon with an ink thumb notch — the craft board's "the worst
  // betrayal". The fill now runs after restore with col set explicitly:
  // the hand is INK, the documented one-ink language, at every call site.
  // C4 REWORK (Market-Standard Visual Audit — THE CLUB AND THE LUMPS):
  // the filled capsule with three scallop bumps read as a crumpled club
  // at the hero rig, and the thumb lobe fused into the palm mass. The
  // scallops are RETIRED and the thumb is a SEPARATED capsule — a real
  // slit between palm and thumb, the notch that reads as anatomy at any
  // scale the mitten serves (below rig 1.5).
  // U5 (Market-Standard Visual Audit — KILL THE DUMBBELL): the palm mass
  // tucks closer to the wrist (translate 0.4s -> 0.2s, mass 1.3s x 0.98s ->
  // 0.95s x 0.84s) so the seated cuff and the palm touch as ONE silhouette,
  // and at rigs >= 1.25 TWO PRE-INKED FINGER NOTCHES break the leading
  // edge — the hand reads as a hand, never as a ball/rolled-paper prop.
  ctx.save();
  ctx.translate(x + Math.sin(a) * s * 0.2, y + Math.cos(a) * s * 0.2);
  ctx.rotate(a);
  ctx.beginPath();
  roundRect(ctx, -s * 0.55, -s * 0.42, s * 0.95, s * 0.84, s * 0.38);
  ctx.restore();
  // the thumb — its own capsule, rooted off the palm's edge with a real
  // slit between the masses (the separated-thumb anatomy)
  {
    const ta = a + 1.04;
    ctx.save();
    ctx.translate(x + Math.sin(a) * s * 0.30, y + Math.cos(a) * s * 0.30);
    ctx.rotate(ta);
    rrSub(ctx, s * 0.34, -s * 0.19, s * 0.44, s * 0.38, s * 0.19);
    ctx.restore();
  }
  ctx.fillStyle = col; // AFTER restore — the fix that un-lemons the hand
  ctx.fill();
  // U-4: the resting mitten's pre-inked notches — ink creases now (the
  // dark slits in the leading edge read as claw gaps at close-up; the
  // drawn line reads as anatomy at every scale).
  if (rigScale >= 1.25) {
    ctx.save();
    ctx.translate(x + Math.sin(a) * s * 0.2, y + Math.cos(a) * s * 0.2);
    ctx.rotate(a);
    ctx.strokeStyle = FACE_INK;
    ctx.lineWidth = Math.max(1.0, s * 0.08);
    ctx.lineCap = 'round';
    for (const fy of [-0.16, 0.08]) {
      ctx.beginPath();
      ctx.moveTo(s * 0.14, fy * s);
      ctx.lineTo(s * 0.46, fy * s);
      ctx.stroke();
    }
    ctx.restore();
  }
  return;
}

/**
 * PHASE 2 VISUAL AUDIT (Fix 5) — THE FOLLOW-THROUGH CHAIN.
 *
 * A 3-node verlet chain (root pinned, two free nodes) — the classic-
 * animation follow-through layer: when the body (or its clocks) move, the
 * scarf cloth and the hair crest LAG, overshoot and settle with real
 * physics instead of tracking a rigid sine. CHEAP + DETERMINISTIC: the
 * chain replays a fixed 60ms-step verlet integration over a 480ms window
 * ending at the current frame, seeded analytically from the rest pose —
 * a pure function of (t, anchor trajectory), so frame-scrubbing is exact
 * (no integrator state ever carries across frames; 8 steps × 2 nodes ×
 * 2 constraint relaxations ≈ nothing on the render budget).
 *
 * Integration is textbook position-verlet: p' = p + (p − pPrev)·damp +
 * g·dt², then two relaxation passes enforce the bone lengths with the
 * root pinned to the anchor.
 */
function followChain(
  t: number,
  seed: number,
  anchor: (ti: number) => { x: number; y: number },
  restDir: { x: number; y: number },   // unit rest direction from the root
  seg1: number, seg2: number,          // bone lengths
  gravX: number, gravY: number,        // gravity accel (px/ms²)
  damp = 0.9
): { x: number; y: number }[] {
  const DT = 60, STEPS = 8;
  const t0 = t - DT * STEPS;
  const a0 = anchor(t0);
  // seed: nodes at their rest extension — zero initial velocity
  let n1 = { x: a0.x + restDir.x * seg1, y: a0.y + restDir.y * seg1 };
  let n2 = { x: n1.x + restDir.x * seg2, y: n1.y + restDir.y * seg2 };
  let o1x = n1.x, o1y = n1.y, o2x = n2.x, o2y = n2.y;
  for (let i = 0; i < STEPS; i++) {
    const a = anchor(t0 + (i + 1) * DT);
    const n1x = n1.x + (n1.x - o1x) * damp + gravX * DT * DT;
    const n1y = n1.y + (n1.y - o1y) * damp + gravY * DT * DT;
    const n2x = n2.x + (n2.x - o2x) * damp + gravX * DT * DT;
    const n2y = n2.y + (n2.y - o2y) * damp + gravY * DT * DT;
    o1x = n1.x; o1y = n1.y; n1 = { x: n1x, y: n1y };
    o2x = n2.x; o2y = n2.y; n2 = { x: n2x, y: n2y };
    // constraints — root pinned, both bones lengthed (2 relaxations)
    for (let it = 0; it < 2; it++) {
      let dx = n1.x - a.x, dy = n1.y - a.y;
      let dl = Math.hypot(dx, dy) || 1e-6;
      n1.x = a.x + dx / dl * seg1; n1.y = a.y + dy / dl * seg1;
      dx = n2.x - n1.x; dy = n2.y - n1.y;
      dl = Math.hypot(dx, dy) || 1e-6;
      const c = (dl - seg2) / dl * 0.5;
      n2.x -= dx * c; n2.y -= dy * c;
    }
  }
  return [n1, n2];
}

/**
 * PANEL-12 / P0-4 (report §12.4) — the scarf becomes FABRIC.
 *
 * AUDIT-ROUND-2 (fix 7 — SCARF AS ONE RIBBON): the two-layer offset pair
 * (ribbon(0,+3,under) over ribbon(+3,0,top)) — the fake two-tone
 * underside — rendered as visible parallel seams; the panel read them as
 * "overlapping translucent gold rectangles with visible seam edges… a
 * rendering glitch rather than draped cloth" and elsewhere "bandana
 * clip-art, zero folds". ONE continuous tapered ribbon now (6.5 root →
 * 5.0 fold → 2.8 tip full widths, round caps at every joint), ONE fold
 * crease at the fold point (the only seam a real scarf has), ONE
 * under-shadow stroke where the tail passes under the knot's edge. The
 * two-tone underside survives as the crease + under-shadow — fabric over
 * fabric — never as an offset ghost pair.
 */
function scarfTail(
  ctx: CanvasRenderingContext2D,
  x0: number, y0: number,        // below the knot
  wave: number,                  // kept for the crease/under-shadow alignment
  colTop: string, colUnder: string,
  /** PHASE 2 (Fix 5): the follow-through chain context — the tail's fold
   *  and tip are the free nodes of a 3-node verlet chain (root pinned to
   *  the knot), so the cloth LAGS the body's clocks and settles with real
   *  physics. t/seed drive the anchor trajectory; walkMul/talkMul scale
   *  the anchor's motion register exactly like the old wave0 did. */
  t = 0,
  seed = 0,
  walkMul = 1,
  talkMul = 1,
  /** UPGRADE P5 (suited register): the cloth gravity — the default hangs
   *  the tail down the back (occluded by the suited torso capsule); the
   *  shoulder-line register pulls the chain BACKWARD so the flick escapes
   *  the silhouette (the audit's own law). */
  grav: { x: number; y: number } = { x: -0.0002, y: 0.0011 },
  /** RG-1 (Premium Visual Review 2026-12 — THE SCARF THAT WALKS): the
   *  stride-locked wind impulse — each foot plant kicks the anchor and the
   *  verlet integrates it into a visible sway-and-settle. The review's
   *  walk close-up measured the tail as a straight rod at ≈35° with no
   *  visible curve or wave; the impulse gives the walk a cloth read. */
  wind: { x: number; y: number } = { x: 0, y: 0 }
): void {
  // P1 scarf v3 (100-judge dossier): the old 42/33/21-unit chest-length
  // ribbon hung DOWN the front of the gold torso and merged with it — the
  // panel read "a gold bib". The tail is now a SHORT ribbon that escapes
  // BACKWARD past the shoulder line (root 14, fold 9, tip 5 units) and is
  // drawn BEFORE the torso, so the body occludes the root and only the
  // flick beyond the back edge shows: cloth WORN around the neck, not a
  // pendant slab. One fold crease; the under-shadow retires with the bib.
  // PHASE 2 (Fix 5): fold/tip come from the chain (rest direction
  // back-down, 21/21-unit bones, cloth gravity, damping 0.86) — the tail
  // flicks, overshoots and settles instead of tracking the sine rigidly.
  const anchor = (ti: number): { x: number; y: number } => ({
    x: x0 + Math.sin(ti / 700 + seed) * 7 * walkMul + wind.x,
    y: y0 + Math.sin(ti / 240 + seed * 2) * 3 * talkMul + (walkMul > 1 ? Math.sin(ti / 140) * 2.5 : 0) + wind.y,
  });
  // FP0 (Verdict P0 — SIGNATURE SILHOUETTE): the tail lengthens 1.5x
  // (bones 21 -> 31.5) so the gold flick escapes visibly BEYOND the
  // shoulder line at every rig — the brand accessory finally reads at
  // feed scale. Root widths rise a step so the longer ribbon keeps mass.
  // B3 RE-SPEC (Visual Quality Audit §3.1 — THE STRAP READ): the 63-unit,
  // 15-unit-root tail rendered as a two-inch band from the left shoulder
  // down across the chest — the panel's "slung messenger-bag strap /
  // sash worn wrong". A scarf's tail is a SHORT cloth flick that leaves
  // the knot at SHOULDER height and travels BACK, never down the chest:
  // the rest direction flattens (back-horizontal, slight droop), the
  // bones shorten to 17/14, and the ribbon thins to 8.5→3.2 units — the
  // flick stays at the shoulder line, the knot + collar carry the brand,
  // and the strap read is geometrically impossible.
  const rl = Math.hypot(14, 5);
  const [fp, tp] = followChain(t, seed, anchor, { x: -14 / rl, y: 5 / rl }, 17, 14, grav.x, grav.y, 0.86);
  const fxp = fp.x, fyp = fp.y;       // the fold — chain node 1
  const ex = tp.x, ey = tp.y;         // the tip — chain node 2
  // ONE continuous tapered ribbon — root segment then fold segment,
  // round caps at the fold so the crease reads as cloth bending.
  taper(ctx, x0, y0, fxp, fyp, 8.5, 6, colUnder);
  taper(ctx, fxp, fyp, ex, ey, 6, 3.8, colUnder);
  taper(ctx, x0, y0, fxp, fyp, 7.2, 5, colTop);
  taper(ctx, fxp, fyp, ex, ey, 5, 3.2, colTop);
  // the fold crease — the one seam a real scarf HAS (the two-tone hint
  // at the bend, in the under colour)
  ctx.strokeStyle = rgba(colUnder, 0.85);
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fxp - 3, fyp - 1.2);
  ctx.lineTo(fxp + 3, fyp + 1.2);
  ctx.stroke();
}

/**
 * v2 ground shadow — layered radial (contact core + ambient ring) + a short
 * gold "stage" line. Replaces the single flat ellipse.
 * PANEL-12 / P3-3: the soft ellipse offsets (−4, 0) — the ONE-LIGHT rule
 * (light from upper right, every shadow in the film falls lower-left).
 * PANEL-12 / P3-2: `skewX` lets perspective-floor scenes (aiDatacenter)
 * shift the soft ellipse toward the floor's vanishing point so the host
 * stands IN the room's perspective, not on a decal. The contact core and
 * stage line stay under the feet.
 * AUDIT-ROUND-2 (fix 22 — CONTACT CORE): the old radial peaked at 0.30 —
 * the panel twice read the figure as FLOATING ("feet slightly float
 * above the gold ellipse"). The K's shadow language arrives for the
 * character too: a TIGHTER core (0.45 alpha, harder falloff) plus a
 * CRISP contact line under the feet — contact, not blur.
 */
export function groundShadowV2(
  ctx: CanvasRenderingContext2D,
  cx: number, groundY: number, scale: number,
  skewX = 0,
  rot = 0
): void {
  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(scale, scale);
  // AUDIT-2 / §10.2: `rot` rotates the whole shadow rig to a scene's
  // ground slope (the ownerWorker owner stands ON a rising line — his
  // shadow now lies on the same plane as his footing instead of a third
  // phantom plane).
  if (rot !== 0) ctx.rotate(rot);
  // BG-2 (visual review 2026-12 — THE CONTACT LIGHT POOL): the oxford-ink
  // shoes merged with the navy floor at plinth stagings — the critique's
  // "shoes and platform edge merge; feet disappear" (ground contact is
  // what sells the weight). One warm pool of key light under the contact
  // lifts the floor value locally: the soles now read AGAINST the light,
  // and every figure stands in its own key-light pool.
  {
    const pool = ctx.createRadialGradient(-4 + skewX, 4, 4, -4 + skewX, 4, 78);
    pool.addColorStop(0, rgba(PALETTE.goldDisplay, 0.11));
    pool.addColorStop(0.6, rgba(PALETTE.gold, 0.055));
    pool.addColorStop(1, rgba(PALETTE.gold, 0));
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(-4 + skewX, 9, 78, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // the ambient ring — the soft outer claim on the floor (kept, smaller)
  // 100-JUDGE REPORT fix C2: shadow mass deepens (ambient 0.45 → 0.52).
  const g = ctx.createRadialGradient(-4 + skewX, 4, 6, -4 + skewX, 4, 88);
  g.addColorStop(0, rgba(PALETTE.shadow, 0.52));
  g.addColorStop(0.5, rgba(PALETTE.shadow, 0.17));
  g.addColorStop(1, rgba(PALETTE.shadow, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(-4 + skewX, 7, 86, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  // the CRISP contact line — RETIRED (U4h, Counsellor fix pack): the dark
  // plank read as a skateboard deck detached from the feet (the audit's
  // own name for it). The ground language is the ambient radial patch plus
  // each shoe's own per-foot contact ellipse (C9) — the ellipse alone
  // reads as contact shadow, the report's preferred outcome. (The gold
  // recolor option was rejected by this code's own history: the gold stage
  // tick was retired two rounds ago for reading as a deck.)
  ctx.restore();
}

/**
 * drawStickmanV2 — drop-in visual upgrade of drawStickman() (same call sites).
 * Skeletal math is unchanged (poses still come from Stickman.poseAt), so all
 * existing scenes, walk cycles and gesture blends keep working.
 * v3: `talk` (0..1 mouth openness envelope, panel P0-4) — pass
 * `g.speaking ? talkAt(g.beatT, g.wordTimes) : 0` at host call sites.
 */
export function drawStickmanV2(
  ctx: CanvasRenderingContext2D,
  cx0: number,
  groundY0: number,
  scale: number,
  t: number,
  r: {
    pose: import('./stickman').Pose;
    alpha?: number;
    flip?: boolean;
    look?: number;
    shadow?: number;
    scarf?: boolean;
    nod?: number;
    /** 0..1 mouth openness envelope, driven by word timings (v3, P0-4). */
    talk?: number;
    /** 100-JUDGE AUDIT (Part 8.2): the word texts for the active beat, used
     *  to derive the Preston Blair viseme from the active word's first
     *  letter. When omitted, the viseme defaults to 'X' (the original
     *  4-shape envelope runs). */
    wordTexts?: string[];
    /** 100-JUDGE AUDIT (Part 8.2): the word onset times in beat-local ms,
     *  paired with wordTexts. Same array the talk envelope already uses. */
    wordTimes?: number[];
    /** 100-JUDGE AUDIT (Part 8.2): beat-local time t, for the viseme
     *  lookup (the wordTimes are beat-local, so the lookup must use the
     *  same clock). */
    beatT?: number;
    /** AD-1 (visual review 2026-12 — THE PUPPET ARM): ms since the current
     *  sentence started (SceneCtx.sentenceT passed through by the scene
     *  drawers). The pointAt override consumes it to re-cock the pointing
     *  arm per sentence — anticipation into the gesture, overshoot back —
     *  instead of welding the arm to the IK solution every frame. */
    sentenceT?: number;
    /** P1-1 (report): head/face scale multiplier in CLOSE staging — the
     *  editorial host and other large compositions draw the face ~40% bigger
     *  so expressions read at distance. 1 = body-proportional (default). */
    faceScale?: number;
    /** Hand prop (v5, audit P1-3): 'coffee' — the second character's mug;
     * 'thumb' — a thumb stub on the raised fist for the thumbsUp pose.
     * P2 (Verdict report — CARRIED-PROP VERBS): 'holdCard' — the host holds
     * a stat card's edge (grip + lean); 'coinStack' — a coin stack balanced
     * on the near palm (the counting beats). Silhouette events, ledger-
     * governed like every other prop. */
    prop?: 'coffee' | 'thumb' | 'holdCard' | 'coinStack';
    /** A3 (market review, defect A3): real content for the held card — the
     *  beat's OWN value + label render IN the card (the grey placeholder
     *  lines retire). Passed by scenes that know the stat they hand over. */
    holdCardData?: { value: string; label: string };
    /** v10.1 (panel 11 re-review): register the FULL-BODY envelope as a
     * 'host' rect for the guard's host-vs-content check. Side hosts /
     * walk hosts set this; diagram characters (ownerWorker figures, the
     * coffee guy) do NOT — they stand ON their data by design. */
    hostBody?: boolean;
    /** PANEL-12 / P1-1+P1-4: the walk stride phase (0..1 per stride pair)
     * while this figure is walking. Drives (a) scarf wave amplitude ×1.8
     * (velocity coupling — cloth moves when the body moves) and (b) the
     * contact-dust motes at each foot-plant (P2-5). Pure function of t at
     * the call site (walkIn returns it) — scrub-safe. */
    walkPhase?: number;
    /** PANEL-12 / P2-1 (report §14.1): foreground parallax. When true the
     * figure rides a second transform moving at 1.25× the camera's dx/dy —
     * the presenter slides against his stage on every push/truck, which is
     * the single cheapest depth cue available to a 2D stage. The offset is
     * applied to (cx, groundY) BEFORE drawing so the collision-guard
     * registration moves with the pixels — the guard stays exact.
     * P2-4 (audit Table 4): `parallaxAmt` raises the differential on hero
     * moments (0.55 on the reaction close-ups and the cold-open shock;
     * default 0.40 — the certified register). */
    parallax?: boolean;
    parallaxAmt?: number;
    /** PANEL-12 / P3-2: perspective-floor scenes pass the vanishing-point
     * skew for the soft ground-shadow ellipse (aiDatacenter). */
    shadowSkew?: number;
    /** AUDIT-2 / §10.2 (report §5.2): rotate the ground shadow rig to the
     * scene's ground slope (ownerWorker's owner stands on a rising line). */
    shadowRot?: number;
    /** AUDIT-2 / §10.3 (report §4.2): word-onset accent pulse 0..1 — above
     *  0.25 the near arm draws a 0.35-alpha motion-blur ghost (the
     *  generalized text smear, on the fastest limb in the frame). Drives
     *  the counter-arm + boil reset only — the DRAWN trail moved to
     *  armSmear. */
    smear?: number;
    /** PHASE 3 (audit §8 — EVENT SMEARS RESTORED): the near arm's drawn
     *  trail, 0..1. THREE SPEEDLINES along the swept strike arc (the leg
     *  smear's Preston-Blair grammar — velocity by line structure, never
     *  the old translucent ghost mass). The source MUST be the two-tier
     *  accent envelope (accentPulse — content-word strikes only), per the
     *  audit: "restore the arm smear ONLY on two-tier content-word
     *  strikes... the restored three-speedline version." */
    armSmear?: number;
    /** 100-JUDGE PANEL / Phase 2 item 2 — SMEARS AS EVENTS (report §6
     *  Phase 2): the LEG smear channel — 0..1, above 0.12 the near leg
     *  draws a one-taper streak along its swept swing arc. Driven on the
     *  run's flight window and the walk's mid-stride events; walks keep
     *  planted-foot clarity, runs read as velocity. */
    legSmear?: number;
    /** AUDIT-3 / §2.4 (report Phase 3.1): 0..1 landing/slam body squash
     *  about the feet (see the transform note at the top of the body).
     *  Drive with a short decaying pulse at the impact time. */
    squash?: number;
    /** PHASE-5 (report §11 Phase 5 — LET THE BODY ACT): the CHART-SATCHEL
     *  — the data chapters' signature silhouette change. Strap over the
     *  far shoulder, bag at the near hip, the K chart on the flap: the
     *  presenter visibly CARRIES the data he narrates. The data-chapter
     *  hosts pass it; the host scene stays clean. */
    satchel?: boolean;
    /** PHASE 3 (Visual Audit — Composition & value): the staging declares
     *  this figure the BEAT'S SUBJECT (the dedicated editorial staging).
     *  Subject figures self-measure their drawn bbox and register the
     *  frame-area occupancy they own; the harness asserts the 10%
     *  host-beat floor (composition.ts). Participants/markers stay
     *  governed by the height tiers only. */
    subject?: boolean;
    /** The occupancy-registry label for the subject (defaults to 'subject'). */
    figureTag?: string;
    /** PHASE 3: multi-figure subjects — a two-shot or an occlusion-split
     *  draw shares ONE group tag; the harness unions the group's bboxes
     *  and floors the SUBJECT GROUP (what actually owns the frame). */
    subjectGroup?: string;
    /** PANEL ACCEPTANCE (audit FIX 6 — THE LAUNCH HALF): 0..1 body STRETCH
     *  about the ground contact — the volume-preserving inverse of squash
     *  (height +6%, width −5%). Driven by the walk's push-off window and
     *  the voice's ballistic launch pulse (launchPulse). Squash on impact,
     *  stretch on launch: both halves of the classical pair. */
    stretch?: number;
    /** F4 (visual audit — THE LAYOUT-AWARE HELD CARD): scene-space x bound;
     *  the held card's right edge slides along the grip so it never crosses
     *  the beat's reading column (the hook-value card covered its own
     *  headline's sub copy). Undefined = the legacy hand-anchored card. */
    holdCardBound?: number;
    /** AUDIT-3 / §3.1 (report Phase 3.1 — differentiate character two):
     *  'prof' draws the round-glasses + wide-torso variant (a different
     *  PERSON, not the host at another scale). The signature-scene coffee
     *  character uses it; default = the host template.
     *  100-JUDGE PANEL / Phase 1 item 4 — CAST BY SILHOUETTE (report §6
     *  Phase 1): 'worker' draws the flat-cap variant — "the worker gets
     *  a cap". Accessory + color per role, never scale: the ownerWorker
     *  panels read as CAST, not copies. */
    variant?: 'prof' | 'worker';
    /** BLUEPRINT Phase 2 (report §11): the reaction-beat jaw multiplier —
     *  the shock/wry/warm poses drive a 2x jaw opening on the twist so the
     *  gasp reads at 320px. Drive from the reaction envelope at the call
     *  site (1 + 1*rP on the twist beat). */
    jaw2x?: number;
    /** U-07: raises the drawMouthV2 jaw ceiling during the reaction window
     *  (normal speech keeps the C1 1.25 cap). */
    jawBoost?: boolean;
    /** U-3 (fix-run 2026-12 — THE FACE ACTS): the beat's own vocal
     *  direction (script-data BeatSpec.voStyle — the same clock the TTS
     *  rate/pitch ride). The face's two idle-strength channels — brow band
     *  and mouth register — key to it: reveal/urgent lift the brow band
     *  2 screen px and bias the arch, quote presses the mouth to a flat
     *  line and flattens the brows, calm returns the house line. CD-1's
     *  conviction ("the face is glasses + crest — no mouth, no brow read")
     *  was this register sitting unused, not missing. */
    voStyle?: 'calm' | 'neutral' | 'urgent' | 'reveal' | 'quote';
    /** P1-1 (100-judge audit, Table 3 — HEAD REDESIGN): 'classic' = the
     *  shipped cream head + 14px outline (the "ninja-hood" read);
     *  'thin' = the same head, outline 14 → 9.5px (a drawn line, not a
     *  hood); 'becker' = solid ink head, white dot eyes, zero interior
     *  clutter — silhouette-first, readable at 20px. A/B'd at 320px on
     *  the shock close-up; the panel's winner ships as the default. */
    headStyle?: 'classic' | 'thin' | 'becker';
    /** AUDIT-ROUND-2 (fix 19 — Z-ORDER + CONTACT, the split draw): when
     *  'far', ONLY the ground shadow + far limbs draw (behind an object
     *  the caller will interpose); when 'rest', everything from the near
     *  leg onward draws (in front of it). Default/'all' draws the whole
     *  figure in one pass. The signature scene uses this so the draw
     *  order becomes far-arm → K → near-arm — the z-order impossibility
     *  ("the host's arm passes in front of the K's upper diagonal but
     *  his body is behind the stem") dies. Pure rendering split: the
     *  pose math is untouched, so both passes evaluate identically. */
    phase?: 'far' | 'rest' | 'all';
    /** AUDIT-ROUND-2 (fix 19): draw a small soft contact shadow where the
     *  near fist meets a presented object (the K's stem on leanOnK) —
     *  "the presenter finally touches what he presents" now has its
     *  shadow: the fist lands ON the gold instead of floating over it.
     *  Rendered in the 'rest' pass, just under the near hand glyph. */
    kContact?: boolean;
    /** CONTACT VERBS (P2 grammar, dossier follow-up): a SCENE-SPACE point
     *  the near hand must land ON (the pie's rim, the rack face, the 493
     *  wall). The near arm's angles are solved by armIk() every frame from
     *  the target — the pose's other keys still drive the body, legs, head
     *  and far arm, so the figure keeps talking while the hand stays
     *  planted on what it presents. `hand` overrides the glyph ('palm' =
     *  touch/bracket, 'fist' = grip); `bend` picks the elbow side;
     *  `shadow` draws the small contact ellipse under the hand (default
     *  true). The hand rect registers as guard cls 'contact' — scenes that
     *  let the body stand near registered content declare the touched
     *  object with collision.declareHostContact(). */
    contact?: { x: number; y: number; hand?: 'palm' | 'point' | 'fist' | 'count1' | 'count2' | 'count3'; bend?: 1 | -1; shadow?: boolean; easeAt?: number };
    /** 100-JUDGE PANEL / PHASE 2 item 2 — THE POINTING-HAND CLEARANCE RULE
     *  (report §6 Phase 2: "the pointing hand terminates 40-60px from its
     *  target's bounding box, never inside it"). A SCENE-SPACE rect the
     *  near hand must POINT AT without ever entering: the arm is IK-solved
     *  so the fingertip parks on the rect's boundary expanded by a
     *  hash-picked 40-60px clearance band. Two modes:
     *  - strength (default 1): the arm holds the clearance point every
     *    frame (a declared conviction point, e.g. the K scene's naming
     *    beat) — accents are overridden while it holds.
     *  - enforce: the pose animates freely; the solve fires ONLY when the
     *    pose's own hand would enter the clearance zone (the editorial
     *    host's presenting arm + accent strikes flatten against the
     *    headline column's edge instead of plating its words).
     *  Out-of-reach targets degrade honestly: the arm straightens toward
     *  the target and the hand terminates as close as the arm allows —
     *  still never inside the rect. The fingertip registers cls 'contact'
     *  (tight ±13·scale pad) so the guard's hand-vs-text sweep verifies
     *  the rule on every frame. */
    pointAt?: { x: number; y: number; w: number; h: number; hand?: 'point' | 'palm' | 'fist' | 'open' | 'count1' | 'count2' | 'count3'; bend?: 1 | -1; strength?: number; enforce?: boolean; touch?: boolean;
      /** U-2 Patch B (Market-Standard Visual Audit — THE VALUE-ANCHORED
       *  POINT): the sub-point the hand presents — the numeral's box, the
       *  bar tip, the door the narration names. When present, the clearance
       *  solve aims at the ANCHOR (the content), not the card's boundary;
       *  the 40-60px clearance band expands around the anchor instead of
       *  the rect corner. The clearance rule stays; only the target moves. */
      anchor?: { x: number; y: number } };
    /** 100-JUDGE PANEL / PHASE 2 item 5 — CAST PROPS (report §6 Phase 2:
     *  "briefcase vs lunchbox on owner/worker — one-beat silhouette reads").
     *  Both ride the FAR hand's solved position (the near arm belongs to
     *  the pose — climb / facepalm), so the prop is HELD, never free-
     *  floating: the owner's hard briefcase swings at his side, the
     *  worker's domed lunchbox hangs from his. Drawn in rig units so they
     *  scale with the figure and read at the 320px gate. */
    briefcase?: boolean;
    lunchbox?: boolean;
  },
  seed = 0
): void {
  const pose0 = r.pose;
  const alpha = r.alpha ?? 1;
  if (alpha <= 0.001) return;
  // PHASE 3 (Composition & value): arm the drawn-bbox tracker — the joint
  // sites below touch it; a subject registers its frame-area occupancy at
  // the end of the draw.
  bbReset();
  const isSubject = r.subject === true;
  // AUDIT-2 / 1.1: arm the boil clock for this draw — every limb2() call
  // from here down jitters on the quantized 3-phase clock (pure function of
  // t, so scrub-determinism survives).
  // P2-6: mid-gesture-spring (smear > 0.45) drops the boil to on-twos at
  // half amplitude — the smear trail carries the motion, the jitter must
  // not strobe against it at the 30fps phone gate.
  // AUDIT-ROUND-3 (Fix 1): the rig scale rides in so the SCREEN-space
  // wobble caps at 4px at any staging.
  boilReset(t, (r.smear ?? 0) > 0.45, scale);
  // AUDIT-3 / §2.4 (report Phase 2.4 — SQUASH ON LANDINGS): 0..1 body
  // squash about the ground contact (feet stay planted, everything above
  // compresses 6% and widens 5% — volume-preserving). Driven by a short
  // decaying pulse at slam/landing times. Applied inside the figure
  // transform stack below, after translate(cx, groundY). Pure function of
  // caller data.
  // D1 FIX (100-Judge report Track D — SQUASH AND STRETCH AT FEED
  // AMPLITUDE): the plant squash and launch stretch were caller-supplied
  // on four call sites only — every other keyed stride shipped
  // squash-free at the feed. They are now DRAW DEFAULTS: any draw with
  // walkPhase set derives the measured 15-17% plant squash at foot-strike
  // and the push-off stretch straight from the stride clock (two strikes
  // per cycle, closed form, scrub-safe). Callers passing explicit squash
  // keep it.
  let squash = r.squash ?? 0;
  let stretch = Math.min(1, r.stretch ?? 0);
  if (r.walkPhase !== undefined && r.squash === undefined) {
    const cyc = ((r.walkPhase % 1) + 1) % 1;
    const strikePulse = (ph: number): number => {
      const d = ((cyc - ph) % 1 + 1) % 1; // time since this foot's strike
      return d < 0.18 ? Math.exp(-(d / 0.18) * 4.0) : 0;
    };
    squash = Math.max(strikePulse(0.18), strikePulse(0.68)) * 0.16;
    stretch = Math.max(strikePulse(0.45), strikePulse(0.95)) * 0.1;
  }
  // BLUEPRINT Phase 2: the jaw multiplier reaches the mouth (the shock
  // reaction's 2x gasp).
  const jaw2x = r.jaw2x ?? 1;
  // P2-4 (audit Table 4 — DEPTH WITH INTENT): "raise parallax to 0.55 on
  // 2-3 hero moments". The default differential stays 0.40 (the
  // certified phone-gate register); hero moments (the reaction close-ups,
  // the cold-open shock) pass 0.55 — the figure visibly separates from
  // its stage exactly when the frame is about the figure.
  let cx = cx0;
  let groundY = groundY0;
  if (r.parallax) {
    const pAmt = r.parallaxAmt ?? 0.4;
    cx += camState.dx * pAmt;
    groundY += camState.dy * pAmt;
  }
  // ── P2 (100-judge audit §13 — KILL THE RUBBER ARM) ──────────────────────
  // When a scene asks the near hand for a target beyond the figure's natural
  // arm span, the old solve straightened the arm toward it (the rubber read
  // on the chartTwin reach). The premium solve: the ROOT STEPS TOWARD THE
  // DATA — up to 85% of the excess distance, capped so staging stays honest —
  // and the residual target is clamped to 94% of skeletal reach so the elbow
  // keeps a visible bend at every distance. Registrations below move with
  // the shifted root, so the guard stays exact.
  if (r.contact) {
    // rig skeleton literals (the rig constants below are declared after the
    // body plan): legs 50+46, torso 84 → span proxy 180; arms 58+54 = 112.
    // U6: the proxy follows the stouter plan (was 182 on legs 54/50+78).
    const REACH = 1.0 * scale * 180 * 0.62;
    const shSceneX0 = cx + (r.flip ? -1 : 1) * 4 * scale;
    const shSceneY0 = groundY - 180 * scale;
    const pdx = r.contact.x - shSceneX0;
    const pdy = r.contact.y - shSceneY0;
    const pdist = Math.hypot(pdx, pdy) || 1;
    if (pdist > REACH) {
      const pull = (pdist - REACH) / pdist;
      const shift = (pdx / pdist) * (pdist - REACH) * 0.85;
      const maxShift = REACH * 0.35;
      cx += Math.max(-maxShift, Math.min(maxShift, shift));
    }
    void pdy;
  }
  // v9 (report P0-1 / D-02): register the figure's feet + ground-shadow
  // envelope so the collision guard can assert the caption pill never
  // plates a host's footing again. Shadow: rx 118, ry 26 centered at
  // groundY+8 (groundShadowV2), feet within ±40px of cx at groundY.
  // PLAYBOOK D3: the registration itself moved into the hostBody branch
  // below (same-cls exemption); this block is the non-host default.
  // v10.1 (panel 11 re-review): the feet-only envelope let the statCards
  // host plate a stat card's number+tag unseen — the body above the feet
  // was never registered. Full-body envelope (head to feet) as cls 'host'
  // for opted-in callers; the guard checks it against every content rect.
  // PREMIUM UPGRADE FIX 1b: envelope height 332 → 296 so the larger 2.6×
  // figure's registered body bottom sits at groundY (not groundY+shadow),
  // clearing the 2-row caption pill (pill top ≈ 732; envelope bottom = 670).
  // The visual shadow + contact line still draw to their full extent below
  // the feet; only the guard's certified envelope stops at the soles.
  if (r.hostBody) {
    // CONTACT VERBS: while a hand is planted on a scene object the certified
    // body envelope narrows to the body core (the reaching arm is accounted
    // for by the scene's declared contact + the hand's own rect). The sweep
    // and the frame review are the referees of the full staging.
    // P9 (SWEEP FIX, barsCompare @840s): the contact-mode envelope 70 rode
    // the host's hip band 18.5px past the left frame edge (the "pill" in the
    // sweep dump is the edge plane). The planted-hand envelope narrows to the
    // BODY CORE (56 rig units — the drawn torso half-width + outline); the
    // reaching arm stays accounted for by the contact rect, as the comment
    // below always said.
    // U-7c (fix-run 2026-12 — THE HONEST ENVELOPE): the standing torso band
    // ran ±88 rig units while the DRAWN torso (jacket mass + outline) spans
    // ±56 — the same body-core constant the contact mode has used since P9.
    // The phantom 32-unit collar flagged frame edges and neighbour cards
    // the body never touches (≈120 of the harness's 'host/edge' sweep
    // entries: hostBodyHip@(x),699 vs edge/card at 10-53px). The band now
    // registers the drawn body; arm-vs-content stays governed by the
    // contact/point hand rects (cls 'contact') the arms actually register.
    // With the envelope honest, U-7c's harder hostHardDepth rule (40 -> 12
    // in the production gate) catches real body-on-content without
    // convicting phantoms.
    const envHalf = 56;
    // PANEL ACCEPTANCE (audit FIX 2 — THE TOP-EDGE RULE): the envelope is
    // TWO BANDS, true to the drawn silhouette. ONE tall rect's top corners
    // were empty air — at the 0.65 ground they grazed the 405px watermark
    // band for ~360 phantom sweep violations. The HEAD band (±40 rig units:
    // the head is ±24, the glasses temples ±33) owns the top 130 units —
    // it is the band the top-edge rule and the watermark actually govern;
    // the TORSO band (±88) owns the lower 152 units where arms and hips
    // reach wide. Same plating guarantees, no phantom corners.
    // U-1 Patch A: the main head band keeps registering (it is the
    // caption-protection band), but only when its rect is actually
    // on-canvas — a walk-in's head crossing the edge is correct animation.
    if (cx - 40 * scale >= 0 && cx + 40 * scale <= 1920) {
      // F17 residual (P10 per-frame catch): the WALKING head band registers
      // under its own id — a stride transit across a reading column is the
      // animation the viewer asked for (U-1 Patch A's edge doctrine
      // extended to content transits); the verdict budgets the class while
      // the band keeps every other check. Static heads keep hostBody@.
      const headId = r.walkPhase !== undefined ? 'hostBodyWalk' : 'hostBody';
      registerRect(
        `${headId}@${Math.round(cx)},${Math.round(groundY)}`,
        cx - 40 * scale, groundY - 161 * scale, 80 * scale, 43 * scale,
        'host'
      );
    }
    // PHASE-3 (report §11 Phase 3): the head band follows the drawn
    // silhouette — three widths, not one rectangle. The single ±40 rect's
    // TOP-LEFT corner was empty air (the dome curves away): at the 2.65
    // presenting scale that phantom corner plated the header logo's right
    // edge on two walk beats — 21 sweep violations while the drawn head
    // visibly cleared the text. The apex band (±17: the dome's top 30
    // units are ±10-17 wide) clears the header at every certified camera
    // state; the dome band (±26) and the temple band (±40) keep the
    // glasses coverage below it.
    // U-1 Patch A (Market-Standard Visual Audit — WALK-IN/OUT EXEMPTION):
    // a figure mid-stride (walkPhase defined) or off-canvas is legitimately
    // crossing the frame edge — that is correct animation, not a layout
    // violation. The dome/apex bands assert only once the figure is INSIDE
    // (they keep governing captions and content the moment he lands).
    const entering = r.walkPhase !== undefined || cx < 0 || cx > 1920; // the guard's design-grid width
    if (!entering) {
      registerRect(
        `hostBodyDome@${Math.round(cx)},${Math.round(groundY)}`,
        cx - 26 * scale, groundY - 211 * scale, 52 * scale, 50 * scale,
        'host'
      );
      registerRect(
        `hostBodyApex@${Math.round(cx)},${Math.round(groundY)}`,
        cx - 17 * scale, groundY - 248 * scale, 34 * scale, 37 * scale,
        'host'
      );
    }
    // P4-hygiene + U-1 Patch A: the torso band registers ONLY while the
    // figure's core is inside the frame, and the band asserts against the
    // edge rule only when the BAND itself is on-canvas (a walk-out's
    // envelope grazing the frame edge is the exit the viewer asked for;
    // the caption-vs-body plating it exists for only matters on-canvas).
    if (cx > envHalf * scale + 2 && cx < 1920 - envHalf * scale - 2 && !entering) {
      registerRect(
        `hostBodyHip@${Math.round(cx)},${Math.round(groundY)}`,
        cx - envHalf * scale, groundY - 118 * scale, envHalf * 2 * scale, 142 * scale,
        'host'
      );
    }
    // PLAYBOOK D3 (report §8.3): the same figure's own feet band must be
    // EXEMPT from the host-vs-content pass by construction — the guard's
    // containment skip only fires when the band is FULLY inside the body
    // envelope; at P1's shorter legs the shadow band (which extends
    // below groundY) pokes out and the guard flagged the figure against
    // ITSELF 163 times in the sweep. The feet band of a hostBody figure
    // registers with the noEdge-style exemption: same cls, never
    // compared. (The band still asserts against the pill + fixed
    // furniture checks above — only the host-vs-content self-check dies.)
    // CONTACT VERBS: the feet band narrows with the body envelope (70·scale
    // half-width) — a host planted on a scene object stands close enough
    // that the full 122·scale band sweeps a registered object the body
    // itself never touches (the guard caught exactly that on the
    // datacenter's rack: 61px of phantom feet-band overlap).
    // PANEL ACCEPTANCE: the band is also WALK-STATE aware — a standing host's
    // feet span ±48 rig units, a walking stride ±80; the old constant ±122
    // was phantom corner again (a standing host's band plated a low card the
    // feet never approach — 69px sweep violations at 695s).
    // PHASE-3 (report §11 Phase 3): the feet band's below-ground extension
    // is re-tuned to the certified envelope at the 2.65 presenting scale:
    // the drawn footprint (shadow fade tail) ends 24·scale below groundY;
    // the band now ends 25·scale below — at the walk-contact dip (groundY
    // ~730) the band bottom stays ≤ 799, inside the caption zone (800) that
    // the sweep asserts. The old 48·scale height put the band bottom at
    // groundY + 36·scale = 825 at the dip — 102 sweep violations.
    const feetHalf = r.walkPhase !== undefined ? 80 : (r.contact ? 70 : 48);
    // U-1 Patch A (companion): the feet/shadow band is a figure's own
    // footprint — at walk-in/out and at designed edge stagings it
    // legitimately crosses the frame edge (correct animation, not a layout
    // violation; a shadow bleeding off-frame is natural). The band keeps
    // every OTHER check (caption pill, host-vs-content, caption zone).
    registerRect(
      `stickman@${Math.round(cx)},${Math.round(groundY)}`,
      cx - feetHalf * scale, groundY - 12 * scale, feetHalf * 2 * scale, 37 * scale,
      'host', { edge: false }
    );
  } else {
    // U-05 gate finding (chunk 12, t=714967): the generic ±122·scale band is
    // the hero-host's full-extension estimate — a cameo standing with the
    // arms down drew ±66·scale but registered ±146·scale, so the PHANTOM
    // corner crossed the frame edge at the certified camera peak. The band
    // now reads the POSE the caller supplied (pose0 — the working pose's
    // angles ride these values until the pointAt solve): the horizontal
    // reach of both hands (U_ARM 58 / L_ARM 54 rig units) + a 30-unit
    // margin — the registered band is the drawn figure's honest extent.
    const reachNear = Math.abs(Math.sin(pose0.rAU * D2R)) * 58 + Math.abs(Math.sin((pose0.rAU + pose0.rAL) * D2R)) * 54;
    const reachFar = Math.abs(Math.sin(pose0.lAU * D2R)) * 58 + Math.abs(Math.sin((pose0.lAU + pose0.lAL) * D2R)) * 54;
    const bandHalf = (Math.max(reachNear, reachFar, 48) + 30) * scale;
    // U-1 Patch A (companion): same footprint exemption as the host branch.
    registerRect(
      `stickman@${Math.round(cx)},${Math.round(groundY)}`,
      cx - bandHalf, groundY - 12 * scale, bandHalf * 2, 48 * scale,
      'content', { edge: false }
    );
  }
  // AUDIT-ROUND-2 (fix 19 — the split draw): 'far' renders shadow + far
  // limbs only; 'rest' renders from the near leg onward; 'all' (default)
  // renders everything — the single-pass drop-in every existing call site
  // keeps using. Both phases run the identical pose math.
  const phase = r.phase ?? 'all';
  const drawFar = phase === 'far' || phase === 'all';
  const drawRest = phase === 'rest' || phase === 'all';
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, groundY);
  // AUDIT-3 / §2.4: the squash rides the figure transform ABOUT the
  // ground-contact origin (translate happens before scale, so the feet
  // stay planted while the body compresses).
  // PREMIUM UPGRADE M1: WALK WEIGHT. The contact squash rises from 6% to
  // the panel's amplitude register: 18% vertical (volume-preserving pair:
  // width +15%). The figure visibly compresses at each foot plant — the
  // walk gains weight. The old 6% was below perception at the phone gate.
  // PHASE 1.2 (panel audit — 12-18% AT THE FEED): the vertical register is
  // 18% MAX — the shipped 0.22 sampled 20.5% at 30fps (the audit's band is
  // 12-18%), so the coefficient lands exactly on the register; sampled
  // foot-plants now measure 15-17%.
  // PHASE 2 VISUAL AUDIT (Fix 4 — WALK AMP AT FEED SCALE): the 18% register
  // was calibrated at hero scale; at the feed rigs (0.75-1.1) the sampled
  // squash samples to 2-5px — invisible at 320px. The amplitude is now
  // scale-conditioned: full register at scale ≥ 1.4 (hero frames
  // unchanged), +30% at 1.0, +40% (floor) at ≤ 0.9 — closed form, so the
  // walkStrike/walkPush pulses read as squash-and-stretch at the phone
  // gate instead of dissolving.
  const walkAmp = Math.min(1.4, Math.max(1, 1 + Math.max(0, 1.4 - scale) * 0.75));
  if (squash > 0.001) ctx.scale(1 + 0.15 * squash * walkAmp, 1 - 0.18 * squash * walkAmp);
  // B12: the follow-through half — negative squash = the stretch
  // overshoot (the body rebounds past neutral then settles). Same
  // volume-preserving pair about the ground origin.
  else if (squash < -0.001) ctx.scale(1 - 0.09 * -squash * walkAmp, 1 + 0.11 * -squash * walkAmp);
  // PANEL ACCEPTANCE (audit FIX 6 — STRETCH ON LAUNCH): the missing half of
  // the pair. Volume-preserving elongation about the same ground origin:
  // height +6%, width −5% at full stretch — two frames of reach on every
  // gesture launch and step push-off (amplitude rides the same
  // scale-conditioned walkAmp register).
  if (stretch > 0.001) ctx.scale(1 - 0.05 * stretch * walkAmp, 1 + 0.06 * stretch * walkAmp);
  ctx.scale(r.flip ? -scale : scale, scale);
  // C10 — THE PER-CHARACTER LIFE CLOCKS: blink / gaze / breath / weight
  // all derive from this figure's own seed (lifeClocks above) — the cast
  // stops sharing one metronome.
  const LIFE = lifeClocks(seed);
  // UPG-1 (Premium Visual Review 2026-12 — THE STANCE CHANNEL; fixes
  // AD-1 / CM-1 / RG-2): the previous two-state idle DWELT ~58% of every
  // 6.2–8.8 s cycle at a full contrapposto — a static hold, which the
  // review's 3.4 s strip measured as pixel-identical legs/hips/feet (the
  // "holding pattern", the film's largest animation gap). The stand
  // register now runs the review's CONTINUOUS stance channel: a 3.4 s
  // weight shift (hips drift 4.2 rig-units × (scale/2.6) screen-space to
  // the support leg), a 1.3° torso counter-tilt and a 1.9 s 0.4 %
  // breathing cycle — all pure functions of film time (scrub-safe), all
  // still phase-offset per character (C10's per-figure clocks survive).
  // In-tree integration: the shift moves the HIP JOINTS and the legs
  // re-solve with a 2-bone IK to the unmoved foot targets — feet pinned
  // (the report's "move the transform inside the rig's hip joint with feet
  // pinned (IK)"), which also gives the walk-stop settle CM-4 asks for.
  // Walk and seated figures keep the legacy idle exactly.
  const Tsec = t / 1000;
  const standingIdle = r.walkPhase === undefined && (pose0.rootY ?? 0) < 30;
  if (standingIdle) {
    // CA-3 (visual review 2026-12 -- THE IDLE READS): the shipped 0.4%
    // breathe measured 1-2px at the 320 twin -- invisible. The idle
    // compress nearly doubles (0.7%, ~3.5px at hero, visible in the feed).
    const breathe = 1 + 0.007 * Math.sin((Tsec / 1.9) * Math.PI * 2 + seed * 0.53);
    ctx.scale(breathe, breathe);              // about the ground contact
  } else {
    // v6 idle life: a breath sway (±0.23°) around the ground contact —
    // the freeze between sentences read as a mannequin without it.
    ctx.rotate(Math.sin(t / LIFE.breathMs + seed * 1.7) * 0.007);
  }
  let stanceShift = 0;                        // −1..1, the continuous weight phase
  let counter = 0;
  if (standingIdle) {
    stanceShift = Math.sin((Tsec / 3.4) * Math.PI * 2 + seed * 0.61);
    counter = stanceShift;
  } else {
    // v10 (panel CHAR-2): the legacy WEIGHT SHIFT — walk/seated figures only.
    const idleClock = t / LIFE.weightMs + seed * 0.61;
    const idlePhase = idleClock % 1;
    const idleIdx = Math.floor(idleClock);
    const stanceDir = idleIdx % 2 === 0 ? 1 : -1;   // the weight alternates legs
    let idleK: number;                              // 0 = neutral, 1 = full contrapposto
    if (idlePhase < 0.58) idleK = 1;
    else if (idlePhase < 0.65) idleK = 1 - easeInOutSine((idlePhase - 0.58) / 0.07);
    else if (idlePhase < 0.95) idleK = 0;
    else idleK = easeInOutSine((idlePhase - 0.95) / 0.05);
    const holdK = idleIdx % 3 === 2 ? 0.8 : 1;      // every 3rd cycle runs quieter
    counter = stanceDir * idleK * holdK;
    ctx.translate(stanceDir * AMP.weightShift * idleK * holdK, 0);
    ctx.rotate(Math.sin(t / 6200 + seed * 0.9) * 0.003);
  }
  // the pose-level contrapposto offsets (applied on a COPY — callers'
  // pose objects are never mutated)
  // PANEL ACCEPTANCE (audit FIX 5 — THE RE-GRIP): a slow 3.1s finger flex
  // shared by both hands (phase-shifted per seed). Between sentence springs
  // the hands never freeze as rigid glyphs — the fingers breathe.
  const grip = 1 + 0.16 * Math.sin(t / 3100 + seed * 2.1);
  const pose: import('./stickman').Pose = {
    ...pose0,
    lAU: pose0.lAU - counter * AMP.shoulderCounterDeg,
    rAU: pose0.rAU + counter * AMP.shoulderCounterDeg,
    // A7 FIX (100-JUDGE PANEL REPORT §2.1 — THE RE-SETTLE): the head and
    // torso RE-SETTLE after every accent — a small counter-lean under the
    // gesture's smear (the strike's follow-through the report names). The
    // body answers the accent instead of returning to the same pose two
    // seconds running. Pure function of the rig's own smear term.
    lean: (pose0.lean ?? 0) - (r.smear ?? 0) * 1.5
      - (standingIdle ? stanceShift * 1.3 : 0),   // UPG-1: the torso counter-tilts 1.3° against the hip drift
  };
  // BLUEPRINT Phase 2: the two rotation terms the rig never had —
  // PELVIS TILT (the hip line tilts; the torso grows from the tilted
  // pelvis) and SHOULDER TILT (the shoulder anchors counter it). Walked
  // figures carry them from walkPose; idle poses default to 0.
  const hipT = (pose.pelvisTilt ?? 0) * D2R;
  const shT = (pose.shoulderTilt ?? 0) * D2R;
  // ── RG-1 / RG-2 / U3 (visual review 2026-12 — THE ONE-SIDED HINGE LAW):
  // the rig's joints are hinges, not ball joints, and every hinge bends
  // ONE way. The review photographed the violations at hero scale:
  // shins sweeping BACKWARD like a flamingo (the knee bending the wrong
  // direction) and the raised forearm folding up-then-down through the
  // straight line (the elbow crossing its own hinge). Both are now
  // geometrically impossible:
  //   knee  — relative shin angle ρ = shin − thigh stays in [−135°, +8°]
  //           (the shin may only trail the thigh — the knee seats forward);
  //   elbow — relative forearm angle ρ stays within ±150° (the hinge may
  //           fold EITHER way — the crossed-arms vocabulary legitimately
  //           folds one forearm to −135° — but the straight-through fold
  //           past 150°, which is what rendered as the wire zigzag, is
  //           geometrically impossible).
  // Pure functions of the incoming pose — scrub-safe, flip-safe (the
  // mirror is a canvas transform; local joint space is untouched), and
  // walk-cycle values sit inside both bands so the stride is untouched.
  const normRel = (aL: number, aU: number): number => {
    let d = (aL - aU) % 360;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    return d;
  };
  const clampRel = (aU: number, aL: number, lo: number, hi: number): number =>
    aU + Math.max(lo, Math.min(hi, normRel(aL, aU)));
  pose.lLL = clampRel(pose.lLU, pose.lLL, -135, 8);
  pose.rLL = clampRel(pose.rLU, pose.rLL, -135, 8);
  pose.lAL = clampRel(pose.lAU, pose.lAL, -150, 150);
  pose.rAL = clampRel(pose.rAU, pose.rAL, -150, 150);
  // PANEL-12 / P0-5 (report §12.5): PROPORTIONS — shorter legs, bigger
  // head, stockier torso. TORSO 96→88, U_LEG 72→64, L_LEG 66→58: the v2
  // figure was 7.2 heads tall on pin legs — the panel read "coat hanger".
  // The new stack is ~6.4 heads and reads "person". Head stroke 8→9 so
  // the face keeps its ink weight at the shorter scale.
  // PLAYBOOK P1 (report §8.1 — 5.0-5.2 HEADS): Becker-grade cartoon hosts
  // run 4.5-5.5 heads with a chest nearly double the waist. Legs drop to
  // 54/50, torso to 78 — the stack is now ~5.1 heads and the figure
  // reads "a character" before "a stick". Chest rises below (17→22).
  // U6 (market review §3.1 — ONE STEP STOUTER): legs 54/50 → 50/46,
  // torso 78 → 84, HEAD_SHRINK 0.71 → 0.78 (the face grows visually while
  // the skull stays in the premium band; screen-space face floors are
  // unchanged). The stack lands ~4.7 heads — inside the playbook's own
  // caricature band — and the bigger mass makes the walk plant squash
  // read at the feed.
  const U_LEG = 50, L_LEG = 46, TORSO = 84, U_ARM = 58, L_ARM = 54;
  const pelvisY = -U_LEG - L_LEG + pose.rootY;
  // BLUEPRINT Phase 2: the hip anchors ride the pelvis tilt — right hip
  // rises when pelvisTilt is positive (weight onto the left leg), left
  // hip drops; the torso grows from the tilted hip line (its lean picks
  // up half the tilt) so the upper body answers the hips.
  // CA-3 (fix-run 2026-12 — THE HIP LINE ROCKS): the tilt pair rode ±7°
  // but the drawn hip rise was sin(tilt)·6.5 ≈ ±0.8 rig units — sub-pixel
  // at the wide rung, which is why the review's walk strip read "no hip
  // rotation". The rise lifts to 10.5: the hip line visibly rocks ±1.8
  // rig units (±5px at the wide rig) and the stride reads as weight
  // transferring, not legs on a frontal torso.
  const hipRise = Math.sin(hipT) * 10.5;
  // UPG-1: the stance drift moves the hips 4.2 rig-units × (scale/2.6)
  // screen-space (the report's law) — in LOCAL units: 4.2/2.6 (the final
  // ctx.scale(scale) makes screen = local × scale).
  const stanceDx = standingIdle ? stanceShift * (4.2 / 2.6) : 0;
  // the foot TARGETS are fixed first (FK from the unshifted hips — the
  // pinned feet the report's IK asks for), then the hips shift and the
  // legs re-solve onto them. The local solve allows FULL extension
  // (max = U+L, no −2 clamp): standing legs are straight, and a clamped
  // solve would lift the planted foot off the floor line.
  const legTarget = (hx: number, hy: number, aU: number, aL: number, lift: number) => ({
    ex: hx + Math.sin(aU * D2R) * U_LEG + Math.sin(aL * D2R) * L_LEG,
    ey: hy + Math.cos(aU * D2R) * U_LEG + Math.cos(aL * D2R) * L_LEG - lift,
  });
  const farFootT = legTarget(-6 * Math.cos(hipT), pelvisY + hipRise, pose.lLU, pose.lLL, pose.lLift ?? 0);
  const nearFootT = legTarget(6 * Math.cos(hipT), pelvisY - hipRise, pose.rLU, pose.rLL, pose.rLift ?? 0);
  const hipLX = -6 * Math.cos(hipT) + stanceDx, hipRX = 6 * Math.cos(hipT) + stanceDx;
  const hipLY = pelvisY + hipRise, hipRY = pelvisY - hipRise;
  if (standingIdle) {
    const legIk = (sx: number, sy: number, tx: number, ty: number): { aU: number; aL: number } => {
      const dx = tx - sx, dy = ty - sy;
      const d = Math.max(12, Math.min(U_LEG + L_LEG, Math.hypot(dx, dy)));
      const base = Math.atan2(dx, dy);
      const cosA = Math.max(-1, Math.min(1, (U_LEG * U_LEG + d * d - L_LEG * L_LEG) / (2 * U_LEG * d)));
      const A = Math.acos(cosA);
      const aU = base + A;                    // knee seats forward (+x, facing side)
      const ex = sx + Math.sin(aU) * U_LEG;
      const ey = sy + Math.cos(aU) * U_LEG;
      const aL = Math.atan2(tx - ex, ty - ey);
      return { aU: (aU * 180) / Math.PI, aL: (aL * 180) / Math.PI };
    };
    const farSolve = legIk(hipLX, hipLY, farFootT.ex, farFootT.ey);
    const nearSolve = legIk(hipRX, hipRY, nearFootT.ex, nearFootT.ey);
    pose.lLU = farSolve.aU; pose.lLL = farSolve.aL;
    pose.rLU = nearSolve.aU; pose.rLL = nearSolve.aL;
  }
  const leanR2 = pose.lean * D2R + hipT * 0.5;
  const leanR = leanR2;
  const neckX = Math.sin(leanR2) * TORSO;
  const neckY = (hipLY + hipRY) / 2 - Math.cos(leanR2) * TORSO;

  // ground (v2 layered shadow; P3-2 skew + P3-3 one-light offset inside)
  // AUDIT-ROUND-2 (fix 19): the shadow belongs to the FAR pass — it grounds
  // the figure behind anything the caller interposes between the phases.
  if ((r.shadow ?? 1) > 0 && drawFar) groundShadowV2(ctx, 0, 0, 1, r.shadowSkew ?? 0, r.shadowRot ?? 0);

  const ink = PALETTE.ink;
  // AUDIT-ROUND-3 (Fix 1 — ONE INK): the two-tone split (#3A4A45 far vs
  // #1F3328 near, at different widths) was read by two independent
  // judges as a rigging error — "the legs are two different widths with
  // no knee articulation" / "an un-clipped alpha or a badly masked
  // second limb". What was designed as atmospheric perspective read as
  // a defect at both scales. Depth now comes from the WIDTH step alone
  // (the INK register's far/near taper difference) plus overlap and the
  // knuckle joints — ONE silhouette value per character, the Alan
  // Becker rule the panel set as the reference standard.
  const farInk = ink;
  // AUDIT-3 / Walk 3.0 (§2.6): the shoe PITCHES with the stride (lToe/rToe
  // from walkPose) — heel-strike (toe up) through toe-off (toe down).
  // BLUEPRINT Phase 2 (report §11): the 18x8.5 ELLIPSE becomes a DRAWN
  // WEDGE with a heel counter, instep and toe box. Rotates about the
  // ankle; the sole rides the ground line.
  // AUDIT-ROUND-2 (fix 12 — WALK EXTREMES): the lever lengthens 29 → 36px
  // (AMP.shoeLeverPx) — the ±40° toe roll finally has a lever arm you can
  // SEE at any host scale (the old 29px read as a paddle at 320px).
  const shoeWedge = (f: { ex: number; ey: number }, rotDeg = 0): void => {
    ctx.save();
    ctx.translate(f.ex, f.ey - 4);
    ctx.rotate(rotDeg * D2R);
    // C9 (Market-Standard Visual Audit — THE VANISHING FEET): the 2.4%-of-
    // height wedge could not anchor the figure against the room — several
    // evidence frames show the figure hovering over the floor. The oxford
    // grows a full step (working 0.74 → 0.92, hero 0.85 → 1.05) and gains
    // height (a real heel counter and sole), and draws in TRUE oxford
    // black — the near-black ground anchor the value law wants (C8's
    // extremities-last). The old ivory fill (col = the ink register) died
    // here; the comment below always claimed black-patina leather.
    ctx.scale(scale < 1.4 ? 0.92 : 1.05, scale < 1.4 ? 0.92 : 1.05);
    // C9 — THE FOOT OWNS ITS CONTACT: a tight dark ellipse directly under
    // this shoe, inside the ambient patch — per-foot anchoring, not one
    // shared blur. The float read dies here.
    ctx.fillStyle = rgba(PALETTE.shadow, 0.42);
    ctx.beginPath();
    ctx.ellipse(5, 8.5, 27, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = SUIT.shoe;
    ctx.beginPath();
    // THE OXFORD — a low polished dress shoe with a heel counter, instep
    // and toe box, one champagne welt line and a specular glint on the
    // toe cap. Black-patina leather that answers the boardroom floor.
    ctx.moveTo(-9, -5);
    ctx.quadraticCurveTo(-13, 1.5, -9.2, 7.4);
    ctx.lineTo(16, 8.8);
    ctx.quadraticCurveTo(23.5, 8.6, 25.4, 5.2);
    ctx.quadraticCurveTo(26.2, 1.8, 20, 0.2);
    ctx.quadraticCurveTo(6, -2.8, -9, -5);
    ctx.closePath();
    ctx.fill();
    // the specular glint — the polish catches the key light on the toe
    // U4f (Counsellor fix pack — NO SNEAKER STRIPE): the full-length
    // champagne welt + the toe arc read as a gold sneaker stripe at every
    // scale (the audit's conviction). Oxford polish is heel/toe specular,
    // not a stripe: the full-length welt retires; a SHORT heel-side stitch
    // hint (the real welt is at the heel) and the heel/toe speculars remain.
    ctx.strokeStyle = rgba('#F2E7D0', 0.55);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6.2, 1.2);
    ctx.quadraticCurveTo(-3.2, 1.0, -0.4, 2.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(17.5, 2.4);
    ctx.quadraticCurveTo(21.0, 2.0, 23.4, 3.6);
    ctx.stroke();
    // the heel-side welt stitch — a whisper, not a stripe
    ctx.strokeStyle = rgba(PALETTE.gold, 0.28);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-7.6, 5.6);
    ctx.quadraticCurveTo(-2.4, 6.4, 3.2, 6.1);
    ctx.stroke();
    // the ground-contact sole line — ALWAYS legible (0.9 alpha)
    ctx.strokeStyle = rgba(PALETTE.shadow, 0.9);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8.4, 7.6);
    ctx.quadraticCurveTo(7.4, 8.8, 23.2, 6.6);
    ctx.stroke();
    ctx.restore();
  };
  let farFoot: { ex: number; ey: number } | null = null;
  // PHASE 2 cast props: the FAR hand's solved position, hoisted out of the
  // far pass so the briefcase/lunchbox (drawn after the near arm) can ride it.
  let farHandRef: { ex: number; ey: number } | null = null;
  // PREMIUM UPGRADE C2: TORSO AS SHAPED CAPSULE. The single taper (a spine
  // line that widens) is replaced with a filled path: chest bulge, waist
  // narrowing, hip block, shoulder caps. The figure gains silhouette mass
  // the camera can frame and the light can hit. A taper reads as a line;
  // a capsule reads as a body.
  // (100-JUDGE REPORT fix A3 hoisted the variant flags above the limbs —
  // the rolled sleeves reference `prof` at the far-arm draw, which
  // precedes the torso block.)
  const prof = r.variant === 'prof';
  // 100-JUDGE PANEL / Phase 1 item 4 — CAST BY SILHOUETTE: the worker's
  // flat cap (report: "the worker gets a cap"). Drawn on the becker
  // head's crown: a brim bar + a soft dome, both in the head's own ink
  // with an ivory brim-edge line so the cap reads as a DIFFERENT
  // silhouette at 320px — the ownerWorker pair becomes cast, not copies.
  const worker = r.variant === 'worker';
  // U2 (market review Table 5 — WEIGHT THE WORKING LIMBS): one taper per
  // camera distance.
  // A1 FIX (100-JUDGE PANEL REPORT §2.1 — SCARECROW PROPORTIONS): the hard
  // rig<1.4 switch left the 1.4-2.0 band — where most side hosts stage —
  // on the thin hero register: wire arms under a large head, the torso
  // capsule floating on string. The two registers now BLEND on a smooth
  // curve over rig 1.2→2.2 (zero = the full working mass at side-host
  // stagings, one = the hero register at editorial close-ups), so limb
  // mass holds ~constant as a share of head mass at EVERY camera
  // distance — the Becker-grade standard the report prescribes — with no
  // visible register step at any staging. Pure function of scale.
  const regT = easeInOutSine(clamp01((scale - 1.2) / 1.0));
  const blendTaper = (w: [number, number, number], h: [number, number, number]): [number, number, number] =>
    [w[0] + (h[0] - w[0]) * regT, w[1] + (h[1] - w[1]) * regT, w[2] + (h[2] - w[2]) * regT];
  // FIX (visual review 2026-12 — THE SLEEVE THAT DIES AT SCALE): the suited
  // arm taper is a narrow ribbon — at mid/feed rig the navy mass falls below
  // the ivory contour's width and the arm reads as a bare ivory stick with a
  // floating mitten (pixel-measured on the hook-value walk-in: the sleeve
  // owned ~3% of its own limb box). The suited register multiplies the arm
  // taper 1.45× so the jacket cloth carries the limb at every camera
  // distance; prof/worker keep their one-ink limbs untouched.
  const suitedEarly = !prof && !worker;
  const armMass = (t: [number, number, number]): [number, number, number] =>
    suitedEarly ? [t[0] * 1.45, t[1] * 1.45, t[2] * 1.45] : t;
  const IKr = {
    armNear: armMass(blendTaper(INK_WORKING.armNear, INK.armNear)),
    armFar: armMass(blendTaper(INK_WORKING.armFar, INK.armFar)),
    legNear: blendTaper(INK_WORKING.legNear, INK.legNear),
    legFar: blendTaper(INK_WORKING.legFar, INK.legFar),
  };
  // ── C1 — THE TAILORED SUIT, LIMB REGISTER ──────────────────────────
  // The suited host dresses all four limbs: jacket-navy sleeves,
  // trouser-navy legs, the ivory shirt cuff at every wrist, oxford-black
  // shoes, one drawn ivory contour on every garment mass. The prof and
  // the worker keep the one-ink register — different PEOPLE, not the
  // brand. ONE garment value per limb pair (the one-ink rule survives
  // INSIDE the clothes); depth is width + overlap + the knuckles.
  const suited = suitedEarly;
  const suitArmCol = suited ? SUIT.sleeve : ink;
  // F3 (visual audit — THE FAR HAND IS NOT A FLOATING MITTEN): the far
  // sleeve drew in the jacket's own cloth (#16273C) against the trousers
  // (#111B2A) — under that ΔL the far arm's line died and the ivory hand
  // read as a detached white ball at the hip (the rig's most common
  // staging, verified on consecutive motion frames). The far cloth lifts
  // one value step toward the key light and the far limb's drawn contour
  // widens 1.4× (below) — the sleeve reads as an arm at every certified
  // rig, and the hand reconnects to the shoulder.
  const suitFarArmCol = suited ? '#1C3049' : farInk;
  const suitLegCol = suited ? SUIT.trouser : ink;
  const suitFarLegCol = suited ? SUIT.trouser : farInk;
  // R-1 (market-standard visual audit — THE FEED-PROOF SUIT, fixes A-1): the
  // screen-constant ivory garment line made thin limb masses read as white
  // line-art at the 320px feed. The contour is now keyed to the rig ladder:
  // hero keeps the full drawn-line register (2.2/rig), cameo draws half the
  // line (1.4/rig), and below 1.4 the garment MASS is the silhouette — the
  // contour drops entirely (fillFirst). One plan, every rig, no per-scene
  // hand-tuning. The torso outline consumes the same plan's torsoAlpha.
  const cp = contourPlanForRig(scale);
  const limbContourW = suited ? cp.limbW : 0;
  /** C1 — THE SHIRT CUFF: a crisp ivory band where the sleeve ends, so
   *  the hand reads as skin at a tailored cuff — never a bare tube. */
  // U-7 (Market-Standard Visual Audit): the WRIST BREAK — an ivory pinch
  // line across the sleeve just behind the hand, drawn AFTER the cuff band
  // (inside handGlyph it sits UNDER the cuff and vanishes — the panel's
  // residual finding). Screen-floored width; rig >= 1.5 only.
  const drawWristBreak = (hx: number, hy: number, aLdeg: number): void => {
    // U5 final (panel pass 2): RETIRED at every rig — even at hero close-ups
    // the transverse ivory stroke behind the hand contributed to the
    // 'bar + ball' dumbbell read the audit convicted (the seated cuff band
    // already separates hand from sleeve; the break was a second bar).
    void hx; void hy; void aLdeg;
  };
  const drawWristCuff = (hx: number, hy: number, aLdeg: number, wristW: number): void => {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(aLdeg * D2R);
    ctx.fillStyle = SUIT.cuff;
    // R-2: the cuff bar's height cuts to the pack's cuffH — the ivory band
    // was half of the hand's own mass (the "mitten-plus-cuff" bright mass);
    // at 0.68 of the shipped height it reads as a shirt cuff, not a glove gauntlet.
    const cuffK = HAND_V3.cuffH / 0.5; // 0.68 — the height scale vs the shipped band
    // U5 (Market-Standard Visual Audit — HANDS v4, ONE WRIST ONE HAND): the
    // transverse ivory bar sat one wrist-length BEHIND the palm — bar and
    // ball read as a dumbbell / rolled paper / IV drip at every working
    // scale (the audit's S-05, the single biggest 'cheap stick-figure' tell
    // left). The band NARROWS to the report's 0.5x-wrist sliver and SEATS
    // INTO the forearm touching the palm's back edge: cuff and hand fuse
    // into ONE silhouette — a tailored seam, not a separate prop.
    // Panel pass 3: the 1.0x band still poked out as a second pill at hero
    // rigs (the palm mass runs 0.59x at hero) — 0.55x wide × 0.80x tall,
    // right edge at the palm's back edge.
    roundRect(ctx, -wristW * 0.95, -wristW * 0.40 * cuffK, wristW * 0.75, wristW * 0.80 * cuffK, wristW * 0.22);
    ctx.fill();
    ctx.restore();
  };
  if (drawFar) {
    ctx.save();
    ctx.globalAlpha = alpha;
    // BLUEPRINT Phase 2 (report §11, INK register): the phone feed rewards
    // DARK MASS on pale ground — limb weights rise so the figure carries
    // the frame's identity at 320px (far leg 12/10/9 -> 17/13/10, far arm
    // 9/8/7 -> 13/10/8).
    farFoot = limb2(ctx, hipLX, hipLY, pose.lLU, pose.lLL, U_LEG, L_LEG, IKr.legFar[0], IKr.legFar[1], IKr.legFar[2], suitFarLegCol, pose.lLift ?? 0, 1.14, limbContourW); // iter-3: knee mass; C1: the trouser garment
    if (farFoot) bbTouch(farFoot.ex, farFoot.ey, 24); // PHASE 3 bbox: far shoe
    // 100-JUDGE AUDIT (Part 9.3 — COUNTER-ARM SECONDARY MOTION). When the
    // near arm gestures (smear > 0), the far arm should counter-balance —
    // a small opposite-direction movement that maintains body balance.
    // Premium character animation never freezes the off-arm; it answers
    // the gesture. The counter is 40% of the near arm's accent, opposing
    // direction — body balance reads as "a real gesture", not "a pose".
    const counterSmear = (r.smear ?? 0) * 0.40;
    const farAU = pose.lAU + counterSmear * 8;   // small upward counter
    const farAL = pose.lAL - counterSmear * 12;  // small outward counter
    const farHand = limb2(ctx, neckX - 4 + Math.sin(shT) * -6, neckY + 3 + Math.sin(shT) * 13 - (pose.shoulderDrop ?? 0) * 0.6, farAU, farAL, U_ARM, L_ARM, IKr.armFar[0], IKr.armFar[1], IKr.armFar[2], suitFarArmCol, 0, 0.92, limbContourW * 1.4); // iter-3: elbow mass; C1: the jacket sleeve · F3: the far contour widens so the sleeve reads // CA-3: the shoulder line's counter-tilt rides at the visible register
    // U4b (Counsellor fix pack — THE SHOULDER BRIDGE): the sleeve's base and
    // the jacket's shoulder line left a visible gap at raised gestures (the
    // audit's "sleeves hover / arms detach"). A shoulder-cap disc in the
    // sleeve's own color anchors each arm to its socket BEFORE the limb
    // draws — the sleeve now grows out of the jacket, at every rig.
    ctx.fillStyle = suitFarArmCol;
    ctx.beginPath();
    ctx.arc(neckX - 4 + Math.sin(shT) * -6, neckY + 4 + Math.sin(shT) * 13 - (pose.shoulderDrop ?? 0) * 0.6, 13, 0, Math.PI * 2);
    ctx.fill();
    farHandRef = farHand;
    bbTouch(farHand.ex, farHand.ey, 18); // PHASE 3 bbox: far hand glyph
    // 100-JUDGE PANEL REPORT (fix A3 — THE ROLLED SLEEVE, far arm): the
    // torso gold runs out mid-upper-arm in a slightly wider #A8851B band —
    // the silhouette reads "gold workshirt with pushed-up sleeves" over an
    // ink arm, not a bare mustard capsule. Drawn UNDER the torso (before
    // it), so the sleeve root tucks into the shoulder like real clothing.
    // C3 FIX (market review §2.1 — FOUR MUDDY GOLDS): the bronze cuff band
    // is RETIRED. The torso is two tones (ink limbs + the gold vest over a
    // dark tee); every extra warm band on the arms was a fourth gold that
    // blurred the silhouette into "hoodie with a bag" at 1080p and a tan
    // blob at 320px. Ink arms, clean shoulders.
    // C1: the sleeve ends at the shirt cuff — the tailored break — then
    // the ivory hand.
    if (suited) drawWristCuff(farHand.ex, farHand.ey, farAL, IKr.armFar[2]);
    drawWristBreak(farHand.ex, farHand.ey, farAL);
    handGlyph(ctx, farHand.ex, farHand.ey, farAL, 15, ink, scale, pose.lHand, grip); // PHASE-1: the far hand runs the same mitten glyph — one hand language at every scale
    // AUDIT-2 / 0.1: the far shoe steps with its limb — C1: oxford black,
    // the near-black ground anchor.
    shoeWedge(farFoot, pose.lToe ?? 0);
    ctx.restore();
  }
  if (!drawRest) { ctx.restore(); ctx.restore(); return; }

  // NEAR leg (support) — P0-3: both feet now get a shoe, slightly
  // oversized and forward-set.
  // BLUEPRINT Phase 2 (INK): near leg 15/12/10 -> 21/16/12 — the support
  // leg is the figure's anchor mass.
  const nearFoot = limb2(ctx, hipRX, hipRY, pose.rLU, pose.rLL, U_LEG, L_LEG, IKr.legNear[0], IKr.legNear[1], IKr.legNear[2], suitLegCol, pose.rLift ?? 0, 1.14, limbContourW); // iter-3: knee mass; C1: the trouser garment
  bbTouch(nearFoot.ex, nearFoot.ey, 24); // PHASE 3 bbox: near shoe
  shoeWedge(nearFoot, pose.rToe ?? 0);

  // 100-JUDGE PANEL / Phase 2 item 2 — LEG SMEARS ON THE RUN (report §6
  // Phase 2, p.14: "allow leg smears on the run"). The arm smear draws
  // ONE elongated mass along the swept arc (see the near-arm smear
  // below); the LEG version uses the same grammar on the near leg: the
  // swing leg reconstructs its position one stride-swing ago (rLL
  // minus the swing amplitude) and ONE taper spans previous-foot →
  // past-current-foot at 0.4 alpha. Fires only when the caller passes
  // legSmear (the run's flight window / mid-stride events) — walks keep
  // their planted-foot clarity, runs read as velocity.
  if ((r.legSmear ?? 0) > 0.12) {
    const lsm = clamp01(r.legSmear ?? 0);
    const aU4 = pose.rLU * D2R;
    const aL4 = pose.rLL * D2R;
    // the foot NOW
    const fex = hipRX + Math.sin(aU4) * U_LEG + Math.sin(aL4) * L_LEG;
    const fey = hipRY + Math.cos(aU4) * U_LEG + Math.cos(aL4) * L_LEG - (pose.rLift ?? 0);
    // the foot a half-swing ago (the swing term the walk/run math adds)
    const swingAgo = (aL4 - 34 * D2R * lsm);
    const fpx = hipRX + Math.sin(aU4) * U_LEG + Math.sin(swingAgo) * L_LEG;
    const fpy = hipRY + Math.cos(aU4) * U_LEG + Math.cos(swingAgo) * L_LEG;
    // PHASE-5 FIX (D-09 — THE GRAY CLOUD): the single 0.26-alpha taper
    // spanned the whole swept arc as ONE translucent mass — on stills it
    // read as a gray cloud parked behind the leg, exactly the smear-ghost
    // critique. The echo is now DRAWN: three thin speed-lines riding the
    // arc's normal offsets, gaps between them, each tapered hard toward
    // the trail — velocity carried by line structure (the Preston Blair
    // speed-line convention), not by a translucent plank. Total ink is
    // lower than the old mass; the motion read is stronger.
    ctx.save();
    const nxs = -(fey - fpy), nys = (fex - fpx);
    const nl = Math.hypot(nxs, nys) || 1;
    // F-05 / U-06: ONE fused echo at 0.20 alpha (was three speed-lines at
    // 0.30/0.20) — the leg reads as directional blur, never as a second
    // leg pair.
    const offL = 8;
    ctx.globalAlpha = alpha * 0.20 * lsm;
    taper(ctx,
      fpx + nxs / nl * offL, fpy + nys / nl * offL,
      fex + (fex - fpx) * 0.10 + nxs / nl * offL, fey + (fey - fpy) * 0.10 + nys / nl * offL,
      IKr.legNear[1] * 0.5, IKr.legNear[2] * 0.25, ink);
    ctx.restore();
  }

  // PANEL-12 / P2-5 (report §14.5) — CONTACT DUST on foot-plant. Three
  // motes per plant, 200ms life, shadow-color at 0.25 alpha, keyed to the
  // walk phase (pure function of t — the ground participates in the walk).
  if (r.walkPhase !== undefined) {
    for (const c of [0, 0.5]) {
      const age = (((r.walkPhase - c) % 1) + 1) % 1;
      if (age >= 0.12) continue;
      const p = age / 0.12;
      const foot = c === 0 ? nearFoot : farFoot;
      if (!foot) continue;
      for (let k = 0; k < 3; k++) {
        const h = hash01(k * 7.3 + Math.floor(r.walkPhase * 2) * 13.1 + c * 100 + seed);
        const dir = k === 0 ? -1 : k === 1 ? 1 : 0.3;
        ctx.fillStyle = rgba(PALETTE.shadow, 0.25 * (1 - p));
        ctx.beginPath();
        ctx.arc(
          foot.ex + dir * (5 + 16 * p) * (0.5 + h * 0.5),
          foot.ey - 4 - 10 * p * h,
          4 * (1 - p * 0.45),
          0, Math.PI * 2
        );
        ctx.fill();
      }
    }
  }

  // PREMIUM UPGRADE C2: TORSO AS SHAPED CAPSULE. The single taper (a spine
  // line that widens) is replaced with a filled path: chest bulge, waist
  // narrowing, hip block, shoulder caps. The figure gains silhouette mass
  // the camera can frame and the light can hit. A taper reads as a line;
  // a capsule reads as a body. (prof/worker declared above the limbs —
  // see the A3 note.)
  // P1 scarf v3 (100-judge dossier): the tail escapes BACKWARD past the
  // shoulder and draws BEFORE the torso — the body occludes the root, the
  // cloth reads as worn AROUND the neck, and the gold bib read dies. The
  // wave is damped 0.5x: a short tail flicks, it does not whip.
  // C6 (Market-Standard Visual Audit — THE FIVE-GOLD FUSION): the SUITED
  // HOST retires the scarf entirely — the tie is the one gold at the
  // throat, and five stacked gold shapes fused into a necklace blob twice
  // convicted by this code's own history. The cast keeps the scarf (their
  // identity, not the brand's collar stack).
  if (r.scarf !== false && (prof || worker) && scale >= 0.9) {
    const talkEnv0 = r.talk ?? 0;
    // A6 (market review, defect A6 — THE SIGNATURE ACCESSORY RETURNS): the
    // tail's retirement left the brand's one cloth element as a neck knot —
    // twice convicted as "a stain" at side scale, invisible at feed scale.
    // The tail returns exactly as the P1 scarf v3 spec prescribes: a SHORT
    // flick that leaves the knot at shoulder height and travels BACK (rest
    // direction back-horizontal, bones 17/14, root 8.5 -> tip 3.2 units),
    // drawn here BEFORE the torso so the body occludes the root — the B3
    // strap-read is geometrically impossible (the ribbon never crosses the
    // chest). The verlet chain gives it the follow-through the knot never
    // had: the cloth lags the talk/walk clocks, overshoots and settles.
    scarfTail(ctx, neckX - 3, neckY + 2, 0, '#DCC084', '#8F7440',
      // A5 FIX (100-JUDGE PANEL REPORT §2.1 — THE SCARF FLICK): the tail's
      // anchor register now carries the accent strikes — on every gesture
      // smear the cloth flicks visibly (the follow-through the report
      // prescribes), so the brand's one cloth element answers the body's
      // emphasis beats instead of riding only the ambient clocks.
      t, seed, r.walkPhase !== undefined ? 1.6 : 1,
      1 + talkEnv0 * 1.2 + (r.smear ?? 0) * 2.5);
  }
  // UPGRADE P5 (visual audit — THE SIGNATURE CLOTH RENDERS, suited
  // register): the scarf flag is EXPLICIT on the suited figure — only the
  // cameo (rig >= 1.4) and the thumbnail pass true; undefined (every other
  // scene) keeps the C6 retirement. The flag draws the verlet TAIL alone:
  // C6's five-gold-fusion lesson stands (no knot, no collar band — the tie
  // stays the one gold at the throat), and the flick escapes BACKWARD past
  // the shoulder line drawn BEFORE the torso, so the body occludes the
  // root and the film's most-engineered cloth layer finally renders once.
  if (r.scarf === true && !prof && !worker && scale >= 1.4) {
    const talkEnv1 = r.talk ?? 0;
    // U1c (visual review 2026-12 — THE SCARF CROSSES THE RAISED ARM, flaw
    // CD-3): on wave/aha/thumbsUp the gold flick sat exactly across the
    // raised arm's base — the forearm read two-tone (navy upper, gold
    // lower), a broken limb on the film's last frame. Two changes: the
    // root migrates to the shoulder AWAY from the raised arm (the near
    // arm's side, read from its swing direction), and the tail's swing
    // amplitude clamps to 35% once an arm lifts past 60° — the flick stays
    // tucked at the shoulder line, the raised limb always owns its own
    // silhouette.
    const rAUv = pose.rAU ?? 0;
    const lAUv = pose.lAU ?? 0;
    const armUp = Math.max(Math.abs(rAUv), Math.abs(lAUv)) > 60;
    const raisedSide = Math.abs(rAUv) > 60 ? (Math.sign(Math.sin(rAUv * D2R)) || 1) : 0;
    const backX = raisedSide !== 0 ? -raisedSide : ((r.look ?? 0) < 0 ? 1 : -1);
    const swing = armUp ? 0.35 : 1;
    // RG-1: the stride-locked wind — each plant kicks the anchor back and
    // up; the chain's own damping turns the kick into sway-and-settle.
    const wp01 = r.walkPhase !== undefined ? (((r.walkPhase % 1) + 1) % 1) : 0;
    const kick = Math.pow(Math.max(0, Math.sin(wp01 * Math.PI * 2)), 3);
    scarfTail(ctx, neckX + backX * 20, neckY + 8, 0, '#DCC084', '#8F7440',
      t, seed, (r.walkPhase !== undefined ? 1.6 : 1) * swing,
      (1 + talkEnv1 * 1.2 + (r.smear ?? 0) * 2.5) * swing,
      { x: backX * 0.00055, y: 0.00035 },
      { x: -kick * 6 * backX, y: -kick * 3.5 });
  }
  {
    const tx0 = 0, ty0 = pelvisY + 4, tx1 = neckX, ty1 = neckY;
    const tdx = tx1 - tx0, tdy = ty1 - ty0;
    const tL = Math.hypot(tdx, tdy) || 1;
    const tnx = -tdy / tL, tny = tdx / tL;
    // half-widths at 4 key points: hips(0), waist(0.45), chest(0.75), shoulders(1.0)
    // PREMIUM UPGRADE M4: CHEST BREATHING. The chest widens ±4% on a 2.4s
    // breath cycle — the torso expands on inhale, narrows on exhale. Reads
    // as breathing, not as a vertical bob. The shoulders also rise 2px on
    // inhale (shoulderY offset below).
    const chestBreathe = 1 + Math.sin(t / LIFE.breathMs + seed * 3.1) * 0.04;
    // PLAYBOOK P2 (report §8.1 — DRAWN OUTLINE, NOT A FILLED CAPSULE):
    // Becker characters are read by their OUTLINES at 20px. Chest rises
    // 17→22 (a 2:1 chest-to-waist read) and the whole mass gains a 3.5px
    // ink outline path — the concave neck→trapezius→deltoid contour that
    // makes a filled shape read as a drawn body.
    // FP0 (Verdict P0 — TORSO +18%): the chest must read as a MASS at feed
    // scale — every torso half-width rises 18% (chest 22 -> 26, waist
    // 19 -> 22.4, prof widens with it) so the widened wedge carries the
    // frame's dark-mass band at every rig.
    // A4 FIX (100-JUDGE PANEL REPORT §2.1 — CAST BY MASS): the worker's
    // torso widens one step past the host's (a stockier silhouette), so
    // the ownerWorker pair reads as two PEOPLE by mass — the report's
    // "body width, not accessory alone" — before any prop or color.
    const wH0 = prof ? 20.6 : worker ? 19.4 : 17.7, wW0 = prof ? 15.3 : worker ? 14.5 : 13;
    const wC0 = (prof ? 28.3 : worker ? 27.0 : 26) * chestBreathe, wS0 = (prof ? 23.6 : worker ? 23.0 : 22.4) * chestBreathe;
    // U1b (visual review 2026-12 — THE SUIT READS AS A DRESS, flaw CD-1):
    // the suited profile pinched 26 → 13 half-widths at the waist and
    // flared back to 17.7 at the hip — an hourglass with a peplum hem. A
    // tailored jacket is a STRAIGHT BLOCK: the shoulders widest (the
    // shoulder bar), the chest one step under the bar, and the hem falls
    // to the hip with only a 2-3px taper (chest 24.0 → hip 22.0 across the
    // whole torso). prof/worker keep their own silhouettes (different
    // PEOPLE, not the brand — the cast-by-mass rule stands).
    const tailored = !prof && !worker;
    const wH = tailored ? 22.0 : wH0;
    const wW = tailored ? 22.6 : wW0;
    const wC = tailored ? 24.0 * chestBreathe : wC0;
    const wS = tailored ? 25.2 * chestBreathe : wS0;
    const rX = (h: number, w: number) => tdx * h + tnx * w;
    const rY = (h: number, w: number) => ty0 + tdy * h + tny * w;
    const lX = (h: number, w: number) => tdx * h - tnx * w;
    const lY = (h: number, w: number) => ty0 + tdy * h - tny * w;
    // 100-JUDGE PANEL / Phase 1 item 1 — THE CHOSEN-ONE COLOR (report
    // §6 Phase 1): "commit the host to a single silhouette color — the
    // film already owns gold; a goldDeep body mass with ink joints reads
    // premium and survives the feed." The host's torso mass becomes
    // goldDeep (#8F6E12) — one owned color, registered as a constant
    // (BODY_MASS) so every variant can reference the same identity.
    // Becker head, hands, shoe wedges and limb strokes stay ink — the
    // gold body is the thumbnail signature; ink keeps the joints, face
    // and silhouette edges so contrast never collapses. The prof variant
    // keeps its wider ink torso (a different PERSON — the coffee prof
    // is not the brand).
    // P1 (SIGNATURE IDENTITY): the torso mass draws in the dark bronze tee;
    // the GOLD VEST panel (h 0.40..0.98, ~38% of torso height, 2px ink
    // outline) layers over the chest, and the deep-V notch down its center
    // returns the tee — the two-tone read survives every scale the feed gate
    // tests. The prof keeps his ink torso (a different PERSON, not the brand).
    // FP0 (Verdict P0 — CAST BY VALUE): the worker stops sharing the host's
    // bronze tee — his torso mass drops to a lighter WARM GRAY-INK so the
    // ownerWorker pair differentiates by VALUE, not just by cap shape.
    const torsoMass = prof ? ink : worker ? '#5E5D57' : OUTFIT.tee;
    // the torso capsule path, reusable — the suit's chest layers CLIP to it
    const torsoPath = (): void => {
      ctx.beginPath();
      ctx.moveTo(rX(0, wH), rY(0, wH));
      ctx.quadraticCurveTo(rX(0.25, wH * 0.7), rY(0.25, wH * 0.7), rX(0.45, wW), rY(0.45, wW));
      ctx.quadraticCurveTo(rX(0.6, wW * 1.1), rY(0.6, wW * 1.1), rX(0.75, wC), rY(0.75, wC));
      ctx.quadraticCurveTo(rX(0.9, wC * 0.95), rY(0.9, wC * 0.95), rX(1.0, wS), rY(1.0, wS));
      ctx.lineTo(lX(1.0, wS), lY(1.0, wS));
      ctx.quadraticCurveTo(lX(0.9, wC * 0.95), lY(0.9, wC * 0.95), lX(0.75, wC), lY(0.75, wC));
      ctx.quadraticCurveTo(lX(0.6, wW * 1.1), lY(0.6, wW * 1.1), lX(0.45, wW), lY(0.45, wW));
      ctx.quadraticCurveTo(lX(0.25, wH * 0.7), lY(0.25, wH * 0.7), lX(0, wH), lY(0, wH));
      ctx.closePath();
    };
    // U1b (visual review 2026-12 — THE SHOULDER BAR): a squared coat bar
    // behind the neck line — the shoulder mass the "egg in a navy dress"
    // read was missing. Drawn UNDER the capsule so only the 5-unit
    // extensions past each deltoid and the sliver above the shoulder line
    // show: the silhouette gains a straight shoulder bar, the capsule's
    // own ink outline still owns the contour.
    if (tailored) {
      const syl = rY(1.0, 0);
      // CD-1 (review round): the coat bar extends 8 units past each deltoid
      // — the straight shoulder line the tailored read needs.
      const xl = Math.min(lX(1.0, wS), rX(1.0, wS)) - 8;
      const xr = Math.max(lX(1.0, wS), rX(1.0, wS)) + 8;
      ctx.fillStyle = torsoMass;
      ctx.beginPath();
      rrSub(ctx, xl, syl - wS * 0.34, xr - xl, wS * 0.62, 9);
      ctx.fill();
    }
    ctx.fillStyle = torsoMass;
    torsoPath();
    ctx.fill();
    // PLAYBOOK P2 — THE DRAWN OUTLINE: the same path stroked in ink at
    // 3.5px, with the neck→shoulder junctions pinched concave (the
    // trapezius read). A filled capsule reads as clip-art; a stroked
    // contour reads as drawn. Stroke runs INSIDE the fill edge so the
    // silhouette width is unchanged for the collision guard.
    // R-1 (market-standard visual audit): the outline's alpha rides the
    // rig ladder's contour plan — hero 0.70 (the drawn-ink look the repo
    // fought eleven audit rounds for), cameo 0.45, feed rigs skip the pass
    // entirely (the mass carries the silhouette at 320px).
    if (suited && cp.torsoAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = cp.torsoAlpha;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }
    // THE SUIT CHEST (replaces the vest panel): the shirt + tie + lapels
    // draw CLIPPED to the torso capsule — the tailored V is architecture
    // INSIDE the jacket silhouette, never a bib hanging outside it.
    // C7 (Market-Standard Visual Audit — GOWN → JACKET): the shipped V
    // started AT the collar and widened DOWN the chest — a strapless
    // evening gown with a pendant. A tailored jacket is built from a
    // NARROW shirt V (the tie fills it) that bottoms at a BUTTON STANCE,
    // a closed body below the button, notch lapels, and a shoulder line.
    // C6 (the five-gold fusion): ONE dominant gold at the throat (the tie
    // knot), separated by the shirt's ivory collar wings; the lapel
    // hairlines are a hero-rig detail only.
    if (!prof && !worker) {
      ctx.save();
      torsoPath();
      ctx.clip();
      // ── U-02 / F-01: THE SUIT COMMITS TO THREE SHAPES ──────────────
      // The audit's CRITICAL finding: at hero scale the chest stacked an
      // ivory chest-band + collar wings + a notch-lapel pair + a diamond
      // knot + a closure line + a button + a buttonhole + gold lapel
      // edges + a pocket square — eleven shapes fusing into a gold
      // ornament that reads as a crest, never as a suit. The market
      // standard for a signature costume is 2-3 committed shapes that
      // survive a close-up AND 320px (MrBeast mascots, Kurzgesagt's
      // birds, Sam O'Nella's professor). The chest now draws EXACTLY:
      //   1) the navy jacket (the torso mass itself)
      //   2) ONE ivory shirt triangle from collar to button stance,
      //      with a champagne tie = ONE flat knot + ONE tapered ribbon
      //   3) the lapels: two committed strokes — the only decoration
      // (report Part 3 U-02, drawCounsellorChest; report Part 2 F-01.)
      const apexH = 0.65;  // the STERNUM — the V stops here (U1b: the long
      // collar-to-hip white strip was half the dress read; a shirt triangle
      // ends at the sternum, the closed jacket owns everything below)
      // 2a) the shirt — ONE ivory triangle, collar → button stance.
      // CD-1 (visual review 2026-12): the shipped collar entry (wS*0.16)
      // was a slot, not a V — at hero scale the shirt read as a white
      // whisper between two navy masses. The collar opens to a real
      // dress-shirt spread (wS*0.30) so the ivory V carries the chest.
      ctx.fillStyle = OUTFIT.vest;
      ctx.beginPath();
      // CD-1 (review round): the collar spread widens to 0.42 of the
      // shoulder half-width — at hero rigs the shipped 0.30 read as a
      // sliver behind the presenting arm; a dress-shirt V owns ~40% of
      // the chest width at the collar.
      ctx.moveTo(rX(0.985, wS * 0.42), rY(0.985, wS * 0.42));
      ctx.lineTo(rX(apexH, 0.015 * wS), rY(apexH, 0.015 * wS));
      ctx.lineTo(lX(apexH, 0.015 * wS), lY(apexH, 0.015 * wS));
      ctx.lineTo(lX(0.985, wS * 0.42), lY(0.985, wS * 0.42));
      ctx.closePath();
      ctx.fill();
      // 2b) the tie — a flat knot band + ONE tapered ribbon ending in a
      // point above the button stance (no diamond, no blade polygons).
      // CD-1: the champagne-on-navy tie was the critique's "thin gold
      // whisper" — the ribbon widens a step (0.075 → 0.11 of wS) and the
      // fill lifts to the goldDisplay register with an ink hairline so the
      // throat's one gold reads as SOLID CLOTH at every rig.
      const knotW = wS * 0.13, knotH = wS * 0.085;
      ctx.fillStyle = '#DDBA72';
      ctx.strokeStyle = rgba('#1F3328', 0.55);
      ctx.lineWidth = 1.4 / scale;
      ctx.beginPath(); // the knot — a flat band across the collar, torso-aligned
      ctx.moveTo(rX(0.985, knotW * 0.5), rY(0.985, knotW * 0.5));
      ctx.lineTo(rX(0.985 - knotH / 84, knotW * 0.55), rY(0.985 - knotH / 84, knotW * 0.55));
      ctx.lineTo(lX(0.985 - knotH / 84, knotW * 0.55), lY(0.985 - knotH / 84, knotW * 0.55));
      ctx.lineTo(lX(0.985, knotW * 0.5), lY(0.985, knotW * 0.5));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const tieW = wS * 0.15;   // CD-1 (review round): the ribbon rides the wider V
      ctx.beginPath(); // the ribbon — tapers to a point just above the sternum
      ctx.moveTo(rX(0.93, knotW * 0.46), rY(0.93, knotW * 0.46));
      ctx.lineTo(lX(0.93, knotW * 0.46), lY(0.93, knotW * 0.46));
      ctx.lineTo(lX(0.72, tieW * 0.5), lY(0.72, tieW * 0.5));
      ctx.lineTo(rX(0.72, tieW * 0.5), rY(0.72, tieW * 0.5));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // 3) the lapels — two committed strokes (the ONLY decoration).
      // U1b: the 2.4px hairline vanished at the 320px feed (0.4px twin);
      // the lapel now rides a 5.2px screen-constant stroke so the jacket's
      // architecture survives every rig (the model sheet's lapel mass).
      // CD-1 (visual review 2026-12 — THE VERTICAL-DASH READ): the shipped
      // strokes ran collar → 0.70 at a nearly VERTICAL offset, so at hero
      // scale the lapels read as two white stick marks floating on the
      // mass. A notch lapel is a V that OPENS: from each collar point the
      // stroke angles INWARD to the button stance, then one short notch
      // stroke kicks OUT — the classic peak-and-notch silhouette.
      ctx.strokeStyle = rgba('#F1ECE1', 0.95);
      ctx.lineWidth = 6.0 / scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rX(0.985, wS * 0.44), rY(0.985, wS * 0.44));
      ctx.lineTo(rX(0.66, 0.05 * wS), rY(0.66, 0.05 * wS));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rX(0.66, 0.05 * wS), rY(0.66, 0.05 * wS));
      ctx.lineTo(rX(0.76, 0.34 * wS), rY(0.76, 0.34 * wS));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lX(0.985, wS * 0.44), lY(0.985, wS * 0.44));
      ctx.lineTo(lX(0.66, 0.05 * wS), lY(0.66, 0.05 * wS));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(lX(0.66, 0.05 * wS), lY(0.66, 0.05 * wS));
      ctx.lineTo(lX(0.76, 0.34 * wS), lY(0.76, 0.34 * wS));
      ctx.stroke();
      // CD-1 — THE HEM BREAK: the shipped mass ran collar → hip as one
      // bell (the critique's "amorphous poncho with a scalloped hem"). A
      // tailored jacket BREAKS at the hem: one screen-constant ink rule
      // across the mass at 0.94 torso height plus a centre vent notch —
      // the lower torso reads as the jacket's body over trousers, the
      // bell read dies.
      ctx.strokeStyle = rgba('#0A1420', 0.72);
      ctx.lineWidth = 3.4 / scale;
      ctx.beginPath();
      ctx.moveTo(rX(0.94, wS * 0.95), rY(0.94, wS * 0.95));
      ctx.lineTo(rX(0.94, -wS * 0.95), rY(0.94, -wS * 0.95));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rX(1.0, 0.02 * wS), rY(1.0, 0.02 * wS));
      ctx.lineTo(rX(0.88, 0.02 * wS), rY(0.88, 0.02 * wS));
      ctx.stroke();
      ctx.restore();
    }
    // UPG-2 (Premium Visual Review 2026-12 — THE BANKER'S COSTUME, flaw
    // CD-1): the adversarial 'prof' body was an unpainted duplicate of the
    // hero — "rendered head-to-toe in flat cream, like an unprimed
    // mannequin". The costume gives the variant its own identity at zero
    // new-rig cost, drawn keyed to the variant INSIDE the rig (the report's
    // in-tree integration) so it survives any rig scale or camera push:
    //   1) the charcoal pinstripe vest over the torso mass (clipped to the
    //      capsule, five champagne pinstripes, tapered to the hip);
    //   2) the garnet tie — the hero's tie colour INVERTED (the one gold
    //      at the Counsellor's throat becomes the banker's garnet);
    //   3) the flat cap over the hair crest (drawn in the head block
    //      below, charcoal — one step bluer than the worker's ink cap).
    if (prof) {
      ctx.save();
      torsoPath();
      ctx.clip();
      const wAt = (h: number): number =>
        h <= 0.45 ? wH + (wW - wH) * (h / 0.45)
        : h <= 0.75 ? wW + (wC - wW) * ((h - 0.45) / 0.3)
        : wC + (wS - wC) * ((h - 0.75) / 0.25);
      const vg = ctx.createLinearGradient(0, ty0 + tdy * 0.28, 0, ty0 + tdy);
      vg.addColorStop(0, '#333C48');
      vg.addColorStop(1, '#242C37');
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.moveTo(rX(0.28, wAt(0.28) * 0.98), rY(0.28, wAt(0.28) * 0.98));
      ctx.lineTo(rX(1.02, wAt(0.98) * 0.92), rY(1.02, wAt(0.98) * 0.92));
      ctx.lineTo(lX(1.02, wAt(0.98) * 0.92), lY(1.02, wAt(0.98) * 0.92));
      ctx.lineTo(lX(0.28, wAt(0.28) * 0.98), lY(0.28, wAt(0.28) * 0.98));
      ctx.closePath();
      ctx.fill();
      // the five champagne pinstripes — vertical in torso space, tapered
      // with the vest's own silhouette
      ctx.strokeStyle = rgba('#E4C78C', 0.40);
      ctx.lineWidth = Math.max(1.2, 1.6 / scale);
      for (const f of [-0.62, -0.31, 0, 0.31, 0.62]) {
        ctx.beginPath();
        ctx.moveTo(tx0 + tdx * 0.30 + tnx * wAt(0.30) * f, ty0 + tdy * 0.30 + tny * wAt(0.30) * f);
        ctx.lineTo(tx0 + tdx * 1.0 + tnx * wAt(1.0) * f * 0.9, ty0 + tdy * 1.0 + tny * wAt(1.0) * f * 0.9);
        ctx.stroke();
      }
      // the garnet tie — flat knot band + tapered ribbon (the hero tie's
      // geometry, the adversarial colour)
      const knotW2 = wS * 0.10, knotH2 = wS * 0.07;
      ctx.fillStyle = '#7E3038';
      ctx.beginPath();
      ctx.moveTo(rX(0.985, knotW2 * 0.5), rY(0.985, knotW2 * 0.5));
      ctx.lineTo(rX(0.985 - knotH2 / 84, knotW2 * 0.55), rY(0.985 - knotH2 / 84, knotW2 * 0.55));
      ctx.lineTo(lX(0.985 - knotH2 / 84, knotW2 * 0.55), lY(0.985 - knotH2 / 84, knotW2 * 0.55));
      ctx.lineTo(lX(0.985, knotW2 * 0.5), lY(0.985, knotW2 * 0.5));
      ctx.closePath();
      ctx.fill();
      const tieW2 = wS * 0.10;   // SB-1: the garnet tie reads at the wide rung (the panel's missing-tie catch)
      ctx.beginPath();
      ctx.moveTo(rX(0.93, knotW2 * 0.42), rY(0.93, knotW2 * 0.42));
      ctx.lineTo(lX(0.93, knotW2 * 0.42), lY(0.93, knotW2 * 0.42));
      ctx.lineTo(lX(0.66, tieW2 * 0.5), lY(0.66, tieW2 * 0.5));
      ctx.lineTo(rX(0.66, tieW2 * 0.5), rY(0.66, tieW2 * 0.5));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = prof || worker ? torsoMass : OUTFIT.tee;
    ctx.beginPath();
    ctx.arc(rX(0.92, wS * 0.6), rY(0.92, wS * 0.6), wS * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(lX(0.92, wS * 0.6), lY(0.92, wS * 0.6), wS * 0.45, 0, Math.PI * 2);
    ctx.fill();
    // C7 — THE SHOULDER LINE: a sleevehead seam on each cap, the tailored
    // junction where the sleeve meets the jacket (the third piece of real
    // jacket architecture the audit named: shoulder line, sleeve, stance)
    if (scale >= 1.2) {
      ctx.strokeStyle = mixHexLocal(OUTFIT.tee, '#0A1420', 0.45);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(rX(0.92, wS * 0.6), rY(0.92, wS * 0.6), wS * 0.33, -Math.PI * 0.92, -Math.PI * 0.08);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(lX(0.92, wS * 0.6), lY(0.92, wS * 0.6), wS * 0.33, -Math.PI * 0.92, -Math.PI * 0.08);
      ctx.stroke();
    }
    // hip block — a short horizontal bar at the pelvis for grounding
    // (tee tone: the vest ends above the waist; the pelvis is trouser/tee)
    ctx.fillStyle = torsoMass;
    ctx.beginPath();
    ctx.ellipse(tx0 + tdx * 0.08, ty0 + tdy * 0.08, wH * 1.1, wH * 0.45, Math.atan2(tdx, -tdy), 0, Math.PI * 2);
    ctx.fill();
    // 100-JUDGE PANEL REPORT (fix A3 — THE HEM): a 3px ink line across the
    // capsule's bottom edge — the gold mass becomes a hemmed garment
    // instead of a leotard. Skips the prof (ink torso: ink on ink).
    // U6 (Market-Standard Visual Audit — HEM IN CLOTH, NOT IVORY): the hem
    // drew in the ivory ink register — the BRIGHTEST mass on the lower
    // torso, reading as a white belt / waistband under the jacket (S-06).
    // The seam now draws in a darkened jacket-navy mix (the shoulder-line
    // seam family) at 2.2px: it reads as a seam in the cloth; the shirt
    // triangle, tie and lapels stay ivory.
    // Panel pass 3: the torso capsule's own ivory OUTLINE still traced the
    // bottom cap — the last ivory wedge at the hem. The bottom cap re-fills
    // in the cloth navy inside the capsule clip (the drawn outline lives on
    // everywhere else), then the cloth seam lands on it.
    if (!prof) {
      ctx.save();
      torsoPath();
      ctx.clip();
      ctx.fillStyle = torsoMass;
      const capTop = Math.min(lY(0.14, 0), rY(0.14, 0));
      const capBot = Math.max(lY(0, 0), rY(0, 0));
      ctx.fillRect(Math.min(lX(0, 0), rX(0, 0)) - 60, capTop - 4, Math.abs(rX(0, 0) - lX(0, 0)) + 120, capBot - capTop + 10);
      ctx.restore();
      ctx.strokeStyle = mixHexLocal(OUTFIT.tee, '#0A1420', 0.45);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(lX(0.045, wH * 0.86), lY(0.045, wH * 0.86));
      ctx.lineTo(rX(0.045, wH * 0.86), rY(0.045, wH * 0.86));
      ctx.stroke();
    }
  }
  // (AUDIT-ROUND-3, Fix 1: the torso rim light is RETIRED — the close-up
  // panel read it as "the white neck/chest stripe is unexplained - the
  // brightest value on the body and it's arbitrary". The body's light
  // logic now lives in the torso's own two-tone fill and the head's rim
  // edge only; no free-floating stripes.)
  // AUDIT-PHASE-2: SIGNATURE TORSO BAND — a gold band across the chest.
  // The host becomes identifiable by silhouette color in any thumbnail
  // or feed scroll (the Alan-Becker chosen-one-color rule). Brand-
  // reinforcing; rides the lean angle so it stays anatomically on the
  // chest through poses. Draws at 75% alpha so it never fights the
  // scarf's brand primacy.
  // Phase 1 item 1: the band RETIRES on the host — the torso mass now
  // IS the gold signature (BODY_MASS); a gold band on a gold body reads
  // as decoration. The scarf + knot remain the collar brand.
  if (r.scarf !== false && prof) {
    const bandY = pelvisY - TORSO * 0.55;
    const bandW = (INK.torso[0]) * 0.9 + 8;
    ctx.save();
    ctx.translate(neckX * 0.5, bandY);
    ctx.rotate(leanR2);
    ctx.fillStyle = rgba(PALETTE.gold, 0.75);
    ctx.beginPath();
    ctx.moveTo(-bandW, -6);
    ctx.lineTo(bandW, -6);
    ctx.lineTo(bandW * 0.85, 6);
    ctx.lineTo(-bandW * 0.85, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba(PALETTE.goldDeep, 0.5);
    ctx.fillRect(-bandW * 0.85, 4, bandW * 1.7, 2);
    ctx.restore();
  }

  // AUDIT-2 / 1.4 (report §10.2, C6) — THE COLLAR BREAK. The gold knot
  // flowed into the head circle with no separation ("the head looks
  // welded to clothing"). Two short tapered ink strokes flare from the
  // neck, and the knot drops 3px so background shows between chin,
  // collar and scarf: three tailored layers instead of one stack.
  if (r.scarf !== false) {
    taper(ctx, neckX - 4, neckY + 1, neckX - 13, neckY + 13, 7, 3.5, ink);
    taper(ctx, neckX + 4, neckY + 1, neckX + 13, neckY + 13, 7, 3.5, ink);
  }

  // gold scarf (brand) — P0-4: knot + the filled two-tone ribbon tail.
  // P1-4/P1-5 (report §12.5): wave amplitude couples to body motion — and
  // the walk coupling rises 1.8 → 3.2: at 1.8 the scarf only kept pace with
  // the stride; at 3.2 it ANSWERS it (the fabric trails each plant and
  // whips on the push-off — a secondary action that says "there is mass
  // and air here", the classic follow-through tell).
  // C6: the scarf knot + silk collar band draw for the CAST only — on the
  // suited host they were two of the five fusing gold shapes at the throat.
  if (prof || worker) {
    // B3 RE-SPEC (Visual Quality Audit §3.1): the knot compacts — the old
    // 13×8 ellipse + 26×11 collar band read as a chest plate at hero rigs.
    // A knot is a knot: 10×6.5 with a 20×9 collar wrap keeps the tied-scarf
    // read and lets the head/neck anatomy show.
    ctx.fillStyle = '#DCC084';
    ctx.beginPath();
    ctx.ellipse(neckX, neckY + 10, 10, 6.5, leanR * 0.6, 0, Math.PI * 2);
    ctx.fill();
    // v10 (panel CHAR-3): a deep-gold outline on the knot — at side-host
    // scale the solid knot read as "a stain"; the two-tone knot reads as
    // a tied silk cravat at any size.
    ctx.strokeStyle = '#8F7440';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(neckX, neckY + 10, 10, 6.5, leanR * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    // the silk collar — a champagne band around the neck base, drawn after
    // the torso so it sits ON the body (the tie knot above it).
    ctx.fillStyle = '#DCC084';
    roundRect(ctx, neckX - 10, neckY + 1, 20, 9, 4.5);
    ctx.fill();
    ctx.strokeStyle = '#8F7440';
    ctx.lineWidth = 2;
    roundRect(ctx, neckX - 10, neckY + 1, 20, 9, 4.5);
    ctx.stroke();
  }

  // NEAR arm — capture the hand so props ride it (v5, audit P1-3)
  // P1-4 (audit Table 3): the SHOULDER DROP — the near shoulder sinks by
  // pose.shoulderDrop (the wry slouch +4.5px, the warm chest-open lift
  // −3px). A silhouette-level emotion term: the shoulder LINE tilts, the
  // whole read changes shape, not just a brow angle.
  // 100-JUDGE VISUAL AUDIT (Phase 1 — FACE CRAFT AT SILHOUETTE SCALE): the
  // expression rig now drives the SHOULDERS too — skepticism sloughs the
  // shoulder line (+6 units, the "unimpressed" read), surprise hunches it
  // (−5, the flinch). The face's own channels (browRaise / browAngle) are
  // the single source, so face and silhouette can never disagree.
  const surpriseT = clamp01(((pose.browRaise ?? 0) - 0.55) / 0.45);
  const concernedT = clamp01(((pose.browAngle ?? 0) - 8) / 12);
  const exprDrop = concernedT * 6 - surpriseT * 5;
  const shDrop = (pose.shoulderDrop ?? 0) + exprDrop;
  // ── CONTACT VERBS: solve the near arm onto the scene's touch point ──
  // The shoulder anchor here replicates limb2's own start point 1:1 (the
  // same neck + shoulder-tilt + drop terms), so the SOLVED angles land the
  // rendered hand on the target. Everything the pose still owns (body,
  // legs, head, far arm, mouth) keeps animating — the hand stays planted
  // while the figure talks, which is the whole grammar.
  // P2 U7 (ARMS ANSWER THE STRIDE): the near-arm IK override is a PLANTED
  // grammar — it pins the swing arm to a contact point. While the figure
  // WALKS (walkPhase defined), the keyed stride owns the near arm: the
  // pose's contralateral swing (±33..-53°, the elbow folding with the
  // swing) renders instead of a static IK grip, so the strip test shows
  // alternating arm leads. Planted poses (no walkPhase) keep the IK.
  if (r.contact && r.walkPhase === undefined) {
    const shX2 = neckX + 4 + Math.sin(shT) * 4;
    const shY2 = neckY + 3 - Math.sin(shT) * 9 + shDrop;
    const flipS = r.flip ? -1 : 1;
    const tLx = ((r.contact.x - cx) / scale) * flipS;
    const tLy = (r.contact.y - groundY) / scale;
    // P2 (KILL THE RUBBER ARM): clamp the target to 94% of skeletal reach —
    // the elbow keeps a visible bend at every distance; full extension read
    // as rubber on the chartTwin reach. (Root shift above already closed the
    // long-distance gap; this clamp is the local guarantee.)
    const NATURAL = (U_ARM + L_ARM) * 0.94;
    const rigDist = Math.hypot(tLx - shX2, tLy - shY2) || 1;
    let tLx2 = rigDist > NATURAL ? shX2 + ((tLx - shX2) / rigDist) * NATURAL : tLx;
    let tLy2 = rigDist > NATURAL ? shY2 + ((tLy - shY2) / rigDist) * NATURAL : tLy;
    // A2 (market review, defect A2 — TOUCH NEVER PLATES): the wrist solved
    // onto the contact point drove the point glyph's 1.48×s fingertip INTO
    // the object and parked the palm mass ON its fill — the fists plating
    // the Nasdaq card, the pie wedge, the stat row and the Mag-7 bar. Touch
    // verbs now solve the FINGERTIP onto the point: the wrist target pulls
    // back along the approach axis by the glyph's own tip reach, so the tip
    // kisses the data (~6px inside) and the palm stays outside the edge.
    // Grip/fist contacts (holding, leaning, the K stem) keep the wrist solve.
    const handRaw = r.contact.hand ?? pose.rHand ?? 'mitten';
    const handMode = handRaw === 'palm' ? 'point' : handRaw;
    if (handMode === 'point') {
      const sG = Math.max(19, 20 / Math.max(0.5, scale));
      const pull = Math.min(sG * 1.48 - 6 / scale, Math.max(0, rigDist - 14));
      const dxA = tLx2 - shX2, dyA = tLy2 - shY2;
      const dA = Math.hypot(dxA, dyA) || 1;
      const pulled = Math.max(12, dA - pull);
      tLx2 = shX2 + (dxA / dA) * pulled;
      tLy2 = shY2 + (dyA / dA) * pulled;
    }
    const ik = armIk(shX2, shY2, tLx2, tLy2, U_ARM, L_ARM, r.contact.bend ?? 1);
    // Fix 5.7 (chartTwin — THE HAND ARRIVES WITH THE PEN): a contact that
    // switches on mid-scene must not teleport the arm — the hard-swap read
    // as a glitch is the exact defect the reaction-envelope round retired.
    // `easeAt` = the scene-ms the touch begins; the solved angles blend in
    // over the house 480ms easeOutCubic (the pose's own angles own the arm
    // until then). Before easeAt the contact rect still registers (the hand
    // is approaching its own target, not plating foreign content).
    if (r.contact.easeAt !== undefined) {
      const ep = clamp01((t - r.contact.easeAt) / 480);
      if (ep < 1) {
        const eb = easeOutCubic(ep);
        pose.rAU = lerp2(pose.rAU, ik.aU, eb);
        pose.rAL = lerp2(pose.rAL, ik.aL, eb);
        if (r.contact.hand) pose.rHand = r.contact.hand;
      } else {
        pose.rAU = ik.aU;
        pose.rAL = ik.aL;
        if (r.contact.hand) pose.rHand = r.contact.hand;
      }
    } else {
      pose.rAU = ik.aU;
      pose.rAL = ik.aL;
      if (r.contact.hand) pose.rHand = r.contact.hand;
    }
    // the hand's scene-space rect — guard-visible ('contact'), so it can
    // never plate the caption pill or the watermark even mid-gesture
    const hLx = shX2 + Math.sin(pose.rAU * D2R) * U_ARM + Math.sin(pose.rAL * D2R) * L_ARM;
    const hLy = shY2 + Math.cos(pose.rAU * D2R) * U_ARM + Math.cos(pose.rAL * D2R) * L_ARM;
    const hsx = cx + flipS * hLx * scale;
    const hsy = groundY + hLy * scale;
    registerRect(
      `contact@${Math.round(hsx)},${Math.round(hsy)}`,
      hsx - 30 * scale, hsy - 30 * scale, 60 * scale, 60 * scale,
      'contact'
    );
  }
  // ── 100-JUDGE PANEL / PHASE 2 item 2 — POINTAT, the clearance solve ──
  // The near arm is solved so the fingertip TERMINATES on the target rect's
  // boundary expanded by a 40-60px band (hash-picked per seed — one figure
  // holds one distance, scrub-stable), never inside it. strength mode parks
  // the arm on the boundary every frame; enforce mode only corrects the
  // pose when its own hand enters the zone. Out-of-reach: armIk's clamp
  // straightens the arm toward the point — the hand falls SHORT of the
  // boundary, which still respects "never inside".
  if (r.pointAt && !r.contact) {
    const shXp = neckX + 4 + Math.sin(shT) * 4;
    const shYp = neckY + 3 - Math.sin(shT) * 9 + shDrop;
    const flipP = r.flip ? -1 : 1;
    const pt = r.pointAt;
    // P2 (Verdict report — TOUCH MUST BE LEGIBLE): the verb decides the
    // band. point-at-TEXT keeps the 40-60px clearance (the pad never crowds
    // the letters); a TOUCH/BRACKET verb flips the sign — the fingertip
    // lands 4-8px INSIDE the target rect's edge (hash-picked, one figure
    // holds one overlap, scrub-stable), so the contact is physically ON the
    // data with the FP0 fingertip and the 0.42 press shadow sealing it.
    const cl = pt.touch
      ? -(4 + hash01(seed * 3.7 + 2.1) * 4)
      : 40 + hash01(seed * 7.31 + 1.7) * 20;
    // the figure's shoulder in SCENE space (the same mapping the contact
    // block inverts — rig → scene with flip)
    const shSceneX = cx + flipP * shXp * scale;
    const shSceneY = groundY + shYp * scale;
    // the pose's OWN hand in scene space (enforce mode's trigger test)
    const ownAL = pose.rAL * D2R;
    const ownAU = pose.rAU * D2R;
    const ownRx = shXp + Math.sin(ownAU) * U_ARM + Math.sin(ownAL) * L_ARM;
    const ownRy = shYp + Math.cos(ownAU) * U_ARM + Math.cos(ownAL) * L_ARM;
    const ownSceneX = cx + flipP * ownRx * scale;
    const ownSceneY = groundY + ownRy * scale;
    // nearest point on the EXPANDED rect to a scene point
    const exp = { x: pt.x - cl, y: pt.y - cl, w: pt.w + cl * 2, h: pt.h + cl * 2 };
    const nearOn = (sx2: number, sy2: number): { x: number; y: number; inside: boolean } => {
      const qx = Math.max(exp.x, Math.min(sx2, exp.x + exp.w));
      const qy = Math.max(exp.y, Math.min(sy2, exp.y + exp.h));
      const insideExp = qx === sx2 && qy === sy2;
      if (!insideExp) return { x: qx, y: qy, inside: false };
      // the point sits inside the expanded rect — push it out along the
      // point → rect-center axis to the expanded boundary
      const cxr = pt.x + pt.w / 2;
      const cyr = pt.y + pt.h / 2;
      const dx2 = sx2 - cxr;
      const dy2 = sy2 - cyr;
      const l2 = Math.hypot(dx2, dy2) || 1;
      // distance from the center to the expanded rect's edge along the axis
      const exX = Math.abs(dx2 / l2) > 1e-6 ? (exp.w / 2) / Math.abs(dx2 / l2) : Infinity;
      const exY = Math.abs(dy2 / l2) > 1e-6 ? (exp.h / 2) / Math.abs(dy2 / l2) : Infinity;
      const t2 = Math.min(exX, exY);
      return { x: cxr + (dx2 / l2) * t2, y: cyr + (dy2 / l2) * t2, inside: true };
    };
    let fire = false;
    if (pt.enforce) {
      // fire only when the pose's own hand enters the clearance zone of the
      // TRUE rect (distance < cl) or the rect itself
      const dRect = Math.hypot(
        Math.max(pt.x - ownSceneX, 0, ownSceneX - (pt.x + pt.w)),
        Math.max(pt.y - ownSceneY, 0, ownSceneY - (pt.y + pt.h))
      );
      fire = dRect < cl;
    } else {
      fire = (pt.strength ?? 1) > 0.02;
    }
    if (fire) {
      // U-2 Patch B: the anchor wins — the fingertip parks `cl` px from the
      // anchor along the shoulder→anchor axis (out-of-reach still clamps to
      // the A5 92% natural reach below). No anchor: the boundary solve as
      // always (corner fallback).
      const target = pt.anchor
        ? (() => {
            const dxA = pt.anchor!.x - shSceneX, dyA = pt.anchor!.y - shSceneY;
            const dA = Math.hypot(dxA, dyA) || 1;
            return { x: pt.anchor!.x - (dxA / dA) * cl, y: pt.anchor!.y - (dyA / dA) * cl };
          })()
        : nearOn(pt.enforce ? ownSceneX : shSceneX, pt.enforce ? ownSceneY : shSceneY);
      const tLxp0 = ((target.x - cx) / scale) * flipP;
      const tLyp0 = (target.y - groundY) / scale;
      // A5 (market review, defect A5 — NO RUBBER ARM): out-of-reach pointAt
      // solved at armIk's full-extension clamp — the end card's visibly
      // over-long straight arm. The target now clamps to 92% of skeletal
      // reach (the elbow keeps its bend) and the torso LEANS into the reach
      // (up to 5deg toward the target): intent carried by the body, never by
      // a stretched limb.
      const natP = (U_ARM + L_ARM) * 0.92;
      const dxT = tLxp0 - shXp, dyT = tLyp0 - shYp;
      const distT = Math.hypot(dxT, dyT) || 1;
      const tLxp = distT > natP ? shXp + (dxT / distT) * natP : tLxp0;
      const tLyp = distT > natP ? shYp + (dyT / distT) * natP : tLyp0;
      if (distT > natP) {
        const leanDir = (r.flip ? -1 : 1) * Math.sign(dxT || 1);
        pose.lean = (pose.lean ?? 0) + Math.min((distT - natP) * 0.06, 5) * leanDir;
      }
      // A2 (market review, defect A2 — TOUCH NEVER PLATES): touch verbs land
      // the FINGERTIP on the target — the wrist pulls back by the glyph's
      // tip reach so the palm mass stays outside the object's edge.
      const handRawP = pt.hand ?? pose.rHand ?? 'mitten';
      const handModeP = handRawP === 'palm' ? 'point' : handRawP;
      let wx = tLxp, wy = tLyp;
      if (pt.touch && handModeP === 'point') {
        const sG = Math.max(19, 20 / Math.max(0.5, scale));
        const pull = Math.min(sG * 1.48 - 6 / scale, Math.max(0, distT - 14));
        const dA = Math.hypot(tLxp - shXp, tLyp - shYp) || 1;
        const pulled = Math.max(12, dA - pull);
        wx = shXp + ((tLxp - shXp) / dA) * pulled;
        wy = shYp + ((tLyp - shYp) / dA) * pulled;
      }
      const ikP = armIk(shXp, shYp, wx, wy, U_ARM, L_ARM, pt.bend ?? 1);
      const st = pt.enforce ? 1 : (pt.strength ?? 1);
      let aUp = pose.rAU + (ikP.aU - pose.rAU) * st;
      let aLp = pose.rAL + (ikP.aL - pose.rAL) * st;
      // AD-1 (visual review 2026-12 — THE PUPPET ARM, flaw AD-1): the
      // override parked the arm on the IK solution EVERY frame, so the
      // sentence spring's anticipation/overshoot never reached the
      // pointing limb — the body re-gestured per sentence while the arm
      // stayed welded to the target ("arms swapped by the narration").
      // The arm now re-cocks per sentence: inside the first 620ms it dips
      // INTO the pose's own gesture angle (the anticipation), on the
      // return it overshoots the park angle by up to 10% for 280ms, and
      // steady-state keeps the fingertip parked exactly as before. Fires
      // only when gesture and target actually disagree (>14°) so aligned
      // stagings stay parked; pure function of (sentenceT, pose).
      {
        const dArm = Math.abs(ikP.aU - pose.rAU) + Math.abs(ikP.aL - pose.rAL);
        if (dArm > 14 && r.sentenceT !== undefined && st >= 0.9) {
          const sTc = r.sentenceT;
          if (sTc < 620) {
            const w = Math.sin((sTc / 620) * Math.PI) * 0.5;
            aUp += (pose.rAU - aUp) * w;
            aLp += (pose.rAL - aLp) * w;
          } else if (sTc < 900) {
            const w = Math.sin(((sTc - 620) / 280) * Math.PI) * 0.10;
            aUp += (aUp - pose.rAU) * w;
            aLp += (aLp - pose.rAL) * w;
          }
        }
      }
      pose.rAU = aUp;
      pose.rAL = aLp;
      // U-4 (fix-run 2026-12 — THE ELBOW NEVER DIES): at deep extension
      // the two segments solve near-collinear and the drawn limb fuses
      // into one tapered cone with a glove at the end — the 'poke' read
      // RG-2 convicted (fourDoors ≈754s, siloedAdvisers ≈552.7s, gapBars
      // ≈64.8s, attributionBars ≈451.4s). Past 85% of skeletal reach the
      // solution relaxes to a guaranteed 12° elbow flex: the chord loss is
      // 0.6 rig units (111.4 of 112 — the fingertip holds its park within
      // a pixel), the joint reads as a JOINT, and the arm says 'point'.
      {
        const raw = ((aLp - aUp + 180) % 360 + 360) % 360 - 180; // signed segment deviation
        if (distT >= (U_ARM + L_ARM) * 0.85 && Math.abs(raw) < 12) {
          aLp = aUp + (raw >= 0 ? 12 : -12);
        }
      }
      // U1 (the contact-verb hand): 'open' maps to the rig's presenting
      // 'palm' channel — the verb vocabulary passes straight through.
      if (pt.hand) pose.rHand = (pt.hand === 'open' ? 'palm' : pt.hand) as typeof pose.rHand;
    }
    // the fingertip's scene-space rect — TIGHT pad (±13·scale: the drawn
    // glyph + tip) — the guard's hand-vs-text pass reads it. At the 40-60px
    // clearance band the pad's edge keeps ≥ ~2px from the target bbox at
    // any rig scale in the film (max 2.65).
    {
      const aUf = pose.rAU * D2R;
      const aLf = pose.rAL * D2R;
      const hfx = shXp + Math.sin(aUf) * U_ARM + Math.sin(aLf) * L_ARM;
      const hfy = shYp + Math.cos(aUf) * U_ARM + Math.cos(aLf) * L_ARM;
      const hsxP = cx + flipP * hfx * scale;
      const hsyP = groundY + hfy * scale;
      registerRect(
        `point@${Math.round(hsxP)},${Math.round(hsyP)}`,
        hsxP - 13 * scale, hsyP - 13 * scale, 26 * scale, 26 * scale,
        'contact'
      );
    }
  }
  // 100-JUDGE AUDIT (Part 9.1 — REAL SMEAR FRAMES). The old 2-ghost trail
  // read as "three arms" / "rubbery" on stills and vanished at the phone
  // gate. A real smear frame is ONE elongated drawing spanning the arc the
  // hand just swept, existing 1-2 frames at peak velocity, invisible at
  // rest. Stateless geometry: the sweep is reconstructed from the CURRENT
  // pose minus the accent swing (stickman.ts drives rAL by accent*26°, so
  // the hand one accent ago sits at rAL - sm*26°) — pure function of the
  // pose, scrub-determinism preserved. The smear's leading edge extends
  // 18% PAST the hand (the classic smear overshoot), the taper narrows
  // toward the trail, and 3 finger-stubs dot the swept arc behind the hand.
  // D-7 (100-judge dossier — SMEAR RETIRED): the 3-pass accent ghost drew
  // three ink arm drawings at stepped alphas after ~1 word in 4. On stills
  // — paused frames, thumbnails, every audit evidence dump — it read as a
  // gray cloud at the hand (verified on frame 04-divergeK-named). The
  // accent smear is deleted; the stride-keyed leg smear (legSmear, below)
  // stays — it fires only mid-stride at real velocity, the report's "keep
  // a velocity streak for the run". Velocity now reads through the keyed
  // poses and the walk strike, never through ghost ink.
  // PHASE-5 (report §11 Phase 5 — LET THE BODY ACT): the CHART-SATCHEL —
  // one signature silhouette change per act: in the data chapters the
  // presenter CARRIES his material. Strap from the far shoulder to the
  // near hip, bag on the hip line, the K chart on the flap — a silhouette
  // read (bag + strap change the torso's outline) that survives the 320px
  // gate. Drawn before the near arm so the arm drapes over the strap, the
  // way a worn bag hangs. Rig-space, scrub-safe: a pure function of the
  // pose's own anchors (hip, neck) and the breathing cycle.
  // U-02 (the suit commits to three shapes): the satchel rides ONLY the
  // walk-ins — the strap crossing the chest at a rest mark was the audit's
  // "white sash" (F-01's chest clutter). Walking = worn; standing = set
  // down. (report Part 3 U-02: "satchel: draw ONLY when walkPhase !==
  // undefined (walk-ins), never at rest marks".)
  if (r.satchel && scale >= 0.9 && r.walkPhase !== undefined) {
    notePropDraw('satchel');
    // A3 (market review, defect A3 — A WORN BAG, NEVER A STICKER): the old
    // satchel read as a floating card — a 4.5-root strap lost under the near
    // arm, a flat plate carrying a stray teal squiggle. The redesign makes
    // it read as WORN: a wide two-pass strap (shadow under, ink over), a
    // deeper flap with a gold buckle, a contact shadow under the bag, and
    // the K chart inset on a stitched plate so the motif reads as decoration
    // ON the bag. Rig-gated at 0.9 — below it the bag is noise, and noise
    // is retired.
    // U1b-companion (visual review 2026-12 — THE WHITE LUMP, Table 1 role
    // 8): the ivory bag body read as a white lump fused to the hip. The
    // satchel joins the suit's cloth family — deep jacket-navy body, one
    // step lighter flap, gold buckle and the ivory chart plate stay: a
    // worn accessory in the film's material language, not a sticker.
    const bagW = 50, bagH = 40;
    const bagX = hipRX + 24, bagY = pelvisY + 30 + Math.sin(t / 2400 + seed * 3.1) * 1.2;
    // the strap: far shoulder to the bag's top edge — under-shadow stroke
    // then the strap itself (the depth the old single taper lacked)
    taper(ctx, neckX - 5, neckY + 8, bagX - bagW * 0.3, bagY - bagH * 0.42, 10.5, 6.5, PALETTE.shadow);
    taper(ctx, neckX - 5, neckY + 8, bagX - bagW * 0.3, bagY - bagH * 0.42, 8.5, 4.8, PALETTE.ink);
    // contact shadow under the bag — the bag hangs ON the hip, not beside it
    ctx.fillStyle = rgba(PALETTE.shadow, 0.30);
    ctx.beginPath();
    ctx.ellipse(bagX + 3, bagY + bagH / 2 + 7, bagW * 0.52, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(bagX, bagY);
    ctx.rotate(((r.walkPhase !== undefined ? Math.sin(t / 260 + seed) * 0.06 : 0)) + (pose.pelvisTilt ?? 0) * 0.004);
    // the bag body — deep ink outline, the object-mass the sticker lacked
    ctx.fillStyle = '#1B2E48';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3.4;
    roundRect(ctx, -bagW / 2, -bagH / 2, bagW, bagH, 7);
    ctx.fill(); ctx.stroke();
    // the flap — one value step lighter, same cloth family
    ctx.fillStyle = '#2A4763';
    roundRect(ctx, -bagW / 2 + 1.7, -bagH / 2 + 1.7, bagW - 3.4, bagH * 0.52, 6);
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = rgba(PALETTE.ink, 0.75);
    ctx.beginPath(); ctx.moveTo(-bagW / 2 + 3, -bagH / 2 + bagH * 0.52); ctx.lineTo(bagW / 2 - 3, -bagH / 2 + bagH * 0.52); ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    roundRect(ctx, -4.5, -bagH / 2 + bagH * 0.52 - 4, 9, 8, 2);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.ink, 0.55);
    ctx.lineWidth = 1.6;
    roundRect(ctx, -4.5, -bagH / 2 + bagH * 0.52 - 4, 9, 8, 2);
    ctx.stroke();
    // the K chart — inset on a stitched white plate, decoration ON the bag
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, -bagW / 2 + 7, -2, bagW - 14, bagH / 2 - 6, 4);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.ink, 0.4);
    ctx.lineWidth = 1.4;
    roundRect(ctx, -bagW / 2 + 7, -2, bagW - 14, bagH / 2 - 6, 4);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.up;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-bagW / 2 + 13, bagH / 2 - 11);
    ctx.lineTo(-bagW / 2 + 20, bagH / 2 - 19);
    ctx.lineTo(-bagW / 2 + 26, bagH / 2 - 14);
    ctx.lineTo(-bagW / 2 + 34, bagH / 2 - 22);
    ctx.stroke();
    ctx.restore();
  }
  // BLUEPRINT Phase 2: near arm 13/11/9 -> 17/13/10 (INK.armNear); the
  // shoulder anchor rides the shoulder-line counter-tilt (Phase 2's
  // second rotation term — the near shoulder rises when shT is positive)
  // and the P1-4 shoulder drop.
  // Phase 1 item 1: the host's near arm rides the ARM_MASS sleeve color
  // (the same suit as the torso); the hand glyph stays ink. Below rig
  // scale 1.2 the arm stays ink — the far-limb atmospheric register.
  // AUDIT-ROUND-3 iter-2: ONE INK on every limb — the gold sleeve routing
  // is retired (see the note at ARM_MASS's grave above).
  // C1: the suited host's near arm rides the JACKET SLEEVE (the suit's own
  // cloth) with the garment contour; the prof/worker keep the ink arm.
  const nearArmCol = suitArmCol;
  // PHASE 3 (audit §8 — RESTORED ARM SMEAR): the strike-arc trail, drawn
  // BEFORE the arm so the ink limb stays on top. F-05 / U-06 (Market-
  // Standard Visual Audit — THE DOUBLE EXPOSURE): the 3-taper trail at
  // stepped alphas read as "two separable silhouettes with two faces" —
  // the video-is-broken tell that triggers rewinds. Smear is legitimate
  // ONLY when the eye reads it as ONE elongated shape: ONE fused ghost
  // (alpha 0.20), offset clamped to 14 rig units so the copy overlaps the
  // limb into directional blur. (report Part 3 U-06: "ghostAlpha = 0.20,
  // ghostCount = 1, ghost offset = min(existingOffset, 14)").
  if ((r.armSmear ?? 0) > 0.12) {
    const asm = clamp01(r.armSmear ?? 0);
    const aU5 = (pose.rAU - 24 * asm) * D2R;
    const aL5 = (pose.rAL - 26 * asm) * D2R;
    const shX3 = neckX + 4 + Math.sin(shT) * 4;
    const shY3 = neckY + 3 - Math.sin(shT) * 9 + shDrop;
    // the hand NOW
    const hex = shX3 + Math.sin(pose.rAU * D2R) * U_ARM + Math.sin((pose.rAU + pose.rAL) * D2R) * L_ARM;
    const hey = shY3 + Math.cos(pose.rAU * D2R) * U_ARM + Math.cos((pose.rAU + pose.rAL) * D2R) * L_ARM;
    // the hand one strike-phase ago
    const hpX = shX3 + Math.sin(aU5) * U_ARM + Math.sin(aU5 + aL5) * L_ARM;
    const hpY = shY3 + Math.cos(aU5) * U_ARM + Math.cos(aU5 + aL5) * L_ARM;
    ctx.save();
    const nx2 = -(hey - hpY), ny2 = (hex - hpX);
    const nl2 = Math.hypot(nx2, ny2) || 1;
    // the ghost hugs the limb: offset clamped to 14 rig units so the copy
    // fuses into blur, never separates into a second body
    const off = Math.min(10, 14) * 0.9;
    ctx.globalAlpha = alpha * 0.20 * asm;
    taper(ctx,
      hpX + nx2 / nl2 * off, hpY + ny2 / nl2 * off,
      hex + (hex - hpX) * 0.10 + nx2 / nl2 * off, hey + (hey - hpY) * 0.10 + ny2 / nl2 * off,
      IKr.armNear[1] * 0.5, IKr.armNear[2] * 0.25, nearArmCol);
    ctx.restore();
  }
  const hand = limb2(ctx, neckX + 4 + Math.sin(shT) * 4, neckY + 3 - Math.sin(shT) * 9 + shDrop, pose.rAU, pose.rAL, U_ARM, L_ARM, IKr.armNear[0], IKr.armNear[1], IKr.armNear[2], nearArmCol, 0, 0.92, limbContourW); // iter-3: elbow mass; C1: the jacket sleeve
  // R3 (report Part 4 · rest-arm read, flaw AD-01): at rest the hanging
  // sleeve merged into the jacket into one dark mass — the apron silhouette
  // the audit convicted on the walk-in strips and mid-shots. A near-vertical
  // hang (|aU| < 12°) now draws the sleeve's camera-facing edge in the
  // garment contour — one ivory hairline that separates arm from torso at
  // feed scale, the same contour law the torso mass already carries
  // (benchmark: After Skool — the rest pose reads as clearly as the gesture).
  if (suited && Math.abs(pose.rAU) < 12) {
    const shX4 = neckX + 4 + Math.sin(shT) * 4;
    const shY4 = neckY + 3 - Math.sin(shT) * 9 + shDrop;
    const aU4 = pose.rAU * D2R;
    const aL4 = (pose.rAU + pose.rAL) * D2R;
    const ex4 = shX4 + Math.sin(aU4) * U_ARM;
    const ey4 = shY4 + Math.cos(aU4) * U_ARM;
    const hx4 = ex4 + Math.sin(aL4) * L_ARM;
    const hy4 = ey4 + Math.cos(aL4) * L_ARM;
    const off4 = IKr.armNear[1] * 0.62 * (pose.rAU >= 0 ? 1 : -1); // the outer edge
    ctx.save();
    ctx.strokeStyle = rgba(SUIT.contour, 0.55);
    ctx.lineWidth = Math.max(1.5, 0.9 * (IKr.armNear[1] / 17));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(shX4 + off4, shY4);
    ctx.lineTo(ex4 + off4, ey4);
    ctx.lineTo(hx4 + off4, hy4);
    ctx.stroke();
    ctx.restore();
  }
  // U4b — the near arm's shoulder-cap disc (see the far arm note): the
  // raised-gesture gap between sleeve base and jacket shoulder dies here.
  ctx.fillStyle = nearArmCol;
  ctx.beginPath();
  ctx.arc(neckX + 4 + Math.sin(shT) * 4, neckY + 4 - Math.sin(shT) * 9 + shDrop, 13, 0, Math.PI * 2);
  ctx.fill();
  bbTouch(hand.ex, hand.ey, 18); // PHASE 3 bbox: near hand glyph
  // C3 FIX (near arm): the bronze cuff band is retired with the far one —
  // two tones, one silhouette (see the far-arm note above).
  // AUDIT-ROUND-3 (Fix 1): the torso rim light block that drew here is
  // RETIRED — see the note above the near arm. One light edge (the
  // head's rim) per figure; the torso is mass, not chrome.
  // AUDIT-ROUND-2 (fix 19 — CONTACT): the small soft shadow where the near
  // hand meets the presented object — the K's stem (leanOnK / kContact) and
  // every CONTACT-VERB staging (pie rim, rack face, 493 wall). Drawn just
  // UNDER the hand glyph so the hand lands ON the object.
  if (r.kContact || r.contact) {
    // 100-JUDGE PANEL REPORT (defect D6 — THE SHADOW IN THE AIR): the
    // contact ellipse drew at hand + (+2, +7) — BELOW the hand — so on
    // vertical surfaces (the K stem) it floated in the air BESIDE the
    // object, a grey oval attached to nothing (the naming-beat frames).
    // The press-point shadow now sits centered ON the hand and rotates to
    // the FOREARM direction (canvas rotation pi/2 - a aligns the major
    // axis with the (sin a, cos a) limb convention): wherever the hand
    // presses — stem, wall, pie rim — the shadow reads as pressure AT the
    // contact, never as a floating smudge.
    // PHASE 1 round 3 (panel: "contact shadows soft — verify at 1x"): the
    // press-point shadow deepens one register (0.30 → 0.42) and widens
    // (24x10 → 30x12) so the junction reads at feed scale on both cream
    // and white surfaces.
    ctx.fillStyle = rgba(PALETTE.shadow, 0.42);
    ctx.beginPath();
    ctx.ellipse(hand.ex, hand.ey, 30, 12, Math.PI / 2 - pose.rAL * D2R, 0, Math.PI * 2);
    ctx.fill();
  }
  // P0-2 + AUDIT-2 / 1.3 (report §10.2, C5): TWO GLYPHS — the fan at hero
  // scale, the mitten below rig scale 0.85 (BLUEPRINT: threshold 1.0 ->
  // 0.85 so the glyph never switches mid-scene on a scaled host),
  // selected right here.
  // PHASE 1 round 5 (the panel's "no palm pad" note): a hand mid-contact
  // draws one size step up so the pad reads at feed scale — a pressing palm,
  // not a tapered limb tip.
  handGlyph(ctx, hand.ex, hand.ey, pose.rAL, r.contact ? 19 : 16, ink, scale, pose.rHand, grip); // P1-2 r3: rig scale picks the glyph tier; Phase 1: hands stay ivory skin at the cuff
  // C1 — the near sleeve's shirt cuff draws OVER the wrist ball, UNDER the
  // hand's palm mass: sleeve → cuff → skin, the tailored read.
  if (suited) drawWristCuff(hand.ex, hand.ey, pose.rAL, IKr.armNear[2]);
  drawWristBreak(hand.ex, hand.ey, pose.rAL);
  // 100-JUDGE PANEL / Phase 1 item 4 — CAST BY SILHOUETTE (report §6
  // Phase 1): "the count host gets rolled sleeves." When the near hand
  // runs a count glyph, the sleeve's cuff ROLLS — a bright ivory band at
  // the forearm's 30% point (just above where the count fingers root),
  // on the goldDeep sleeve so it reads as folded cloth at 320px. The
  // counting gesture becomes WORK: a body preparing to count, not a
  // mannequin that always had bare arms.
  // AUDIT-ROUND-3 iter-2: the cuff keeps drawing on the ink arm (an ivory
  // band reads as a rolled sleeve on ink exactly as it did on gold) —
  // the counting gesture keeps its work cue.
  if (pose.rHand && pose.rHand.startsWith('count') && !prof) {
    const aL = pose.rAL * D2R;
    const sx3 = neckX + 4 + Math.sin(shT) * 4;
    const sy3 = neckY + 3 - Math.sin(shT) * 9 + shDrop;
    const aU3 = pose.rAU * Math.PI / 180;
    // the cuff sits at 30% along the FOREARM (upper-arm end → hand)
    const exU = sx3 + Math.sin(aU3) * U_ARM;
    const eyU = sy3 + Math.cos(aU3) * U_ARM;
    const cfx = exU + Math.sin(aL) * L_ARM * 0.3;
    const cfy = eyU + Math.cos(aL) * L_ARM * 0.3;
    ctx.save();
    ctx.translate(cfx, cfy);
    ctx.rotate(aL);
    ctx.fillStyle = '#F7EFD8';
    roundRect(ctx, -6.5, -9, 13, 18, 4);
    ctx.fill();
    ctx.restore();
  }
  if (r.prop === 'holdCard') {
    // P2 (Verdict report — HOLD AND BALANCE THE NUMBERS): the host HOLDS a
    // stat card's edge — the grip hand clamps the card's short side, the
    // card leans off the forearm (a held object, never a floating decal).
    // White card, gold number band, ink outline: a miniature of the film's
    // stat-card language, drawn at the near hand so the hold is exact.
    notePropDraw('holdCard');
    // F4 (visual audit — THE LAYOUT-AWARE HELD CARD): the card is anchored
    // to the HAND, not the layout — the hook-value beat's card covered the
    // left edge of its own headline's sub copy. When the scene declares a
    // reading-column bound the card yields in two steps: it SLIDES along
    // the grip while the hand can still clamp the short side (≤ 60% of the
    // card width); beyond that the card MIRRORS to the hand's left side
    // with its right edge under the hand — the hold stays physical (the
    // mitten lands on the card's near edge), and the reading column keeps
    // its air at every pose phase, raised or lowered.
    let cardShift = 0;
    if (r.holdCardBound !== undefined) {
      const cardRightScene = cx + (hand.ex + 10 + 82) * scale;
      const overflow = cardRightScene - r.holdCardBound;
      if (overflow > 0) {
        const need = overflow / scale;
        cardShift = need <= 88 * 0.6 ? -need : -(92 + 4);
      }
    }
    ctx.save();
    ctx.translate(hand.ex + 10 + cardShift, hand.ey - 26);
    ctx.rotate(-0.12 + Math.sin(t / 900 + seed) * 0.02);
    ctx.fillStyle = PALETTE.card;
    // S15/U12 (Market-Standard Visual Audit — THE ILLEGIBLE PROP CARD): the
    // card shipped 52x64 SCREEN px with 13px value text and a 6.5px label —
    // an illegible prop (the audit's "either enlarge to >= 20px or drop the
    // text"). The card grows to 88x104 and the label DROPS: the beat's
    // number renders value-only at a >= 20px floor (fitted to the card).
    roundRect(ctx, -6, -34, 88, 104, 9);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    roundRect(ctx, -6, -34, 88, 104, 9);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    roundRect(ctx, 4, -22, 68, 20, 5);
    ctx.fill();
    // A3 (market review): the card carries the beat's OWN number — value
    // only, fitted to the card's inner width (the label retired: at this
    // scale it could only ever be dust).
    if (r.holdCardData) {
      // (direct ctx.font, not setFont — this is a MINIATURE card in rig
      // units; the TYPE_FLOOR clamp would inflate the text past the plate)
      // VFX-U4 (QC-01 — THE VALUE STAYS ON THE CARD, report Part 5 proof):
      // the shipped fit budget (76 rig units, draw at x=8) let the final
      // glyph ride the 9-unit corner radius — "$50,000" shipped with its
      // last 0 ON the border stroke, reading as clipped on the film's hero
      // prop. The budget now reserves the corner radius (inner clear width
      // 70) and the draw moves to x=5, so the whole number clears the
      // rounded corner at every value; the face switches to the registered
      // Manrope (the silent 'Inter' fallback never rendered, and its
      // metrics lied to the fit loop).
      let vSize = 30;
      ctx.font = `700 ${vSize}px Manrope, sans-serif`;
      while (vSize > 13 && ctx.measureText(r.holdCardData.value).width > 70) {
        vSize -= 1;
        ctx.font = `700 ${vSize}px Manrope, sans-serif`;
      }
      ctx.fillStyle = PALETTE.ink;
      ctx.textAlign = 'left';
      ctx.fillText(r.holdCardData.value, 5, 22, 70);
    } else {
      ctx.fillStyle = rgba(PALETTE.inkSoft, 0.75);
      roundRect(ctx, 4, 2, 30, 5, 2.5);
      ctx.fill();
      roundRect(ctx, 4, 12, 24, 5, 2.5);
      ctx.fill();
    }
    ctx.restore();
    // the grip bar across the card edge — the fingers wrap the short side
    // (F4: it tracks the card's shift; on the mirrored hold the fingers
    // re-anchor to the card's right edge, under the hand)
    ctx.fillStyle = ink;
    const gripX = cardShift < -60 ? hand.ex + 92 + cardShift - 10 : hand.ex + 2 + cardShift;
    roundRect(ctx, gripX, hand.ey - 34, 12, 30, 5);
    ctx.fill();
  }
  if (r.prop === 'coinStack') {
    // P2 (Verdict report — BALANCE A COIN STACK ON A PALM): five coins on
    // the upturned near palm, the stack swaying a hair with the weight-shift
    // clock (balance is a live act, not a decal). Gold rims + ink edges so
    // the stack reads at feed scale; the palm rides the 'open' glyph when
    // the scene does not override it.
    notePropDraw('coinStack');
    const sway = Math.sin(t / LIFE.breathMs + seed * 3.1) * 1.6;
    for (let c = 0; c < 5; c++) {
      const cy2 = hand.ey - 8 - c * 7.5;
      const cxo = hand.ex + 14 + sway * (c / 4);
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.beginPath();
      ctx.ellipse(cxo, cy2, 13, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  if (r.prop === 'thumb') {
    // a short stub above the fist — reads as a raised thumb at any scale
    ctx.strokeStyle = ink;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hand.ex, hand.ey - 4);
    ctx.lineTo(hand.ex + 3, hand.ey - 24);
    ctx.stroke();
  }
  if (r.prop === 'coffee') {
    notePropDraw('coffee');
    // the second character's mug — upright regardless of arm angle
    ctx.save();
    ctx.translate(hand.ex, hand.ey + 6);
    // cup body
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5;
    roundRect(ctx, -14, -12, 28, 32, 6);
    ctx.fill();
    ctx.stroke();
    // handle on the outer (screen-right) side
    ctx.beginPath();
    ctx.arc(17, 4, 9, -Math.PI / 2.2, Math.PI / 2.2);
    ctx.stroke();
    // coffee surface
    ctx.fillStyle = rgba('#8F6E12', 0.9);
    roundRect(ctx, -10, -9, 20, 6, 3);
    ctx.fill();
    // steam — two deterministic wisps
    ctx.strokeStyle = rgba(PALETTE.shadow, 0.55);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let s = 0; s < 2; s++) {
      const ph = t / 640 + s * 2.4;
      ctx.beginPath();
      ctx.moveTo(-4 + s * 9, -14);
      ctx.quadraticCurveTo(
        -4 + s * 9 + Math.sin(ph) * 7, -26,
        -4 + s * 9 + Math.sin(ph + 1.2) * 9, -38
      );
      ctx.stroke();
    }
    ctx.restore();
  }
  // ── 100-JUDGE PANEL / PHASE 2 item 5 — CAST PROPS: briefcase / lunchbox ──
  // One-beat silhouette reads on the ownerWorker pair: the OWNER's hard
  // case (ink body, gold clasp — the capital he carries) and the WORKER's
  // domed lunchbox (cream body, coral lid — the shift he brings). Both hang
  // from the FAR hand (the near arm belongs to climb / facepalm), riding
  // farHand's solved position with the walk's own swing — a held prop, never
  // a floating decal (the audit's "nothing free-floats" rule).
  if ((r.briefcase || r.lunchbox) && farHandRef) {
    const swing = Math.sin(t / 340 + seed * 2.2) * 0.09;
    ctx.save();
    // the prop hangs FROM the hand (handle at the grip) — the case body
    // starts at the hand line so the carry reads held, never dragged.
    ctx.translate(farHandRef.ex, farHandRef.ey + 2);
    ctx.rotate(swing);
    ctx.lineWidth = 4;
    ctx.strokeStyle = ink;
    if (r.briefcase) {
      notePropDraw('briefcase');
      // the hard case — ink body, gold clasp, the handle at the hand
      ctx.fillStyle = PALETTE.ink;
      roundRect(ctx, -27, -6, 54, 40, 7);
      ctx.fill();
      ctx.stroke();
      // the seam + clasp
      ctx.strokeStyle = rgba('#F7EFD8', 0.85);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-27, 9);
      ctx.lineTo(27, 9);
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      roundRect(ctx, -6, 5, 12, 9, 3);
      ctx.fill();
    } else {
      notePropDraw('lunchbox');
    // the lunchbox — cream body, coral lid, wire handle
      ctx.fillStyle = '#F6F1E3';
      roundRect(ctx, -22, -4, 44, 34, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.down;
      roundRect(ctx, -22, -4, 44, 13, 6);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(0, -6, 10, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      // the latch
      ctx.fillStyle = PALETTE.gold;
      roundRect(ctx, -5, 8, 10, 7, 2.5);
      ctx.fill();
    }
    ctx.restore();
  }

  // head — tilt + eye glints + subtle cheek warmth
  const tiltR = (pose.lean + pose.headTilt) * D2R;
  // AUDIT-ROUND-2 (fix 11 — HEAD YAW AT CONTENT): the whole head pivots
  // about the NECK joint by pose.headYaw (±14°, set by the same pointBias
  // the arms use in Stickman.poseAt). The head displaces toward the
  // content (~10px at host scale) and its features rotate with it — a
  // genuine 2D head turn. The pupils' 7px look travel rides ON TOP
  // (eyeDX below), exactly as the audit specified: "the audience reads
  // connection through the head yaw first, eyes second".
  const yawR = (pose.headYaw ?? 0) * D2R;
  const headCX = neckX + Math.sin(tiltR) * (10 + 24);
  const headCY = neckY - Math.cos(tiltR) * (10 + 24);
  bbTouch(headCX, headCY, 31 * (r.faceScale ?? 1) + 6); // FP0: the shrunken egg + crest
  // AUDIT-ROUND-2 (fix 14): nod pulse 4 → 7px — the word-accent nod
  // survives the 320px gate.
  // B13: the word-accent nod rides 11px (was 7) — the head ANSWERS the
  // accent at feed scale instead of whispering it.
  const nod = (r.nod ?? 0) * 11;
  // P1-1 (report): face scale for close staging — applied around the head
  // centre so the neck attachment point stays put; only the face grows.
  // 100-JUDGE PANEL / Phase 1 item 2 — HEAD CARICATURE, NOT FLOORS
  // (report §6 Phase 1): "raise the becker head to 1.25x its
  // body-proportional size and let the eye radius run to 9 units at
  // host scale; brow arcs widen to 6px. Caricature replaces the eyeFloor
  // mechanism on hero scales." Default faceScale 1 -> 1.25 (explicit
  // caller overrides still win); eye radius 7.5 -> 9 and brow stroke
  // 4.6 -> 6 below.
  // D-8 / P1 (100-judge dossier): faceScale caps at 1.1 outside reaction
  // windows — the 1.25 default inflated the face past caricature into
  // googly (explicit close-up overrides still win).
  // C3 (Market-Standard Visual Audit — THE LOCKED RATIO): the faceScale
  // anarchy (default 1.1, reactions 1.45, thumbnail 1.8) is retired. ONE
  // default (1.0), ONE cap for every staging (1.10) — HEAD_LOCK is the
  // reference of truth and docs/model-sheet.png is its committed sheet.
  // R4 (report Part 4 · the emotional ceiling, flaw AN-04): the CAP governs
  // defaults and general stagings — an EXPLICIT close-up override above the
  // cap is the reaction-register contract the report prescribes (1.45
  // travel on the named payoff windows, reaction-only, HEAD_LOCK untouched
  // elsewhere: every caller that passes nothing or ≤1.1 stays capped).
  const faceReq = r.faceScale ?? HEAD_LOCK.faceScaleDefault;
  const faceS = faceReq > HEAD_LOCK.faceScaleMax ? faceReq : Math.min(faceReq, HEAD_LOCK.faceScaleMax);
  // P1-1 (100-judge audit, Table 3 — HEAD REDESIGN): the shipped head
  // (cream fill + 14px ink outline) read as "a dark ring around a tan
  // disc — big-head/ninja-hood stick figure": the outline is heavy
  // enough to read as a HOOD, and at 320px the interior features
  // dissolve leaving exactly the ninja silhouette. Three styles:
  //   'classic' — shipped (the A/B control);
  //   'thin'    — same head, outline 14 → 9.5px: a drawn line, not a hood;
  //   'becker'  — solid ink head, white dot eyes + white mouth, zero
  //               interior clutter — silhouette-first, readable at 20px.
  // A/B VERDICT (panel, 320px shock close-up): becker > thin > classic —
  // "silhouette-first wins: every saved interior pixel becomes emotional
  // signal". BECKER ships as the film's head. See AB_P1-1_*.png frames.
  // 100-JUDGE DOSSIER / P1 (head v3): the film's own THUMBNAIL is the
  // strongest character asset — an ivory-white head with ink contour and
  // ink features — and the viewer who clicks it meets a stranger. The
  // HOST (the only unvariant character) now ships the thumbnail head:
  //   'ivory'   — #F6F1E3 fill, 9.5px ink contour, ink pupils in small
  //               sclera, ink brows/mouth, the full expression rig;
  //   'becker'  — KEPT for the prof/worker variants (cast by silhouette:
  //               different PEOPLE stay ink-headed, with the D-8 pupil fix).
  // 100-JUDGE VISUAL AUDIT (Fix 4 — ONE CAST LANGUAGE): the solid-ink becker
  // heads shipped the prof/worker as a SECOND art style inside the frame —
  // "two design languages, one film" was the panel's cast-clash conviction.
  // The cast now wears the host's OWN head language (ivory egg + ink
  // contour + ink dot eyes) and stays silhouette-different through GEAR
  // and MASS: the prof keeps his bold round glasses, the worker his flat
  // cap; both keep their ink torsos and props. Same face grammar,
  // different people.
  const hostIvory = !r.variant || r.variant === 'prof' || r.variant === 'worker';
  const headStyle = r.headStyle ?? (hostIvory ? 'ivory' : 'becker');
  const becker = headStyle === 'becker';
  const ivory = headStyle === 'ivory';
  const headStroke = becker ? 0 : headStyle === 'thin' || ivory ? 9.5 : INK.headStroke;
  ctx.save();
  if (yawR !== 0) {
    // fix 11: pivot about the neck joint — the head leans around its
    // anatomical anchor, displacing toward the content
    ctx.translate(neckX, neckY);
    ctx.rotate(yawR);
    ctx.translate(-neckX, -neckY);
  }
  // 100-JUDGE VISUAL AUDIT (Phase 1 — THE NECK BREAK): on look-turns the
  // head TRANSLATES toward the look direction (up to 5 head-units at full
  // yaw) on top of the neck-pivot rotation — the silhouette reads as the
  // neck bending toward the content, the caricature turn a rigid pivot
  // can never give. Pure function of the pose's own headYaw.
  const neckBreak = Math.min(1, Math.abs(pose.headYaw ?? 0) / AMP.headYawDeg) * 5 * Math.sign((pose.headYaw ?? 0) || 1);
  ctx.translate(headCX + neckBreak, headCY + nod);
  // PREMIUM UPGRADE 3D-3: PSEUDO-3D HEAD TURN. The head narrows as it turns
  // (scaleX squash proportional to yaw) — a cheap 2.5D read that the head is
  // rotating in 3D, not just pivoting in 2D. At full yaw (14°) the head
  // compresses to 88% width, reading as a head turning away.
  const yawMag = Math.abs((pose.headYaw ?? 0) / AMP.headYawDeg);
  // PLAYBOOK P3 (report §8.1 — JAW/CHEEK CHANNEL): a 12px mouth is
  // sub-pixel at the feed; the HEAD itself must act. On the OPEN visemes
  // (A/E/H envelope or C/E/F/H shapes) the head squash-drives: 4%
  // vertical squash and the chin anchor drops 3 units — the whole skull
  // reads "jaw open" at 320px. Computed here (before the transform
  // consumes it); the mouth block below reuses the same viseme.
  let jawOpen = 0;
  {
    let vmPre: import('./stickman-v2').Viseme = 'X';
    if (r.talk && (r.talk > 0.15) && (r as any).wordTexts && (r as any).wordTimes) {
      vmPre = visemeAt((r as any).beatT ?? 0, (r as any).wordTimes ?? [], (r as any).wordTexts ?? []);
    }
    const openShape = vmPre === 'C' || vmPre === 'E' || vmPre === 'F' || vmPre === 'H';
    jawOpen = openShape ? clamp01(r.talk ?? 0) : (r.talk ?? 0) > 0.55 ? ((r.talk ?? 0) - 0.55) / 0.45 : 0;
  }
  // the jaw channel rides the head scale — squash on the vertical axis
  // (jaw open = the skull shortens) and a matching widening on X (volume
  // preservation, the classic squash-and-stretch pair).
  // P1 head v3 (100-judge dossier): the head space shrank 13% — head-to-body
  // proportion moved from bobblehead (≈1:3.4) toward the premium 1:4.5 band.
  // 100-JUDGE AUDIT / fix 6.1 (THE SIGNATURE SILHOUETTE): 0.87 -> 0.93 AND
  // the egg itself grows 32×38 -> 35×42 — the audit's prescription is a head
  // at 1.25x body-proportional size with ONE permanent signature feature
  // (the host's round ink glasses, drawn below). The caricature must own the
  // feed: a bigger head + glasses ink reads as "this channel" at 320px.
  // FP0 (Visual Verdict P0 — THE 4.5-HEAD REBALANCE): the audit measured the
  // drawn figure at ~2.3 heads of body under a head owning ~40% of its
  // height — bobblehead, not the Becker caricature band. The egg scales to
  // 0.72x its local units (HEAD_SHRINK 0.93 -> 0.67) and the head centre
  // drops onto the neck (offset 29.7 -> 24 body units). Feature floors are
  // screen-space, so the face fill GROWS back to the premium band inside the
  // smaller skull automatically. Target: head <= 26% of drawn height.
  // P1 U4 (THUMBNAIL-FACE PARITY — THE BIGGER IVORY EGG): the FP0 shrink
  // (0.67) undershot the thumbnail's head mass — the audit's parity check
  // wants the film's close-up to read as the head the viewer clicked. The
  // egg grows +6% (0.67 → 0.71); the thicker contour (headStroke 14) and
  // the larger glasses wire land with it.
  // U6 (market review §3.1 — ONE STEP STOUTER): 0.71 → 0.78 — the face is
  // one step bigger inside the same egg silhouette; the screen-space
  // feature floors keep the feed safe and the head stays in the playbook's
  // 4.5-5.2-head caricature band (the drawn stack is ~4.7 heads now).
  // C3 (Market-Standard Visual Audit — THE LOCKED RATIO): 0.78 →
  // HEAD_LOCK.headShrink (0.60). The head mass (crest→chin) now owns
  // ≤ 26% of the drawn figure at EVERY staging — the shipped reaction
  // close-ups measured 33-45% (bobblehead). The constant is LOCKED;
  // docs/model-sheet.png is the committed reference of truth.
  const HEAD_SHRINK = HEAD_LOCK.headShrink;
  // CD-3 (visual review 2026-12 — THE WIDE-RIG PROPORTION): at the wide
  // stagings (walk-ins, constraint/continuity maps at rig ≤ 1.3) the crest
  // + skull mass read as a quarter of figure height — a childlike proportion
  // on an elite counsellor. The whole head unit (skull + crest + features)
  // takes a ×0.92 correction at those rigs only: the drawn head/height
  // ratio drops inside the premium band, the lock still governs hero and
  // cameo stagings, and the screen-space feature floors keep the face
  // readable (features re-derive from headXform).
  const wideHeadK = scale <= 1.3 ? 0.92 : 1;
  const HEAD_SHRINK_EFF = HEAD_SHRINK * wideHeadK;
  // the screen-space feature-floor converter — hoisted above the head
  // block so the C2 nose/brow/glasses floors can use it (C3: headXform is
  // the locked proportion's accumulated scale)
  const headXform = scale * faceS * HEAD_SHRINK_EFF;
  const featureFloor = (screenPx: number): number => screenPx / headXform;
  ctx.scale(faceS * HEAD_SHRINK_EFF * (1 - 0.12 * yawMag) * (1 + jawOpen * 0.04), faceS * HEAD_SHRINK_EFF * (1 - jawOpen * 0.04));
  // Panel round 2: the head outline yaws ±14° about the neck; the FACE
  // rotates an additional fraction of the same term about the head's own
  // centre (+6° at full yaw) — the features lead the turn the way a real
  // head leads a look, without breaking the audit's 14° silhouette cap.
  ctx.rotate(tiltR * 0.6 + yawR * 0.45);
  // soft head shadow for depth
  // PHASE-0 (panel report §7-D4 — ONE LIGHT): the form shade used to sit at
  // (+3, +5) — light falling on the head's lower-RIGHT while the figure's
  // own ground shadow falls lower-LEFT, two lighting systems inside one
  // character. It now sits (−4, +4): the shade on the side the key light
  // (upper right) actually leaves dark.
  ctx.fillStyle = rgba(PALETTE.shadow, 0.10);
  ctx.beginPath();
  ctx.ellipse(-4, 4, 35, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  // PREMIUM UPGRADE C1: EGG HEAD. The circle (34x34) is replaced with an
  // egg ellipse (32 wide × 39 tall) + a chin extension + a nose wedge.
  // A circle reads as a ball/bullet; an egg reads as a skull. This is the
  // single highest-leverage character upgrade — the audience locks onto
  // the head first. The chin gives a jawline; the nose gives facial depth.
  ctx.fillStyle = becker ? ink : ivory ? '#F6F1E3' : '#F2E7D0';
  // C2 — the head's contour draws in FACE_INK: the ivory egg with a DARK
  // drawn outline (the thumbnail's own language — "ink contour and ink
  // features"), not an ivory halo on an ivory fill.
  ctx.strokeStyle = FACE_INK;
  // 100-JUDGE PANEL REPORT (fix A1 — THE HELMET RING): the contour width
  // was in LOCAL units (9.5) multiplied by the whole head transform — at
  // the host's rig 2.6 × faceS 1.1 × HEAD_SHRINK 0.87 it rendered as a
  // ~24px ink ring on an 83px-wide head: 30% of the head's width, the
  // "motorcycle helmet" read. The contour is now a SCREEN-SPACE constant:
  // 4.5px at every rig, the drawn-line weight a premium character carries
  // (divide the target by the accumulated scale inside the transform).
  ctx.lineWidth = headStroke === 0 ? 0 : 4.5 / (scale * faceS * HEAD_SHRINK);
  // the egg — taller than wide, slightly offset up for chin room
  // B14 (Visual Quality Audit — INK CONSISTENCY): the head contour was a
  // clean constant-width vector while every limb boiled and varied width —
  // two ink systems on one character ("not internally consistent about
  // what is hand-drawn"). The skull's fill AND contour now ride the same
  // per-stroke boil offset and the stroke-width texture the body draws
  // with: the head wobbles like the drawn body it sits on.
  const hb = boilOff();
  const headTex = headStroke > 0 ? lineTexNext() : 1;
  ctx.beginPath();
  ctx.ellipse(hb.dx, -1 + hb.dy, 35, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  // the chin — a subtle jaw extension below the ellipse
  ctx.beginPath();
  ctx.moveTo(-9 + hb.dx, 37 + hb.dy);
  ctx.quadraticCurveTo(hb.dx, 46 + hb.dy, 9 + hb.dx, 37 + hb.dy);
  ctx.fill();
  // A4 FIX (100-JUDGE PANEL REPORT §2.1 — CAST BY MASS): the prof gains a
  // rounded beard mass fused under the chin — head MASS now separates the
  // cast, not accessories alone (the report: "differentiate by head shape,
  // hair volume, body width"). Drawn in the same ink as the contour, under
  // the glasses layer, inside the head's own transform. Pure geometry.
  if (prof) {
    ctx.fillStyle = becker ? (scale < 1.0 ? '#F7EFD8' : '#FFFFFF') : ink;
    ctx.beginPath();
    ctx.ellipse(hb.dx, 33, 15.5, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-13 + hb.dx, 30 + hb.dy);
    ctx.quadraticCurveTo(hb.dx, 50 + hb.dy, 13 + hb.dx, 30 + hb.dy);
    ctx.fill();
  }
  if (headStroke > 0) {
    ctx.lineWidth = 4.5 / (scale * faceS * HEAD_SHRINK) * headTex;
    ctx.beginPath();
    ctx.ellipse(hb.dx, -1 + hb.dy, 35, 42, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // P1 (SIGNATURE IDENTITY) — THE HAIR CREST: one triangular tuft breaking
  // the egg's crown line. The oval head was the anonymous element — the crest
  // gives the silhouette a name at 26px feed height (the Alan-Becker test:
  // identify the character from the outline alone). Drawn in head-local
  // units so it rides the yaw/nod transform stack; ink, like the contour.
  // The worker keeps his flat cap (a cap plus a tuft reads as a costume
  // error); every other variant carries the crest — one family silhouette.
  if (!worker) {
    // PHASE 2 (Fix 5 — THE FOLLOW-THROUGH CHAIN): the crest tip is the END
    // NODE of a 3-node verlet chain rooted at the crest base — hair
    // follow-through: the tuft lags the head's speech/walk rhythm (the
    // anchor bobs on the talk/walk clocks), overshoots and settles with
    // real physics. C1 POLISH: the drawn tip clamps above the brow band.
    const tuftAnchor = (ti: number): { x: number; y: number } => ({
      x: -1 + Math.sin(ti / 460 + seed) * (r.talk ?? 0) * 1.2,
      y: -26 + Math.sin(ti / 300 + seed * 1.7) * ((r.talk ?? 0) * 1.4 + (r.walkPhase !== undefined ? 0.9 : 0)),
    });
    const [tn1r, tn2r] = followChain(t, seed, tuftAnchor, { x: -0.1, y: -0.995 }, 10, 8, 0, 0.0006, 0.9);
    const tn1 = { x: tn1r.x, y: Math.min(tn1r.y, -22) };
    const tn2 = { x: Math.max(Math.min(tn2r.x, 6), -14), y: Math.min(tn2r.y, -17) };
    // FP0 (Verdict P0 — THE COMMA CREST) + U4g (Counsellor fix pack — THE
    // CREST HUGS THE SKULL): the freeform comma floated as a dark beret
    // blob on the top-left with a blank white band between hair and
    // glasses. The crest is now a CRESCENT BAND anchored to the egg's own
    // arc (200°→320° of the skull radius, ~8 units thick) in proper
    // silver (mixHexLocal(FACE_INK, '#B9BFC6', 0.55) — the report's
    // formula), so the hair hugs the skull; the verlet comma rides the
    // band's trailing edge as the flick (the follow-through survives).
    const cr = 1; // A-5 (market-standard visual audit): the crest hugs the skull
    // at EVERY rig — the 1.12 feed inflation floated the band as a cap with
    // a visible forehead gap (Sheet E's statPlate crop).
    // U1d (visual review 2026-12 — THE MUDDY CREST, flaw CD-4): the 0.55
    // silver share rendered a dark cap with grey scratches; the close-up
    // read "cap", not "silver hair". The silver share lifts to 0.68 (the
    // slate-silver the model sheet commits), and at rig < 2.0 the crest
    // LODs to a single curved mass — fewer sampled segments, the flick
    // damped toward the band — so the feed reads one clean hair shape.
    const HAIR = mixHexLocal(FACE_INK, '#B9BFC6', 0.68);
    const crestLOD = scale < 2.0;
    const hx0 = hb.dx, hy0 = -1 + hb.dy;
    // F-15 (Market-Standard Visual Audit — THE CHIPPED NOTCH): the band and
    // the flick were TWO paths (two fills + two outlines), so the band's
    // flat end-cap cut a light triangular shard into the dome — "a bandana
    // with a bite taken out". The hair is now ONE continuous compound
    // silhouette (band + flick sampled as a single path, one fill, one
    // outline) — the flick hangs off the band's trailing end with no seam,
    // and the verlet follow-through is unchanged. (report Part 3 U-02:
    // "the band is ONE shape with a rounded back — hair reads as hair when
    // the silhouette is continuous.")
    const A0 = 200 * D2R, A1 = 320 * D2R; // canvas y-down: this sweep crosses 270° = the crown
    const A_FLICK_END = 226 * D2R;        // the flick's mouth on the inner edge
    const ROX = 32.5 * cr, ROY = 39.5 * cr;  // outer edge (skull minus 2.5)
    const RIX = 24.5 * cr, RIY = 31.5 * cr;  // inner edge (skull minus 10.5)
    const pOut = (a: number): { x: number; y: number } => ({ x: hx0 + ROX * Math.cos(a), y: hy0 + ROY * Math.sin(a) });
    const pIn = (a: number): { x: number; y: number } => ({ x: hx0 + RIX * Math.cos(a), y: hy0 + RIY * Math.sin(a) });
    ctx.fillStyle = HAIR;
    ctx.beginPath();
    // outer arc — sampled (parametric, deterministic; no ellipse-command seams)
    {
      const steps = crestLOD ? 6 : 10;
      for (let i = 0; i <= steps; i++) {
        const a = A0 + ((A1 - A0) * i) / steps;
        const p = pOut(a);
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      }
    }
    // the temple end cap (320°) — inner edge
    ctx.lineTo(pIn(A1).x, pIn(A1).y);
    // inner arc back from A1 to the flick's mouth
    {
      const steps = crestLOD ? 5 : 8;
      for (let i = 0; i <= steps; i++) {
        const a = A1 + ((A_FLICK_END - A1) * i) / steps;
        const p = pIn(a);
        ctx.lineTo(p.x, p.y);
      }
    }
    // the flick — from the inner mouth out to the verlet tip and back to
    // the outer edge at A0: ONE curve pair, no interior seam. U1d: at rig
    // < 2.0 the flick damps 40% toward the band so the small rigs read one
    // curved hair mass, not a cap with scratches.
    const flickX = crestLOD ? tn2.x * 0.6 : tn2.x;
    const flickY = crestLOD ? -22 + (tn2.y + 22) * 0.6 : tn2.y;
    ctx.quadraticCurveTo(flickX * 0.55 * cr, flickY * 0.75 * cr, flickX * cr, flickY * cr);
    ctx.quadraticCurveTo(tn1.x * cr, tn1.y * cr, pOut(A0).x, pOut(A0).y);
    ctx.closePath();
    ctx.fill();
    // the contour — ONE stroke around the compound silhouette (C5's rule).
    // U1d: the hair outline carries a 3.0px screen floor so the silver
    // mass keeps its drawn edge at every rig.
    ctx.strokeStyle = FACE_INK;
    ctx.lineWidth = 3.0 / (scale * faceS * HEAD_SHRINK);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // 100-JUDGE PANEL / Phase 1 item 4 — CAST BY SILHOUETTE (report §6
  // Phase 1): "the worker gets a cap." A flat cap on the crown: the dome
  // rides the egg's top arc (ink, one tone off the becker head via an
  // ivory edge line so it separates at 320px), and a forward brim bar
  // juts toward the look direction — the silhouette change that reads
  // as a DIFFERENT PERSON, not a scaled host. Caps ride the yaw/nod
  // transform stack already in place (drawn in head-local space).
  if (worker) {
    // the dome — a clipped arc over the crown, following the egg
    // FP0 (Verdict P0 — CAP OFF THE BROW LINE): the old dome sank to y -22
    // with r27 and covered the top HALF of the face — glasses vanished, the
    // worker read as "the host in a dark skullcap". The dome rises (centre
    // -27, r 24) so the brow band and eyes stay clear; the cap reads as
    // worn ON the crown, not melted INTO the head.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -1, 35, 42, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(0, -27, 35, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    // the crown seam — an ivory arc at the dome's lower edge so the cap
    // reads as a cap ON the head, not a darker skullcap region
    ctx.strokeStyle = rgba('#F7EFD8', 0.9);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -27, 35, 24, 0, Math.PI * 0.10, Math.PI * 0.90);
    ctx.stroke();
    ctx.restore();
    // the brim — a flat bar jutting toward the look direction
    const brimDir = (r.look ?? 0) >= 0 ? 1 : -1;
    ctx.fillStyle = ink;
    ctx.save();
    ctx.translate(brimDir * 6, -23);
    ctx.rotate(brimDir * -0.08);
    roundRect(ctx, brimDir > 0 ? 0 : -26, -5, 26, 10, 4);
    ctx.fill();
    ctx.restore();
  }
  // UPG-2: the banker's own flat cap — the report's "flat cap over the
  // hair crest (crown ellipse + brim + peak)". Charcoal (one step bluer
  // than the worker's ink cap) so the two cast caps never read as the
  // same prop; the small peak under the brim tip is the banker's tell.
  if (prof) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -1, 35, 42, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#2B333E';
    ctx.beginPath();
    ctx.ellipse(0, -27, 35, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    // SB-1 (review round 3 — THE CAP MUST READ AS A CAP): at the wide rung
    // the charcoal dome read as "dark hair" — the ivory crown seam
    // widens a step and the peak under the brim tip (the spec's banker
    // tell) lands, so the silhouette names "flat cap" at 320px.
    ctx.strokeStyle = rgba('#F7EFD8', 0.95);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -27, 35, 24, 0, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
    ctx.restore();
    const brimDir2 = (r.look ?? 0) >= 0 ? 1 : -1;
    ctx.fillStyle = '#2B333E';
    ctx.save();
    ctx.translate(brimDir2 * 6, -23);
    ctx.rotate(brimDir2 * -0.08);
    roundRect(ctx, brimDir2 > 0 ? 0 : -26, -5, 26, 10, 4);
    ctx.fill();
    // the peak — the small visor wedge under the brim's leading edge
    ctx.beginPath();
    ctx.moveTo(brimDir2 > 0 ? 18 : -18, 3);
    ctx.lineTo(brimDir2 > 0 ? 27 : -27, 8);
    ctx.lineTo(brimDir2 > 0 ? 18 : -18, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // the nose — AUDIT-ROUND-3 (Fix 1): RETIRED on the becker head. The
  // close-up panel read the white wedge as "a stray gray triangle
  // floating off the head's left edge — a rendering artifact, not a
  // feature". The becker head's design contract is ZERO interior
  // clutter; the nose broke it at both scales. The legacy cream heads
  // keep their ink hint (they are not the shipped style).
  // C2 (Market-Standard Visual Audit — THE WASHED-OUT FACE): the TWO
  // whisper nose channels (a 0.5-alpha legacy stroke + a 0.45-alpha
  // rig-1.4 hint) are unified into ONE drawn nose at FULL ink with the
  // same screen-space floor discipline the eyes run — the face's third
  // anchor (eyes / nose / mouth) at every rig, not a blush between them.
  if (!becker) {
    ctx.strokeStyle = FACE_INK;
    ctx.lineWidth = Math.max(2.4, featureFloor(FACE_FLOOR_PX.nose));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4.5, -1.5);
    ctx.quadraticCurveTo(9.5, 5, 5.5, 9.5);
    ctx.stroke();
    // the nostril shadow — one small ellipse under the stroke's tip
    ctx.fillStyle = rgba(FACE_INK, 0.30);
    ctx.beginPath();
    ctx.ellipse(3.5, 10.5, 3.2, 2.1, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  // AUDIT-ROUND-2 (fix 21 — CHARACTER RIM LIGHT): the head's upper-right
  // rim — one warm ivory arc on the light side (the film's light is
  // upper-right; every shadow already falls lower-left). An EDGE, so it
  // survives the 320px downsample; the head stops reading as a decal
  // pasted on a lit room and starts reading as an object IN the light.
  {
    // P1 head v3 (D-8): the rim rides CLIPPED to the egg silhouette — the
    // unclipped arc bled past the crown and read as a white patch on the
    // head top (verified on frames 13/15). The ivory head skips it (ivory
    // on ivory is invisible by construction).
    if (!ivory) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, -1, 35, 42, 0, 0, Math.PI * 2);
      ctx.clip();
      ctx.strokeStyle = '#F7EFD8';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      // C1: rim light follows the egg ellipse, not the old circle
      ctx.ellipse(0, -1, 35 - 1.8, 42 - 1.8, 0, -Math.PI * 0.52, -Math.PI * 0.02);
      ctx.stroke();
      ctx.restore();
    }
  }
  // eyes + glints
  // v10 (panel CHAR-2): GAZE WANDER — the look value drifts ±0.15 on a 7.4s
  // cycle. A fixed pupil for 40 seconds is the "cardboard cutout" tell;
  // the eye leading the head is what makes an illustrated character feel
  // operated. Clamped to the existing look range; deterministic in t.
  const lookBase = clamp01((r.look ?? 0) * 0.5 + 0.5) * 2 - 1;
  const look = clamp(lookBase + Math.sin(t / LIFE.gazeMs + seed * 1.4) * 0.15, -1, 1);
  const eyeDX = look * 7;
  // AUDIT-2 / 0.2 (report §10.1, C3) — the RAISED-COSINE BLINK. The old
  // blink was `((t + seed*700) % 4200) < 120 ? 0.12 : 1` — a single-frame
  // pop the panel read instantly ("a step"). Now: close over ~2 frames
  // (raised cosine into full closure), hold ~1, open over ~2 — a pure
  // function of t, phase-shifted per seed so two hosts never blink in
  // unison. The pop is gone; the lid lives.
  const bt = (t + (seed * 0.173) * LIFE.blinkMs) % LIFE.blinkMs;
  let closed = 0;
  if (bt < 60) closed = 0.5 * (1 - Math.cos((bt / 60) * Math.PI));
  else if (bt < 90) closed = 1;
  else if (bt < 150) closed = 0.5 * (1 + Math.cos(((bt - 90) / 60) * Math.PI));
  // 100-JUDGE PANEL / Phase 1 item 3 — TAKE GRAMMAR: the take() helper's
  // blink closure rides ON TOP of the idle clock (closed through the
  // overshoot, opening across the settle — see stickman.ts take()).
  closed = Math.max(closed, pose.blinkT ?? 0);
  const blink = 1 - closed * 0.88;
  // AUDIT-2 / 1.2 (report §10.2, C2) — the EXPRESSION RIG, three
  // components, all pure functions of the existing pose weights:
  //   surprise  (browRaise > 0.55) → sclera eyes, DILATED pupils, arched
  //              brows (quadratic, not straight);
  //   concerned (browAngle > 8)    → half-lid overlays, inner-up brows;
  //   squint    (low browRaise + smile) → warm lids at 45%.
  // Six readable emotions (surprised / worried / skeptical / delighted /
  // deadpan / warm) from the data SceneCtx already carries.
  const surprise = clamp01((pose.browRaise - 0.55) / 0.45);
  const concerned = clamp01((pose.browAngle - 8) / 12);
  const squint = clamp01((0.35 - pose.browRaise) / 0.35) * clamp01(pose.smile) * 0.45;
  const lid = Math.max(concerned * 0.5, squint);
  const eyeOpen = blink * (1 - lid);
  // PANEL-12 / P0-5 (report §12.5) — TWO-STATE EYES. Above browRaise 0.6
  // (surprise / aha / shock) the dot eyes open into 6.2px white sclera
  // with ink pupils (+ AUDIT-2 dilation on surprise); below the threshold
  // the dots stay (calm register). C4: dot radius 4.6 → 5.2 so the face
  // survives the 320px feed referee.
  // P1-4 (audit Table 3): per-eye SILHOUETTE scale — pose.eyeL/eyeR (the
  // wry squint-smirk 0.55/1.12, warm 1.15) multiplies each eye's radii:
  // emotions that change SHAPES survive the phone gate. And P1-1
  // 'becker': white dot eyes on the solid ink head — the sclera swap
  // never fires (no interior clutter; the tilt + scale carry it).
  const eyeSL = pose.eyeL ?? 1;
  const eyeSR = pose.eyeR ?? 1;
  // AUDIT-ROUND-2 (fix 9 — FACE FLOOR AT SCALE): the dot eyes at the
  // standard host rig scale (2.05) were 5.4 rig units — ~11px radius at
  // 1080p, under 2px at the 320px feed gate ("the smile/eyes collapse
  // into gray mush"). Scale-coupled floor: above rig scale 1.5 the eyes
  // STOP SHRINKING WITH THE RIG AND ENLARGE — 7.5 rig units (≈15px radius
  // at 1080p, 2.5px at the gate on the solid-ink head where the white
  // dots carry their own contrast), spacing ±11 kept. The reaction
  // close-ups already proved the mechanism (they scored highest).
  // Phase 1 item 2 (report §6): the floor IS the caricature now —
  // 7.5 -> 9 units ("let the eye radius run to 9 units at host scale").
  // The 1.25x head + 9-unit eyes is the Becker-grade caricature that
  // reads at 320px from ANY staging, not just close-ups.
  // D-8 (100-judge dossier): the 9-unit bare-white ovals read googly —
  // sclera drops to 6.5 units and INK PUPILS restore a focus point (the
  // gaze now reads; the whites stop dominating the face). The ivory host
  // head uses the ink-dot branch below; the becker tier is now floored in
  // SCREEN space (the beckerEyeR definition below — PANEL ACCEPTANCE fix 7).
  // 100-JUDGE AUDIT / fix 6.1 (THE SCREEN-PX FACE FLOOR): features sized in
  // rig units die at the feed — the harness measured 0px of face ink at 320
  // on the cold open. Every host feature now clamps to a SCREEN-space floor:
  // below this local value the feature grows instead of shrinking with the
  // rig (7.0 local ≈ 2.3px of eye radius at the 320 twin at any scale).
  // (headXform/featureFloor hoisted above — the C2 face floors share them.)
  // PANEL ACCEPTANCE (audit FIX 4 — THUMBNAIL-FACE PARITY): at hero scales
  // (rig ≥ 2.0 — the editorial and reaction stagings) the face runs the
  // THUMBNAIL's values: eye radius 8.6 units, so the character who earns
  // the click is the character who appears. Below hero the existing
  // screen-space floor governs unchanged.
  // PHASE-1 VISUAL AUDIT (Fix 4 — EYE MASS +30%, report Phase 1 "Face"):
  // the face's single biggest feed lever. Every eye term scales 1.3×:
  // hero dot eye 8.6 → 11.2 units, hero sclera 6.4 → 8.3, lens 11 → 13.5,
  // becker cast eyes 5.4/4.6 → 7.0/6.0, pupils up with them — and the
  // spacing widens ±11 → ±14 so the bigger masses still breathe. The
  // screen-space floors scale with the same factor so the feed never
  // starves the face again.
  // FP0 (Verdict P0 — FACE RE-KEY): the hero constants shrink with the egg
  // (0.72x) so the caricature keeps the premium ratios; the screen-space
  // floors stay unchanged so the feed never starves. The lens retires as the
  // DOMINANT feature — it is now a SECONDARY ACCENT: radius proportional to
  // the eye (sclera x1.28), thinner wire — the brows carry the emotion.
  // B11 FIX (100-Judge report — FACE PARITY DOWN TO RIG 1.5): the hero
  // face values applied only at rig >= 2, so every working side-host
  // staging (1.2-1.5) shipped a starved face — below the feed's perception
  // floor and below the thumbnail face the viewer clicked. The parity gate
  // lowers to 1.5: every certified staging carries the face that earned
  // the click. (Screen-space floors unchanged below that.)
  const eyeR = Math.max(5.2, featureFloor(9.1), scale >= 0.9 ? 8.4 : 0);
  // A7 (market review, defect A7 — THE FACE PARITY GATE DROPS TO 0.9): the
  // old 1.5 gate starved every working side-host staging of the caricature
  // eyes — at the 320 twin the face resolved to a light oval with faint
  // dots. Every certified staging now carries the eyes that earned the click.
  // 100-JUDGE PANEL REPORT (defect D12 — THE SKULL READ): below rig scale
  // 1.0 the becker head's PURE-WHITE features (sclera, brows, mouth) on
  // the solid ink read as a grinning skull at feed scale (the coffee
  // character drew as "a grinning raccoon standing on the letter"). The
  // small-scale becker face switches its feature ink from pure white to
  // the film's warm ivory (#F7EFD8 — the same tone as the rim light and
  // the cap seam), sclera shrinks a step: the features read as drawn ink
  // on a dark head, not as bone glow.
  const smallHead = scale < 1.0;
  const faceInk = smallHead ? '#F7EFD8' : '#FFFFFF';
  // PANEL ACCEPTANCE (audit FIX 7 — THE CAST FACE FLOOR): the becker cast
  // heads (prof / worker) now take the same screen-space floor the ivory
  // host has — below ~6px of sclera at 1080p the eyes grow instead of
  // shrinking with the rig, so the cast reads as faces at side-host scale.
  const beckerEyeR = Math.max(smallHead ? 7.5 : 8.5, featureFloor(11.5));
  // A4 (market review, defect A4 — THE CAST HAS FACES): the old 7.8px
  // screen floor resolved to ~1.3px on the 320 twin — the worker and the
  // prof drew as dark blob heads. 11.5px at 1080 = ~2px at the feed: the
  // cast reads as faces at every certified staging, one cast language.
  // PHASE-0 (100-judge report §11 Phase 0 — THE FACE REBUILD): wire-frame
  // professor proportions. The lens radius carries the scale; sclera and
  // pupil DERIVE from it (pupil ≈ one-third of the lens radius), and every
  // term keeps a screen-space floor so the face never starves at the feed.
  // The old construction — 6.6-7.6px rounded-rect rims with ink-dot eyes and
  // the brows overlapping the rim line — fused into the solid goggle-mask the
  // panel convicted ("robot / raccoon / panda", never "professor").
  // PHASE-1 FACE FILL (audit §7 — "features occupy a quarter of the face"):
  // the lens radius carries the scale; sclera and pupil DERIVE from it
  // (pupil ≈ one-third of the lens radius), and every term keeps a screen-
  // space floor so the face never starves at the feed. The audit's face-area
  // measurement put the shipped features at ~22% of the face — the fill pass
  // raises every feature floor (lens 9.5 → 11, sclera hero 5.2 → 6.4, pupil
  // share 0.52 → 0.55) toward the ~45% feature-area band the panel scored.
  // FP0 (Verdict P0 — INK-DOMINANT EYES): hero sclera 8.3 → 6.2 rides the
  // smaller egg; the pupil derives from the SCLERA (0.76 of its radius =
  // 58% of the eye's area — past the verdict's 55% floor), never from the
  // lens, so the eye reads ink-first at every scale.
  // C1 FIX (market review §2.1 — THE FACE HIERARCHY): the eyes become the
  // face's FIRST read, not its third. Hero sclera 6.2 → 9.5 rig units (the
  // thumbnail's big bright eyes), the pupil derives at 0.58 of the sclera
  // (a guaranteed ivory crescent ~42% of the eye's area), and the glasses
  // wire stays a FRAME (sclera × 1.18, capped +2.5) instead of a rival mass.
  const scleraR = Math.max(5.5, featureFloor(6.2), scale >= 0.9 ? 7.4 : 0);
  // A7+A8 (market review): the parity gate drops to 0.9 (working stagings
  // get the whites+pupils), and the hero sclera 9.5 -> 7.4 — the D-8 googly
  // read retires AGAIN (the file's own history convicted 9-unit whites once
  // before C1 raised them back). 7.4 stays eyes-first; the pupil share
  // below restores the ink mass.
  // C1: the lens is a secondary accent — proportional to the eye, capped so
  // two big rims never fuse into the goggle mask the earlier audits convicted.
  const lensR = Math.max(9.0, featureFloor(6.5), Math.min(scleraR * 1.18, scleraR + 2.5));
  const ivoryPupR = Math.max(3.9, featureFloor(4.9), scleraR * 0.64); // A8: ink-dominant pupil — the whites stop dominating the eye
  if (becker) {
    ctx.fillStyle = faceInk;
    ctx.beginPath();
    ctx.ellipse(-14 + eyeDX, -6, beckerEyeR * eyeSL, beckerEyeR * eyeOpen * eyeSL, 0, 0, Math.PI * 2);
    ctx.ellipse(14 + eyeDX, -6, beckerEyeR * eyeSR, beckerEyeR * eyeOpen * eyeSR, 0, 0, Math.PI * 2);
    ctx.fill();
    // D-8: ink pupils inside the sclera — the missing focus point was the
    // googly read's root cause
    ctx.fillStyle = ink;
    const pupR = Math.max(3.8 * (1 + surprise * 0.28), featureFloor(5.0)); // A4: pupil floor — the focus point survives the feed
    ctx.beginPath();
    ctx.ellipse(-14 + eyeDX, -6, pupR * eyeSL, pupR * eyeOpen * eyeSL, 0, 0, Math.PI * 2);
    ctx.ellipse(14 + eyeDX, -6, pupR * eyeSR, pupR * eyeOpen * eyeSR, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (ivory) {
    // PHASE-0: the ivory host ALWAYS wears its eyes — white sclera ovals
    // with ink pupils (the D-8 focus-point rule), drawn here BEFORE the wire
    // rims so the frames stroke over the eyes like worn glasses. Surprise
    // dilates the pupils on top; per-eye silhouette scales and the blink
    // ride the same ellipse math as every other branch.
    // FP0 (Verdict P0 — SHOCK IS BROW + LID + JAW, NEVER BLACK OVALS): the
    // sclera OPENS with surprise (x1.12) while the pupil's cap TIGHTENS
    // (0.74 -> 0.60 of the sclera radius) — the gasp reads as arched brows +
    // jaw drop + wide bright eyes, with an ivory crescent guaranteed at
    // every scale. The filled-black-goggle failure mode is now impossible.
    const surSclera = scleraR * (1 + surprise * 0.12);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(-14 + eyeDX, -6, surSclera * eyeSL, surSclera * eyeOpen * eyeSL, 0, 0, Math.PI * 2);
    ctx.ellipse(14 + eyeDX, -6, surSclera * eyeSR, surSclera * eyeOpen * eyeSR, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = FACE_INK;
    // 100-JUDGE REPORT (fix D02/D26 — THE GOGGLE READ): the pupil ran at
    // 0.55 of the LENS radius — 89% of the sclera's diameter — and the
    // surprise dilation (x1.28) bloated it PAST the sclera entirely, so
    // the shock close-up drew two solid ink ovals with no white left:
    // dark goggles, not eyes. The pupil is now capped INSIDE the sclera
    // at 74% of its radius — still ink-dominant (the drawn-caricature
    // standard), but a visible ivory crescent survives at every scale and
    // the gasp can no longer swallow the eye.
    const pup = Math.min(ivoryPupR * (1 + surprise * 0.1), surSclera * (0.74 - 0.14 * surprise)); // FP0: whites survive the gasp
    ctx.beginPath();
    ctx.ellipse(-14 + eyeDX, -6, pup * eyeSL, pup * eyeOpen * eyeSL, 0, 0, Math.PI * 2);
    ctx.ellipse(14 + eyeDX, -6, pup * eyeSR, pup * eyeOpen * eyeSR, 0, 0, Math.PI * 2);
    ctx.fill();
    // pupil glints — the alive eye. C2: the glint share restores to 0.26
    // (the deliberate cut to 0.18 left dead dot eyes) with a 2px screen
    // floor — the alive-eye read survives every certified rig without
    // re-dominting the whites (the pupil keeps 58% of the eye's area).
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(-14 + eyeDX - pup * 0.38, -6 - pup * 0.42, Math.max(FACE_FLOOR_PX.glint, pup * 0.26), 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(14 + eyeDX + pup * 0.38, -6 - pup * 0.42, Math.max(FACE_FLOOR_PX.glint, pup * 0.26), 0, Math.PI * 2); ctx.fill();
  } else if (pose.browRaise > 0.55) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(-14 + eyeDX, -6, eyeR * 1.19 * eyeSL, eyeR * 1.19 * eyeOpen * eyeSL, 0, 0, Math.PI * 2);
    ctx.ellipse(14 + eyeDX, -6, eyeR * 1.19 * eyeSR, eyeR * 1.19 * eyeOpen * eyeSR, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ink;
    const pupR = 4.4 * (1 + surprise * 0.28); // AUDIT-2: pupil dilation; PHASE-1: +30% with the eye mass
    ctx.beginPath();
    ctx.ellipse(-14 + eyeDX, -6, pupR * eyeSL, pupR * eyeOpen * eyeSL, 0, 0, Math.PI * 2);
    ctx.ellipse(14 + eyeDX, -6, pupR * eyeSR, pupR * eyeOpen * eyeSR, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = FACE_INK;
    ctx.beginPath();
    ctx.ellipse(-14 + eyeDX, -6, eyeR * eyeSL, eyeR * eyeOpen * eyeSL, 0, 0, Math.PI * 2);
    ctx.ellipse(14 + eyeDX, -6, eyeR * eyeSR, eyeR * eyeOpen * eyeSR, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // AUDIT-2 / 1.2: the eyelid line — when a lid is active, an ink stroke
  // rides the lid's lower edge so the squint/concern reads as anatomy,
  // not as a shorter eye. C2: the lid draws in FACE_INK (it was the
  // room's ivory — a lid line invisible on the face it belongs to).
  if (lid > 0.08 && !becker) {
    ctx.strokeStyle = FACE_INK;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    const lidY = -6 - 5.2 * (1 - lid);
    ctx.beginPath();
    ctx.moveTo(-19 + eyeDX, lidY);
    ctx.lineTo(-7.5 + eyeDX, lidY - 1.5);
    ctx.moveTo(7.5 + eyeDX, lidY - 1.5);
    ctx.lineTo(19 + eyeDX, lidY);
    ctx.stroke();
  }
  // A4 FIX (100-JUDGE PANEL REPORT §2.1 — THE MID-FACE ANCHOR) — RETIRED
  // by the C2 nose unification: the one drawn nose above now runs at every
  // rig with its screen-space floor, so the separate rig-1.4 whisper hint
  // (a second, competing nose channel) has nothing left to do.
  // PHASE-1 VISUAL AUDIT (Fix 4 — ONE DOMINANT BROW CHANNEL, report
  // Phase 1 "Face"): the face carried THREE competing brow systems — the
  // becker white double-arc, the 3-shape switch (neutral / surprise-arch /
  // concerned-kink) — brows that fought each other for shape authority.
  // ONE channel now: a single bold arc per side whose curvature is driven
  // by ONE scalar, the dominant emotion (surprise − concerned): positive
  // arches toward surprise, negative flattens toward the concern kink,
  // zero sits at the house line. browRaise still lifts the pair,
  // browAngle still tilts it — but the SHAPE authority is one channel,
  // the same geometry on every head type (ink, ivory, becker).
  const browEmo0 = surprise - concerned;
  // U-3 (fix-run 2026-12 — THE FACE ACTS): the voStyle clock biases the
  // ONE dominant brow channel — reveal/urgent arch +0.3 with a 2-screen-px
  // lift, quote flattens toward the concern kink, calm/neutral hold the
  // house line. Pure function of the beat's own vocal direction.
  const voLiftOn = r.voStyle === 'reveal' || r.voStyle === 'urgent';
  const voBrowLift = voLiftOn ? featureFloor(2.0) : 0;
  const voBrowEmo = r.voStyle === 'quote' ? -0.35
    : voLiftOn ? 0.3
    : 0;
  const browEmo = Math.max(-1, Math.min(1, browEmo0 + voBrowEmo));
  const drawBrow = (dir: number): void => {
    const bRaise = pose.browRaise * AMP.browTravelPx;
    const bAng = pose.browAngle * D2R;
    const x0 = dir * (8 + eyeDX), x1 = dir * (24 + eyeDX);
    // B4 RE-SPEC (Visual Quality Audit §3.1 — BROWS RIDE THE GLASSES): the
    // rest line sits ON the lens rim (gap ≤ 3 units) instead of 5 units of
    // ivory lift above it — the brow arch reads as attached to the face at
    // every rig, and the travel (AMP.browTravelPx 40 → 14) keeps even the
    // full-surprise arch inside the forehead's own band.
    // A4 FIX (100-JUDGE PANEL REPORT §2.1 — BROWS ABOVE THE WIRE): the rest
    // line lifts 2 head-units ABOVE the glasses rim at every rig — the brow
    // band and the lens wire read as two separate features at side-host
    // scale instead of one fused goggle-mask.
    const lift = (ivory ? 3.2 : 0) + 2.0;
    const y0 = -15.5 - lift - bRaise - voBrowLift - dir * Math.tan(bAng) * 4.5;
    const y1 = -13.5 - lift - bRaise - voBrowLift + dir * Math.tan(bAng) * 4.5;
    // C2 — the brows draw in FACE_INK at a 6px screen floor: the brow band
    // is the face's expression engine and it drew at whisper values on the
    // ivory fill (the audit's "brows at 4.6px" conviction).
    ctx.strokeStyle = becker ? faceInk : FACE_INK;
    ctx.lineWidth = Math.max(smallHead ? 4.4 : 5.0, featureFloor(FACE_FLOOR_PX.brow));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 - 12 * browEmo, x1, y1);
    ctx.stroke();
  };
  drawBrow(-1);
  drawBrow(1);
  if (!becker && !ivory) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(-12 + eyeDX, -7.5, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(15.5 + eyeDX, -7.5, 2.3, 0, Math.PI * 2); ctx.fill();
  } // P1-1 'becker': no glints — zero interior clutter
    // PHASE-0 'ivory': glints moved ONTO the pupils inside the sclera branch
  // 100-JUDGE AUDIT / fix 6.1 — THE SIGNATURE FEATURE (round ink glasses).
  // The audit's prescription: "premium brands customize the stick man — a
  // signature character, outfit, or accessories". The host is the film's one
  // unvariant character, so the glasses go on the IVORY host head only (the
  // becker cast variants stay silhouette-different: cap, mug, bare head).
  // They are chosen because they are the Data Desk brand made flesh, they
  // carry ~20px of solid ink into the 320px head window (the face-ink gate
  // measured 0px BEFORE), and they END the head-style drift the audit
  // convicted — the host is now THE character with the glasses, everywhere.
  if (ivory) {
    // C2 — THE GLASSES AT FULL INK: the wire drew at 0.9 alpha of the
    // ROOM's ivory ink on the ivory face (a 3.4px floor that resolved to
    // ~1px at side rigs) — the character's signature feature was its
    // faintest. The signature draws at FULL FACE_INK with the same
    // screen-space floor discipline the eyes run (4.6px).
    // U1d (visual review 2026-12 — THE SUNGLASS DRIFT, flaw CD-4): the
    // 4.6px rim floor out-massed the lens interior at close-up — the
    // signature read toward sunglasses. The rim floor drops to 3.2px (a
    // frame, not a mask) and each lens gains a faint interior wash so the
    // glasses read as WORN glass at every rig.
    ctx.strokeStyle = FACE_INK;
    ctx.lineWidth = Math.max(1.2, featureFloor(FACE_FLOOR_PX.glasses - 1.4));
    ctx.lineCap = 'round';
    const gR = lensR;
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(-14 + eyeDX, -6, gR - 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(14 + eyeDX, -6, gR - 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-14 + eyeDX, -6, gR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(14 + eyeDX, -6, gR, 0, Math.PI * 2);
    ctx.stroke();
    // the bridge — a short saddle arc between the lenses
    ctx.beginPath();
    ctx.moveTo(-14 + gR + eyeDX, -8.5);
    ctx.quadraticCurveTo(eyeDX, -13, 14 - gR + eyeDX, -8.5);
    ctx.stroke();
    // the temples — short ink stubs to the head's edge
    ctx.beginPath();
    ctx.moveTo(-14 - gR + eyeDX, -7);
    ctx.lineTo(-36 + eyeDX * 0.4, -11);
    ctx.moveTo(14 + gR + eyeDX, -7);
    ctx.lineTo(36 + eyeDX * 0.4, -11);
    ctx.stroke();
  }
  // (the old 3-shape brow switch retired — PHASE-1 VISUAL AUDIT: the ONE
  // DOMINANT BROW CHANNEL above is the single brow system on every head
  // type; the surprise-arch / concerned-kink shapes now live as the two
  // extremes of its one curvature scalar, not as competing branches.)
  // AUDIT-3 / §3.1 (report Phase 3.1 — DIFFERENTIATE CHARACTER TWO): the
  // 'prof' variant's round glasses. Two BOLD stroked circles with a light
  // lens fill + a bridge — sized to survive the 320px feed (the round-5
  // panel: "glasses only work if they're drawn oversized/bold enough to
  // survive the thumbnail pass"). At the coffee character's 0.75× the
  // lenses read as a face accessory, not facial texture.
  if (prof) {
    // the lens fill — a light wash so the frames read as GLASSES,
    // not as two more face lines
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(-14 + eyeDX, -5.5, 15.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(14 + eyeDX, -5.5, 15.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    // lenses — centered on the eye line, oversized on purpose
    ctx.beginPath();
    ctx.arc(-14 + eyeDX, -5.5, 15.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(14 + eyeDX, -5.5, 15.5, 0, Math.PI * 2);
    ctx.stroke();
    // the bridge
    ctx.beginPath();
    ctx.moveTo(-2 + eyeDX, -8.5);
    ctx.lineTo(2 + eyeDX, -8.5);
    ctx.stroke();
  }
  // mouth (v3: articulate talk envelope when speaking, panel P0-4)
  // BLUEPRINT Phase 2: the reaction jaw multiplier reaches the mouth.
  // P1-1: becker draws it in white on the solid head.
  // 100-JUDGE AUDIT (Part 8.2): the mouth now takes a viseme hint, derived
  // from the active word's first letter via visemeAt(). The same wordTimes
  // array that drives the talk envelope also drives the viseme — zero
  // additional data flow cost. The host call site passes the beat's word
  // texts; without them the viseme defaults to 'X' (the original envelope).
  // PLAYBOOK P3: jawOpen (the head squash channel) is computed above the
  // transform stack; this block draws the mouth shape itself.
  {
    let vm: import('./stickman-v2').Viseme = 'X';
    let vmPrev: import('./stickman-v2').Viseme = 'X';
    if (r.talk && (r.talk > 0.15) && (r as any).wordTexts && (r as any).wordTimes) {
      const wt = (r as any).beatT ?? 0;
      vm = visemeAt(wt, (r as any).wordTimes ?? [], (r as any).wordTexts ?? []);
      // S-10: the register ~140ms ago — the smoothing source at close-ups
      vmPrev = visemeAt(wt - 140, (r as any).wordTimes ?? [], (r as any).wordTexts ?? []);
    }
    // B4 RE-SPEC (Visual Quality Audit §3.1 — THE NEUTRAL SHOCK): the
    // twist close-up rendered a hanging-armed figure with a small dot
    // mouth — the gasp read as idle standing. Surprise above 0.55 now
    // owns the mouth: an effective talk of ≥0.86 forces the round-O gasp
    // register even between words, so a shocked face ALWAYS has a shocked
    // mouth (thumbnail-face parity — the click face is the film face).
    // U-3 (fix-run 2026-12 — THE FACE ACTS): the voStyle clock keys the
    // mouth's register to the beat's vocal direction — reveal holds the
    // round-O (the announced number's face), urgent keeps the open jaw,
    // quote PRESSES the line flat (the borrowed words' face — a drawn
    // flat-line mouth, not the warm crescent), calm/neutral release to
    // the house crescent. Same clock the TTS rate/pitch already ride.
    const voOn = (r.talk ?? 0) > 0.1;
    let mouthTalk = (r.talk ?? 0) > 0.18
      ? (r.talk ?? 0)
      : (surprise > 0.55 ? Math.max(0.86, surprise) : (r.talk ?? 0));
    if (voOn && r.voStyle === 'reveal') mouthTalk = Math.max(mouthTalk, 0.9);
    if (voOn && r.voStyle === 'urgent') mouthTalk = Math.max(mouthTalk, 0.62);
    const smileEff = r.voStyle === 'quote' ? Math.min(pose.smile, -0.4) : pose.smile;
    const mouthPress = r.voStyle === 'quote';
    drawMouthV2(ctx, eyeDX, smileEff, mouthTalk, jaw2x, becker ? faceInk : FACE_INK, scale > 1.5, vm, (r.jawBoost || r.voStyle === 'reveal') ? 1.5 : 1.25, vmPrev, mouthPress);
  }
  // cheek warmth — very subtle (P1-1 'becker': skipped — no interior clutter)
  // 100-JUDGE PANEL REPORT (fix A4): cheek warmth 0.16 → 0.09 — the plush
  // circles read as doll blush on a presenter; a whisper keeps the warmth.
  if (!becker) {
    ctx.fillStyle = rgba(PALETTE.down, 0.09);
    ctx.beginPath(); ctx.ellipse(-21, 7, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(21, 7, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.restore();
  // PHASE 3 (Composition & value): the subject registers the frame-area
  // occupancy it actually drew (bbox measured from the joints above,
  // scaled to screen px, positioned at the draw's translate). Only
  // subject-tagged stagings register — participants/markers stay governed
  // by the height tiers. Group-tagged figures merge in the registry.
  if (isSubject && FIG_BB.maxX > FIG_BB.minX) {
    const fc = frameContext();
    const bbX0 = r.flip ? cx - FIG_BB.maxX * scale : cx + FIG_BB.minX * scale;
    const bbX1 = r.flip ? cx - FIG_BB.minX * scale : cx + FIG_BB.maxX * scale;
    registerFigureArea(fc.sceneKey, r.figureTag ?? 'subject',
      bbX0, groundY + FIG_BB.minY * scale, bbX1 - bbX0, (FIG_BB.maxY - FIG_BB.minY) * scale,
      fc.W, fc.H, r.subjectGroup);
  }
}
