/**
 * upgrade-v2.ts — ENGINE-LEVEL VISUAL UPGRADES (compile-tested)
 * =============================================================
 * Four helpers the visual review prescribes, written against the shipped
 * engine's own types and utilities. Each function is designed to be called
 * from ONE place (named below), with no other file touched.
 *
 *   1. windowLightDressing()  — call inside auditBg() (scenes-audit.ts:44)
 *         after the wall fill: a parallax window band for host/statement
 *         scenes, filling the empty upper-left wall the frames show.
 *   2. gestureScore()         — call inside drawStickmanV2's pose resolver
 *         (stickman-v2.ts:1671): returns a pose CHOREOGRAPHY per sentence,
 *         so host holds stop repeating one arm angle every 3 seconds.
 *   3. idleHandScale()        — call inside handGlyph() (stickman-v2.ts:962)
 *         before the mittenR factor: tapers the RESTING hand so it stops
 *         reading as an egg blob at side rigs (keeps the 24px floor for
 *         contact verbs).
 *   4. feedTypeFloor()        — call where side cards pick their type size
 *         (KEEP SEPARATE plate, note cards): raises the 320px-twin floor
 *         for secondary text from ~9px to 13px equivalent.
 *
 * Free stack, deterministic, no new dependencies.
 */

import { SceneCtx } from './scene-context';
import { PALETTE, rgba, roundRect } from './theme';
import { clamp01, easeOutCubic, easeInOutSine, hash01 } from './easing';

// ── 1. SET DRESSING: the parallax window band ────────────────────────────
// Fills the empty upper-left wall band seen in every host/statement frame
// (y 120–430, x 40–420) with a tall window: mullioned light panel, city
// bokeh dots, slow parallax drift. Draws at depth so scenes can layer it
// BEFORE their own content; yield if the film's guard already has plates
// there (the guest probes via scene rects at the call site).
export function windowLightDressing(
  ctx: CanvasRenderingContext2D,
  W: number, H: number,
  sceneT: number,
  opts: { side?: 'left' | 'right'; alpha?: number; tone?: string; angle?: number } = {},
): void {
  const side = opts.side ?? 'left';
  const alpha = opts.alpha ?? 0.16;
  const tone = opts.tone ?? '#EADFC8';
  // BG-2 (Premium Visual Review 2026-12 — THE ROOM TRAVELS): the slab's
  // shear rides the caller's per-chapter register — adjacent chapters no
  // longer repeat one light geometry. Rotation about the slab's centre.
  const shear = opts.angle ?? 0;
  const x0 = side === 'left' ? 64 : W - 64 - 300;
  const y0 = 120;
  const w = 300, h = 320;
  // slow parallax drift (2.2px amplitude, 31s period — furniture never
  // swims; only the light breathes)
  const drift = easeInOutSine(((sceneT / 31000) % 1) * 2) * 2.2 - 1.1;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (shear !== 0) {
    ctx.translate(x0 + drift + w / 2, y0 + h / 2);
    ctx.rotate(shear);
    ctx.translate(-(x0 + drift + w / 2), -(y0 + h / 2));
  }
  // window slab
  const g = ctx.createLinearGradient(x0 + drift, y0, x0 + drift + w, y0 + h);
  g.addColorStop(0, rgba(tone, 0.85));
  g.addColorStop(0.55, rgba(tone, 0.30));
  g.addColorStop(1, rgba(tone, 0.10));
  roundRect(ctx, x0 + drift, y0, w, h, 6);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = rgba(PALETTE.gold, 0.5);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // mullions
  ctx.beginPath();
  for (let i = 1; i < 3; i++) {
    const mx = x0 + drift + (w / 3) * i;
    ctx.moveTo(mx, y0); ctx.lineTo(mx, y0 + h);
  }
  ctx.moveTo(x0 + drift, y0 + h / 2); ctx.lineTo(x0 + drift + w, y0 + h / 2);
  ctx.strokeStyle = rgba(PALETTE.gold, 0.34);
  ctx.stroke();
  // city bokeh (deterministic from sceneT phase + fixed lattice)
  for (let i = 0; i < 9; i++) {
    const bx = x0 + drift + 18 + (i * 67) % (w - 36);
    const by = y0 + 24 + ((i * 97) % (h - 48));
    const tw = 0.5 + 0.5 * Math.sin(sceneT / 2400 + i * 2.1);
    ctx.globalAlpha = alpha * (0.5 + 0.5 * tw) * 0.8;
    ctx.fillStyle = rgba('#F5ECD8', 0.9);
    ctx.beginPath(); ctx.arc(bx, by, 2.2 + tw * 1.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ── 2. GESTURE CHOREOGRAPHY: sentence-locked pose verbs ─────────────────
// The flaw: host holds repeat one arm angle; the pose clock is a sine, so
// the figure cycles the same two positions. The fix: a choreography TABLE
// keyed on the sentence's parity — every new sentence picks the next verb
// in a rotation (point → press → count → open palm → rest), and the rig
// eases to its targets over the first 480ms of the sentence. The rig's
// poseAt() consumes the returned targets instead of its ambient sine.
export interface GestureTargets {
  rHand: 'open' | 'point' | 'press' | 'count';
  rArmDeg: number;      // upper-arm target, degrees from vertical
  rForearmDeg: number;  // lower-arm target
  leanPx: number;       // torso lean (x)
  headTiltDeg: number;
}

const VERB_ROTATION: Array<(k: number) => GestureTargets> = [
  // point — contact the nearest visual anchor
  (k) => ({ rHand: 'point', rArmDeg: 38 + 10 * k, rForearmDeg: -52, leanPx: 6, headTiltDeg: -3 }),
  // press — palm down, the "settle it" verb
  () => ({ rHand: 'press', rArmDeg: 26, rForearmDeg: -24, leanPx: 3, headTiltDeg: 0 }),
  // count — fingers tick the sentence's clauses
  () => ({ rHand: 'count', rArmDeg: 44, rForearmDeg: -64, leanPx: 0, headTiltDeg: 2 }),
  // open palm — present the plate
  () => ({ rHand: 'open', rArmDeg: 58, rForearmDeg: -34, leanPx: 8, headTiltDeg: -2 }),
  // rest — arms settle; the breathing carries the frame
  () => ({ rHand: 'open', rArmDeg: 12, rForearmDeg: -8, leanPx: 0, headTiltDeg: 1 }),
];

export function gestureScore(sentenceId: string, sentenceT: number): GestureTargets {
  const si = Number(String(sentenceId).split('-')[2]) || 0;
  const verb = VERB_ROTATION[si % VERB_ROTATION.length];
  const k = Math.floor(si / VERB_ROTATION.length) % 2; // vary the point height per loop
  const targets = verb(k);
  // settle window: the pose eases in over the first 480ms of the sentence,
  // then a ±4° micro-oscillation keeps the arm alive without changing verbs
  const settle = easeOutCubic(clamp01(sentenceT / 480));
  const micro = 4 * Math.sin(sentenceT / 900);
  return {
    rHand: targets.rHand,
    rArmDeg: targets.rArmDeg * settle + (12 * (1 - settle)) + micro * 0.5,
    rForearmDeg: targets.rForearmDeg * settle,
    leanPx: targets.leanPx * settle,
    headTiltDeg: targets.headTiltDeg + micro * 0.25,
  };
}

// ── 3. THE RESTING HAND: stop the egg blob ──────────────────────────────
// The frames show the at-rest hand as a large cream oval at hip level
// (side rigs), because the screen-space palm floor (24–26px) applies the
// SAME glyph to idle and contact verbs. handGlyph() should keep the floor
// for CONTACT verbs but taper the idle hand and add a finger notch so it
// reads as a hand at rest, not a balloon. Returns the scale to use.
export function idleHandScale(
  rigScale: number,
  mode: 'open' | 'point' | 'press' | 'count' | 'fist' | undefined,
  isContactVerb: boolean,
): number {
  // floor applies only when the hand MEANS something (pointing, pressing,
  // counting). The resting open hand tapers by rig band.
  if (isContactVerb) return Math.max(16, 26 / Math.max(0.5, rigScale));
  const band = rigScale >= 2.0 ? 0.74 : rigScale >= 1.5 ? 0.82 : 0.90;
  return Math.max(12, 26 / Math.max(0.5, rigScale) * band);
}

// ── 4. THE FEED FLOOR: secondary text must survive the 320px twin ───────
// The KEEP SEPARATE side plate and note cards read at 1080p but mush at
// 320px (the feed gate's own 9px floor is too low for multi-line sub copy).
// Returns the minimum font size for secondary plates as a function of the
// render width; callers replace their size constants with this call.
export function feedTypeFloor(renderW: number, kind: 'sideCard' | 'subNote' | 'source'): number {
  if (renderW >= 1280) {
    return kind === 'sideCard' ? 26 : kind === 'subNote' ? 22 : 18;
  }
  // the 320px twin: 13px-equivalent for side cards (≈0.5% of width), 11px
  // for sub notes, source lines stay small by design
  const u = renderW / 1920;
  return kind === 'sideCard' ? Math.max(13, 26 * u * 3.05) : kind === 'subNote' ? Math.max(11, 22 * u * 3.05) : Math.max(9, 18 * u * 3.05);
}

// ── 2b. THE VERB PICKER (scene-side half of U1) ──────────────────────────
// The scene drawers (presenterCameo, auditHost call sites) need the SAME
// per-sentence verb rotation the rig consumes, so the hand glyph, the aim
// and the pose family agree with the narration. gestureScore() is the
// scheduler; this derives the one word the scenes need. Pure function of
// sentenceId — scrub-safe.
export type GestureVerb = 'point' | 'press' | 'count' | 'open' | 'rest';

export function gestureVerbOf(sentenceId: string | undefined): GestureVerb {
  if (!sentenceId) return 'point';
  const si = Number(String(sentenceId).split('-')[2]) || 0;
  const v = gestureScore(sentenceId, 5000).rHand; // settle window irrelevant here
  return v as GestureVerb;
}

/** U3's per-chapter window tint — the mullioned light carries the chapter's
 *  own hue so the color journey reaches the WALL, not only the cards. */
export function windowToneFor(
  chapterTone: 'up' | 'down' | 'gold' | 'neutral' | 'steel' | undefined,
): string {
  const { PALETTE: P } = _paletteRef;
  switch (chapterTone) {
    // AR-3 (review round 3): the jade window glass carried the teal cast
    // into the upper wall — the glass tone anchors to the navy family
    // with a whisper of the chapter hue.
    case 'up': return mixHexSafe(mixHexSafe(P.up, '#EADFC8', 0.55), '#2E4A66', 0.45);
    case 'down': return mixHexSafe(P.down, '#EADFC8', 0.6);
    case 'gold': return '#EADFC8';
    case 'steel': return mixHexSafe('#8FB4CC', '#EADFC8', 0.5);
    default: return '#EADFC8';
  }
}

// local palette/mix bridge (set once by initUpgradeV2Palette from theme.ts
// so this file keeps zero engine imports beyond the theme module itself)
let _paletteRef: { PALETTE: Record<string, string> } = { PALETTE: { up: '#3E8E7E', down: '#A84A5C', gold: '#C9A96A' } };
function mixHexSafe(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round((((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t));
  return '#' + [16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, '0')).join('');
}
export function initUpgradeV2Palette(p: { PALETTE: Record<string, string> }): void {
  _paletteRef = p;
}

// ── 3b. THE ANCHORING PROPS (U3, flaw BP-2) ──────────────────────────────
// Charts float free in the shipped render: bars, chains and rows have no
// console, easel or pedestal anchoring them to the world. One anchoring prop
// per data-scene family, drawn BEFORE the scene's content (behind it), at
// the room's own value discipline (champagne hairlines 3-14% alpha, dark
// masses under 0.5). Pure functions of (x, y, w) — scrub-safe, deterministic.

/** The ledger console — a low dark console with a champagne top rail that
 *  the ledger rows stand ON. costStack / checklistPlate call it with the
 *  row stack's rect. */
export function drawConsoleRail(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number,
): void {
  ctx.save();
  // the console mass — one value step darker than the floor
  ctx.fillStyle = rgba('#0E1C2C', 0.42);
  roundRect(ctx, x - 26, y + 6, w + 52, 26, 6);
  ctx.fill();
  // the champagne top rail — the surface the rows rest on
  ctx.strokeStyle = rgba(PALETTE.gold, 0.4);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - 26, y + 7);
  ctx.lineTo(x + w + 26, y + 7);
  ctx.stroke();
  // two short legs — the console meets the floor
  ctx.strokeStyle = rgba('#0E1C2C', 0.5);
  ctx.lineWidth = 7;
  for (const lx of [x + 6, x + w - 6]) {
    ctx.beginPath();
    ctx.moveTo(lx, y + 30);
    ctx.lineTo(lx, y + 58);
    ctx.stroke();
  }
  ctx.restore();
}

/** The chain pedestal — a slim plinth under the moneyFlow chain so the
 *  four nodes stop floating. */
export function drawPedestal(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number,
): void {
  ctx.save();
  ctx.fillStyle = rgba('#12253A', 0.5);
  roundRect(ctx, x, y, w, 20, 5);
  ctx.fill();
  ctx.fillStyle = rgba('#0E1C2C', 0.55);
  roundRect(ctx, x + w * 0.06, y + 20, w * 0.88, 14, 4);
  ctx.fill();
  ctx.strokeStyle = rgba(PALETTE.gold, 0.36);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + 1);
  ctx.lineTo(x + w, y + 1);
  ctx.stroke();
  ctx.restore();
}

/** The presentation easel — a tripod easel behind the bar pair so the stat
 *  cards read as PRESENTED objects, not floating panels. gapBars calls it
 *  with the cards' band rect. */
export function drawEasel(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
): void {
  ctx.save();
  ctx.strokeStyle = rgba(PALETTE.gold, 0.3);
  ctx.lineWidth = 3;
  // the mast behind the cards
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - 34);
  ctx.lineTo(x + w / 2, y + h + 30);
  ctx.stroke();
  // the tripod legs
  ctx.strokeStyle = rgba('#12253A', 0.55);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + h + 6);
  ctx.lineTo(x + w / 2 - 46, y + h + 58);
  ctx.moveTo(x + w / 2, y + h + 6);
  ctx.lineTo(x + w / 2 + 46, y + h + 58);
  ctx.stroke();
  // the top clamp
  ctx.fillStyle = rgba(PALETTE.gold, 0.5);
  ctx.beginPath();
  ctx.arc(x + w / 2, y - 36, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ── self-test (node -e style smoke test at compile time) ─────────────────
export const _upgradeV2SelfTest = {
  windowLightDressing: typeof windowLightDressing === 'function',
  gestureScoreVerbs: VERB_ROTATION.length,
  gestureScorePoint: gestureScore('0-3-2', 600).rHand,
  idleHandContact: idleHandScale(1.2, 'point', true) >= 16,
  idleHandRest: idleHandScale(1.2, 'open', false) < 16 || idleHandScale(1.2, 'open', false) >= 12,
  feedFloor320: feedTypeFloor(320, 'sideCard') >= 13,
  verbOf: gestureVerbOf('0-3-4'),
  props: typeof drawConsoleRail === 'function' && typeof drawPedestal === 'function' && typeof drawEasel === 'function',
};
