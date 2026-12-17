/**
 * Light premium effects: bokeh particle field, floating motes, light rays,
 * film grain tile, soft vignette (bright edges), sparkle bursts, K motif glow.
 */

import { clamp01, drift, easeOutCubic, hash01, hashRange, springTo } from './easing';
import { PALETTE, rgba, glowBlob, hexLerp } from './theme';
import { AMP } from './perception';

// ── v3 (panel P1-2): parallax camera state ─────────────────────────────────────
// cameraV2 scaled the whole frame uniformly — bokeh, cards and host all
// moved at the same rate, so a push-in read as the picture "breathing". The
// background planes now counter-drift so they move at ~BG_PARALLAX of the
// camera — instant depth, deterministically. Written by director.cameraV2
// once per frame BEFORE the scene drawer runs; a pure function of (gt,
// groupDur) so scrub-determinism is preserved exactly.
export const camState = {
  dx: 0, dy: 0, scale: 1,
  /** PHASE 3 (audit §8 — THE CHARACTER EXIT): the fourth exit grammar.
   *  director.cameraV2 publishes the exit progress (0..1) when the group's
   *  rotation lands on exitStyle 3; scenes-host walks the host OFF the
   *  stage on it (the host walks the scene, taking the last word with
   *  him) while the camera HOLDS — camera-only exits are why scene changes
   *  felt like slide transitions. 0 = no character exit this frame. */
  exitCharP: 0,
};
// BLUEPRINT Phase 5: the GUARD camera — the steady-state transform the
// collision guard asserts against (pre-reaction: the 1.2s emotional beats
// are punch-class transients, exempt exactly like scalePunch). Published
// by director.cameraV2 alongside camState.
export const guardCamState = { dx: 0, dy: 0, scale: 1 };

/** Background planes move at this fraction of camera motion (0 = frozen bg). */
export const BG_PARALLAX = 0.45;

/**
 * 100-JUDGE PANEL / Phase 3 item 5 — PLANE SEPARATION BEYOND HOSTS (report
 * §6 Phase 3, p.17: "Extend the parallax differential to the K, hero racks,
 * and chart columns (they already ride camState; add per-object depth
 * factors in the scene drawers). Most frames gain a second depth cue.").
 *
 * depthShift(): the per-object parallax offset for a given depth factor —
 * camera motion COMPLEMENT (an object at depth d travels at d× the camera;
 * the background counter-drifts at BG_PARALLAX, mid objects sit between).
 * Pure function of camState; call sites translate by the returned delta
 * BEFORE drawing, and the guard registers the shifted rect (the guard
 * camera publish happens after the drawers — depth factors ride inside
 * the frame's own guard pass).
 */
export function depthShift(depth: number): { dx: number; dy: number; scale: number } {
  // PLAYBOOK T3 (report §8.5 — PARALLAX ON THE DATA PLANES): the
  // differential was invisible whenever the camera move itself was small,
  // because both terms scaled with the same quiet motion. The depth factor
  // now AMPLIFIES with the camera's own gesture: when camState reports a
  // big move (hero beats, reaction windows — |scale-1| large or |dx| big),
  // planes separate exactly then (0.4 × the hero amplitude, the report's
  // number); when the camera is quiet, planes hold (no idle shimmer).
  // Pure function of camState — scrub-determinism preserved exactly.
  const heroAmt = Math.min(1, Math.abs(camState.scale - 1) / 0.12 + Math.abs(camState.dx) / 90);
  const boost = 1 + 0.4 * heroAmt;
  const f = (depth - BG_PARALLAX) * boost; // motion RELATIVE to the background plane
  return {
    dx: camState.dx * f,
    dy: camState.dy * f,
    scale: 1 + (camState.scale - 1) * depth,
  };
}

// ── Grain (pre-rendered tiles, drawn once per frame at low alpha) ─────────────
// AUDIT-2 / 0.5 (report §10.1, M7): THREE-TILE FLICKER. One static tile
// stamped every frame read (the panel's word) as a paper texture overlay —
// "double-treating" the already-light composite. Real film grain is a
// different random field every frame: three pre-generated tiles cycled on
// a quantized clock restore the flicker for zero marginal render cost.
// Determinism survives because the tile choice is a pure function of t.
const GRAIN_TILES: Array<HTMLCanvasElement | OffscreenCanvas> = [];
const GRAIN_TILE_N = 3;

function getGrainTiles(size = 192): Array<HTMLCanvasElement | OffscreenCanvas> {
  if (GRAIN_TILES.length) return GRAIN_TILES;
  for (let k = 0; k < GRAIN_TILE_N; k++) {
    const c =
      typeof document !== 'undefined'
        ? document.createElement('canvas')
        : new OffscreenCanvas(size, size);
    c.width = size;
    c.height = size;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    const img = g.createImageData(size, size);
    // BLUEPRINT Phase 4 (report §11): the grain's register rises to
    // GENUINELY VISIBLE on ivory plates — the tiles widen ±64 -> ±80 so
    // the three-tile flicker survives the platform transcode on a phone
    // (the audit measured the old stack at ~1-3 luminance levels:
    // "texture tax, no flicker seen"). The mechanism stays: three tiles,
    // overlay composite, quantized flicker clock.
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (hash01(i / 4 + k * 9241) - 0.5) * 160;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 96;
    }
    g.putImageData(img, 0, 0);
    GRAIN_TILES.push(c);
  }
  return GRAIN_TILES;
}

export function drawGrain(ctx: CanvasRenderingContext2D, W: number, H: number, alpha = 0.5, t = 0): void {
  const tiles = getGrainTiles();
  // tile cycles on a ~16.7ms quantized clock — a NEW random field every
  // frame at both 30 and 60 fps (frameIndex modulo three, by time): the
  // flicker the film needed.
  const tile = tiles[Math.floor(t / 16.67) % GRAIN_TILE_N] ?? tiles[0];
  ctx.save();
  ctx.globalAlpha = alpha;
  // AUDIT-2 / 0.5: composite switches soft-light → OVERLAY. Soft-light on
  // the film's near-white plates is arithmetically a no-op (sub-1/255 —
  // the same trap the report flagged in lightRays); overlay of a
  // 128±64-centred tile at these alphas lands the grain at
  // perceptible-but-barely AND makes the three-tile flicker measurable.
  ctx.globalCompositeOperation = 'overlay';
  const pat = ctx.createPattern(tile as CanvasImageSource, 'repeat');
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

// ── Bokeh / mote particle field (parallax layers, deterministic) ─────────────
// AUDIT-2 / §10.4 (report Phase 3): the field is re-engineered, not
// supplemented — HALF the count (34 → 17), every disc CAMERA-SCALED
// (radius × camState.scale: the world zooms and the lens artifacts zoom
// with it — the flat-read fix), depth coupling kept. Fewer, larger, moving
// WITH the camera reads as a lens; many static rings read as a stencil.
export function bokehField(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  opts: { intensity?: number; seed?: number; gold?: number } = {}
): void {
  const { intensity = 1, seed = 3 } = opts;
  // PHASE 3 (Fix 3): the `gold` param is accepted for call-site
  // compatibility but RETIRED — the gold bokeh lived in the sub-gate far
  // band (deleted below) and the frame's bright mass is its ONE gold hero
  // accent (the value-structure rule), never bokeh confetti.
  // BLUEPRINT Phase 4 (report §11): HALVE the count again (17 -> 9) and
  // DOUBLE the speed — few, confident, MOVING discs read as a lens;
  // many slow rings read as stamped confetti. The ring alpha floor
  // rises 0.26 -> 0.40 so the survivors register after the transcode.
  // 100-JUDGE AUDIT (Part 12.2): count lifted 9 → 14 — premium 2D
  // PREMIUM UPGRADE FIX 6 (100-judge critique §5.2): 14 → 36 — at 14 discs the
  // visible count at the 320px feed was ~5; at 36 it is ~12, the minimum at
  // which a lens-artifact field reads as a lens rather than confetti. Each disc
  // still gets a depth band, still camera-scaled, still varies by hash; only
  // the count rises.
  // PHASE 3 (Fix 3 — THE FURNITURE WHITELIST): 36 → 24 — the far-band third
  // (12 sub-gate fragments) is deleted; the two surviving bands still read
  // as a lens (≈8 visible at the 320px feed) without the noise tier.
  // P2 U11 (HALVE THE ATMOSPHERE — ONE BOKEH BAND): the two-band field
  // with chart-fragment interiors is deleted wholesale — the audit's
  // verdict ("soap bubbles over data") covers BOTH the fragment grammar
  // and the two-band stack. What survives: ONE band of large, very-low
  // alpha defocused discs (the classic lens read, no hard edges, no
  // fragment interiors), half the count. Vignette + grain continue on
  // figure frames — the atmosphere system is halved.
  const N = 10;
  // v3 (panel P1-2): motes counter-shift by the camera motion the background
  // did NOT follow, so the bokeh slides against the scene plane at ~0.45×.
  const camX2 = camState.dx * (1 - BG_PARALLAX);
  const camY2 = camState.dy * (1 - BG_PARALLAX);
  // AUDIT-ROUND-2 (fix 23 — BOKEH DEPTH BANDS): the ring alpha band was
  // 0.55-0.62 across ALL discs — a 7-percent spread the eye flattens; the
  // panel read the field as "the same stock circles pasted on every frame:
  // one size, one opacity, zero depth layering" / "UI watermarks, not
  // motion". THREE explicit depth bands now — NEAR (r≈60, alpha 0.75,
  // slight blur fill), MID (r≈40, alpha 0.50), FAR (r≈22, alpha 0.25, gold
  // rare) — one texture becomes a legible depth stack.
  // PHASE 3 VISUAL AUDIT (Fix 3 — THE FURNITURE WHITELIST): "any background
  // element that cannot survive the 320px gate is deleted." The FAR band
  // measures r 19-25px at 1080p → 3-4px at the 320px feed at 0.07 alpha —
  // sub-gate by every measure (size AND value): after the transcode it is
  // codec noise shaped like circles. DELETED, not faded — the field keeps
  // its two legible depth bands (near/mid) and drops 36 → 24 fragments.
  // The gold bokeh dies with the far band it lived in; the frame's bright
  // mass is the ONE gold hero accent (Fix 2's value structure — bokeh
  // never competes for brightness).
  for (let i = 0; i < N; i++) {
    const band = 0;                        // the ONE band (U11)
    const depth = 0.95;
    const speed = 16;
    const bx = (hash01(i * 3.7 + seed) * W + drift(t / 9000 + i * 3, i) * 40 * depth - camX2 * depth + W) % W;
    const by =
      (hash01(i * 7.1 + seed * 5) * H - (t / 1000) * speed - camY2 * depth + Math.sin(t / 5000 + i) * 20 + H * 4) % H;
    // v8: on a white canvas only the GOLD motes are visible — at 0.45
    // ratio they read as 'aged paper stains' (panel verdict). v8.1 recheck:
    // even capped at 0.28 the large gold motes still read as smudges — the
    // cap drops to 0.18 AND gold motes render at 0.72× radius with a
    // dimmer alpha ceiling: gold is a rare sparkle, never a stain. The
    // field itself is carried by teal-white.
    // PHASE 3 (Fix 3): gold bokeh RETIRED with the far band — the `gold`
    // param stays accepted for call-site compatibility but no longer draws
    // (the one-bright-mass rule: gold belongs to the frame's hero accent).
    const isGold = false;
    // AUDIT-2: every radius multiplies by camState.scale — the field now
    // participates in the camera (the "world zooms and the effects do
    // not" flat-read, fixed at every call site from one factor).
    const r = Math.min(
      (band === 0 ? 54 + hash01(i * 2.3) * 14 : 36 + hash01(i * 2.3) * 10)
        * (isGold ? 0.72 : 1),
      isGold ? 14 : 1e9
    ) * camState.scale;
    // the soft defocused disc — radial gradient, no hard edges, no
    // fragment interiors (U11: the fragments are deleted; the disc is
    // atmosphere at <=0.09 alpha, present at the feed, never a bubble
    // over the data — it sits in the frame's far air, camera-coupled)
    // THE SUITE LENS — defocused moonlight-platinum discs drifting through
    // the dark rooms, one in six catching the champagne key light. The
    // old teal-on-ivory lens died with the light theme.
    const isGoldMote = hash01(i * 9.7 + seed) > 0.84;
    const moteCol = isGoldMote ? PALETTE.goldDisplay : '#B9CFE4';
    const discA = (isGoldMote ? 0.13 : 0.105) * intensity;
    const g2 = ctx.createRadialGradient(bx, by, r * 0.15, bx, by, r);
    g2.addColorStop(0, rgba(moteCol, discA));
    g2.addColorStop(0.75, rgba(moteCol, discA * 0.6));
    g2.addColorStop(1, rgba(moteCol, 0));
    ctx.save();
    ctx.translate(bx, by);
    ctx.globalAlpha = 1;
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ── AUDIT-3 / §3.5 (report Phase 3.5 — DEPTH PAYOFF): FOREGROUND BOKEH ───────
/**
 * Two or three LARGE defocused discs drifting IN FRONT of the scene — the
 * Kurzgesagt depth-stack move the report describes: "a foreground leaf
 * passes over the subject". The background bokehField is a ring field
 * behind the content; this is its foreground partner — filled (defocused
 * = no hard edges), very low alpha (0.05–0.09 — atmosphere, never a
 * screen), large (60–110px), riding 1.35× the camera motion so the
 * foreground plane separates on every push and truck. Called by the
 * director AFTER the scene drawer and BEFORE the captions, so it passes
 * over the world but never over the reading surfaces. Pure function of
 * (t, camState) — scrub-determinism preserved.
 */
export function fgBokeh(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  opts: { seed?: number; count?: number } = {}
): void {
  // 100-JUDGE AUDIT (Part 11.2 + 12.2 — MULTI-LAYER DEPTH-OF-FIELD).
  // Three foreground discs over a 20-minute video is too few. Premium
  // composition uses 8-12 foreground elements at varied depths, speeds
  // and sizes. PREMIUM UPGRADE FIX 6 (100-judge critique §5.2): 10 → 18
  // foreground discs so the lens-artifact field reads as a foreground plane.
  // Each disc gets a varied depth (0.75-1.25), varied speed coupling, and a
  // soft radial gradient fill (defocus, not hard stencil). The blur filter
  // is applied via offscreen canvas in the director's depth stack (see
  // drawFrame); here we just draw more varied discs.
  const { seed = 5, count = 18 } = opts;
  // 1.35× camera: foreground objects move MORE than the midground stage —
  // the differential the parallax planes were missing on the near side.
  const camX = camState.dx * 1.35;
  const camY = camState.dy * 1.35;
  for (let i = 0; i < count; i++) {
    const depth = 0.75 + hash01(i * 3.1 + seed) * 0.5;
    const r = (62 + hash01(i * 7.7 + seed * 3) * 48) * depth * camState.scale;
    // slow diagonal drift + camera coupling; wraps at the frame edge
    const bx = (hash01(i * 5.9 + seed) * (W + 240) + Math.sin(t / 6400 + i * 2.1) * 34 - camX * depth + W + 240) % (W + 240) - 120;
    const by = (hash01(i * 11.3 + seed * 2) * (H + 240) + Math.cos(t / 7100 + i * 1.7) * 26 - camY * depth + H + 240) % (H + 240) - 120;
    // BLUEPRINT Phase 4 (report Table 5 — "foreground bokeh: invisible
  // after transcode, no foreground plane felt"): the register rises
  // 0.05-0.09 -> 0.075-0.13 — the near lens plane finally READS on the
  // sparse host/walk frames (the feed panel's two weakest cells), while
  // staying under the captions and off the reading surfaces.
  const a = 0.075 + hash01(i * 13.7 + seed) * 0.055;
    const isGold = hash01(i * 4.3 + seed * 5) < 0.3;
    const g = ctx.createRadialGradient(bx, by, r * 0.25, bx, by, r);
    if (isGold) {
      g.addColorStop(0, rgba(PALETTE.gold, a * 0.9));
      g.addColorStop(1, rgba(PALETTE.gold, 0));
    } else {
      g.addColorStop(0, rgba('#7FB8AC', a));
      g.addColorStop(1, rgba('#7FB8AC', 0));
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    // the defocused edge — one soft ring, no hard stroke (defocus has no
    // hard edges; that is what makes it read as LENS, not drawing)
    ctx.strokeStyle = isGold ? rgba(PALETTE.gold, a * 0.55) : rgba('#7FB8AC', a * 0.55);
    ctx.lineWidth = Math.max(2, r * 0.10);
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.92, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ── Soft light rays from top corner ─────────────────────────────────────────
export function lightRays(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  opts: { alpha?: number; x?: number; hostX?: number; hostR?: number } = {}
): void {
  const { alpha = 0.5, x = W * 0.86, hostX = -1, hostR = 160 } = opts;
  // 100-JUDGE PANEL / Phase 3 item 4 — LIGHT SHAFTS THAT SUBJECTS CROSS
  // (report §6 Phase 3, p.17: "Move lightRays to scene-relative geometry
  // and darken the plate on one side when the host passes the shaft; one
  // gradient mask, no blur needed. Light becomes an event, not
  // wallpaper.").
  // SCENE-RELATIVE: the beam's anchor x is an argument (call sites pass
  // the ROOM's fixed light position in scene coords, e.g. the host
  // stage's window), and the beam now rides the camera's counter-drift —
  // lightRays paints INSIDE the scene transform in the drawers, so the
  // shaft moves with the room instead of being stamped on the screen.
  // THE CROSS EVENT: when the host's body (hostX ± hostR) overlaps the
  // shaft's ground band, the plate DARKENS on the far side of the
  // shaft — one linear gradient mask across the beam's land, deepest
  // at the beam foot, fading to clear at the frame edge. The host
  // visibly walks through light, and the room answers.
  const crossing = hostX >= 0 && Math.abs(hostX - x) < hostR + W * 0.09;
  if (crossing) {
    // the shadow plate on the far side of the shaft (the side the host
    // moves toward): a gradient from the beam line outward, cool slate
    // at 0.14 alpha at the beam fading to 0 by the edge — one mask, no
    // blur. The side is whichever the host has MORE of behind him.
    const shadowSide = hostX < x ? x : x; // plate starts at the beam either way
    const dir = hostX < x ? -1 : 1; // extend toward the far edge
    const edge = dir < 0 ? 0 : W;
    const plate = ctx.createLinearGradient(x, 0, edge, 0);
    plate.addColorStop(0, rgba(PALETTE.shadow, 0.14 * (alpha / 0.5)));
    plate.addColorStop(1, rgba(PALETTE.shadow, 0));
    ctx.save();
    ctx.fillStyle = plate;
    ctx.beginPath();
    ctx.rect(Math.min(shadowSide, edge), 0, Math.abs(edge - shadowSide), H);
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  const rot = -0.5 + Math.sin(t / 8000) * 0.04;
  ctx.translate(x, -80);
  ctx.rotate(rot);
  for (let i = 0; i < 5; i++) {
    const wRay = 90 + i * 70;
    // BLUEPRINT Phase 4 (report §11): 0.07-0.10 -> 0.14-0.18 — "no light
    // in the room" becomes a room with light. Still inside the light
    // register (overlay composite, warm ivory, no blown highlights).
    // AUDIT-PHASE-1: light rays alpha 0.14–0.18 -> 0.22–0.30 — the room
    // gains visible light; no longer a lightbox.
    const a = (0.22 + hash01(i) * 0.08) * alpha;
    const g = ctx.createLinearGradient(0, 0, 0, H * 1.3);
    g.addColorStop(0, rgba('#FFF9E8', a));
    g.addColorStop(1, rgba('#FFF9E8', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-wRay / 2, 0);
    ctx.lineTo(wRay / 2, 0);
    ctx.lineTo(wRay * 1.6 + 200, H * 1.3);
    ctx.lineTo(-wRay * 1.6 + 60, H * 1.3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// ── 100-JUDGE PANEL / Phase 3 item 3 — DEPTH OF FIELD ON REACTION WINDOWS ────
// Report §6 Phase 3, p.17: "Render the background layer to a 960x540
// offscreen buffer, blur (stackblur-style, ~10px), composite under the
// sharp host during the three reaction windows." Implementation: the
// frame is DOWN-SAMPLED to 960x540 and blurred by the canvas pipeline's
// own smoothing (the stackblur-style approximation — a 3-tap pyramid:
// 1/2 → 1/4 → 1/8, each draw smoothing further, ~10px equivalent at
// full size), then composited back through a RADIAL MASK that leaves a
// clear disc over the host's head zone (the subject stays sharp; the
// world behind him collapses). One cached offscreen (960x540, exactly
// the report's buffer size); strength rides the reaction envelope's
// own clock, so the DOF breathes in with the push and out with it.
// Deterministic: a pure function of the pixels + (t, rP).
let DOF_BUF: HTMLCanvasElement | OffscreenCanvas | null = null;
function getDofBuf(): HTMLCanvasElement | OffscreenCanvas {
  if (DOF_BUF) return DOF_BUF;
  DOF_BUF =
    typeof document !== 'undefined'
      ? document.createElement('canvas')
      : new OffscreenCanvas(960, 540);
  DOF_BUF.width = 960;
  DOF_BUF.height = 540;
  return DOF_BUF;
}

export function dofPass(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  strength: number,
  subject: { x: number; y: number; r: number }
): void {
  const k = clamp01(strength);
  if (k < 0.02) return;
  const buf = getDofBuf();
  const g = buf.getContext('2d') as CanvasRenderingContext2D;
  // downsample (tap 1), then a smoothing re-draw pass (tap 2): the
  // pyramid blur — ~10px equivalent at full size, stackblur-style
  g.clearRect(0, 0, 960, 540);
  g.imageSmoothingQuality = 'high';
  g.drawImage(ctx.canvas, 0, 0, W, H, 0, 0, 960, 540);
  g.drawImage(buf, 0, 0, 960, 540, 0, 0, 480, 270);
  g.drawImage(buf, 0, 0, 480, 270, 0, 0, 960, 540);
  // composite the blurred world back, EXCLUDING the subject's disc
  // (the radial mask's clear core is the sharp host)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.arc(subject.x, subject.y, subject.r, 0, Math.PI * 2, true);
  ctx.clip('evenodd');
  ctx.globalAlpha = 0.85 * k;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(buf, 0, 0, 960, 540, 0, 0, W, H);
  // the soft edge: the same blurred field once more through the
  // transition annulus at a graded alpha ramp — inside the annulus the
  // blur fades from strong to none approaching the subject's disc, so
  // the transition reads as a lens, not a cutout. The ramp is drawn as
  // successive annulus bands (5 steps), each at descending alpha —
  // cheap, deterministic, no composite tricks that darken the plate.
  const STEPS = 5;
  for (let i = 0; i < STEPS; i++) {
    const rInner = subject.r + (subject.r * 1.2) * (i / STEPS);
    const rOuter = subject.r + (subject.r * 1.2) * ((i + 1) / STEPS);
    ctx.globalAlpha = 0.85 * k * (1 - i / STEPS);
    ctx.save();
    ctx.beginPath();
    ctx.arc(subject.x, subject.y, rOuter, 0, Math.PI * 2);
    ctx.arc(subject.x, subject.y, rInner, 0, Math.PI * 2, true);
    ctx.clip();
    ctx.drawImage(buf, 0, 0, 960, 540, 0, 0, W, H);
    ctx.restore();
  }
  ctx.restore();
}

// The bright-edge vignette (white at edges) is replaced with a standard
// dark-edge vignette (shadow at edges). The eye is drawn to the brightest
// part of the frame; darkening the edges pushes attention inward, toward
// the subject. The bright-edge read as "flash photography"; the dark-edge
// reads as cinematic focus. Uses PALETTE.shadow (cool slate-teal) at 0.25
// alpha — felt, not heavy.
export function lightVignette(ctx: CanvasRenderingContext2D, W: number, H: number, strength = 1): void {
  // PREMIUM UPGRADE FIX 4 (100-judge critique §5.1): vignette tightened.
  // Inner stop 0.6 → 0.45 of half-diagonal (starts earlier), corner alpha
  // 0.28 → 0.55 (visible cinematic focus on a phone screen in daylight,
  // where ambient wash reduces contrast another 30-40%). Restores the
  // attention-pushing dark-edge read.
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.28, W / 2, H / 2, Math.max(W, H) * 0.72);
  g.addColorStop(0, rgba(PALETTE.shadow, 0));
  g.addColorStop(0.45, rgba(PALETTE.shadow, 0));
  // 100-JUDGE REPORT fix C2: corner alpha 0.55 → 0.62 — the edges carry
  // more of the frame's value structure (the film used 40 of its 255
  // luminance levels; the range is the point, not darkness).
  // PHASE-2 (report §11 Phase 2): corner alpha CUT 0.62 → 0.42 — the
  // report's prescribed 0.40-0.45 band. The corners stop drying the frame
  // into the grey-sage fog; the drawn alpha is this constant × the
  // call-site strength (the director's post-pass).
  // B6 (market review — TRANSCODE-SAFE VIGNETTE): 0.42 → 0.30 — on the
  // light ivory palette the 0.42 ring reads as dirt after the platform
  // re-encode; 0.30 keeps the pushed-in focus without the fog.
  g.addColorStop(1, rgba(PALETTE.shadow, 0.30 * strength));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

// ── Sparkle burst (count-up completions, record moments) ────────────────────
// PANEL-12 / P2-4 (report §14.4) — THE BRAND PARTICLE. The burst used to
// be a generic 4-point star polygon — "a PowerPoint star", the panel said.
// It is now the channel's OWN mark: a ~12px mini-K glyph (drawK at
// lineWidth 2.2), rotating via the existing hash01 rotation and easing out
// along the same radius curve. Same cost, same determinism — and every
// celebration moment in the film becomes brand-reinforcing. Count is
// capped at 10 per burst (10+ reads as confetti noise at phone scale).
// AUDIT-2 / §10.4: radius AND glyph size multiply by camState.scale — the
// particles ride the camera like everything else in the world.
export function sparkles(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  t: number,
  t0: number,
  opts: { count?: number; radius?: number; gold?: boolean } = {}
): void {
  const { count = 14, radius = 120, gold = true } = opts;
  const n = Math.min(count, 10); // ≤10 per burst
  const age = t - t0;
  if (age < 0 || age > 900) return;
  const p = age / 900;
  const cam = camState.scale;
  for (let i = 0; i < n; i++) {
    const ang = hash01(i * 12.9) * Math.PI * 2;
    const dist = radius * cam * (0.3 + hash01(i * 4.4) * 0.7) * easeOutCubic(p);
    const x = cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist - p * 30 * cam;
    const a = (1 - p) * 0.8;
    const s = (5 + hash01(i * 7.7) * 6) * (1 - p * 0.6) * cam; // 10–22px mini seals
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.rotate(hash01(i * 3.1) * Math.PI);
    drawK(ctx, 0, 0, s, 2.4, gold ? PALETTE.goldDisplay : PALETTE.upVivid, 1);
    ctx.restore();
  }
}

// ── The watermark K (brand mark, background layer) ──────────────────────────
/**
 * AUDIT-ROUND-2 (fix 24 — THE WATERMARK DECISION): the four ghost motifs
 * at whisper alpha were judged "a placeholder logo stamp, not designed
 * light-play", and at 320px they were invisible dead weight — the audit's
 * rule: "a brand watermark either declares or disappears; the middle is
 * noise". The four ghosts are gone. ONE crisp K outline, top-right, at
 * 0.18 alpha with a one-light offset shadow (the same lower-left vector
 * every shadow in the film obeys) — a designed mark at a fraction of the
 * old render cost. Scenes that already carry their own brand object pass
 * alpha = 0 (the "or nothing" branch) — the end screen keeps its big K3D
 * and draws no second mark.
 */
export function kMotifs(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  alpha = 0.18
): void {
  if (alpha <= 0.01) return; // "or nothing" — the frame already carries the brand
  ctx.save();
  // fixed top-right (inside the 140px safe margin), gently camera-coupled
  // so the mark rides the background plane
  const x = Math.min(W - 300, W * 0.84 + Math.sin(t / 7000) * 8
    - camState.dx * (1 - BG_PARALLAX) * 0.6);
  const y = H * 0.17 + Math.cos(t / 6000) * 6;
  const s = 118 * camState.scale;
  // C2 (market review — ONE K CONSTRUCTION): the room mark was the THIN
  // outline K (drawK) while the film's brand letter is the extruded gold
  // drawK3D — two constructions for one mark diluted the recall the letter
  // exists to build. The room now wears the SAME construction at whisper
  // alpha, face off (background furniture — the one-mascot rule).
  ctx.globalAlpha = alpha;
  drawK3D(ctx, x, y, s * 0.92, 1, t, false);
  ctx.restore();
}

/**
 * 100-JUDGE PANEL / Phase 4 item 3 — THE COMPLEMENTARY CHAPTER ACCENT
 * (report §6 Phase 4, p.18: "Raise the chapter washes ... with a
 * complementary accent object per chapter (gold K, coral gauge, teal
 * racks). Room changes become narrative events."). chapterAccent draws
 * the chapter's OWN complement object at low alpha in the room's corner:
 * the gold chapters get a GOLD K (the brand object, far corner), the
 * coral (down) chapters get a tiny CORAL GAUGE dial, the teal (up)
 * chapters get a TEAL BARS motif, neutral chapters get a soft GREY K.
 * It rides the background plane (camera counter-drift), registers as
 * background with the guard, and its alpha (0.16) keeps every reading
 * surface clean. A pure function of (t, camState, tone).
 */
export function chapterAccent(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  tone: 'up' | 'down' | 'gold' | 'neutral' | 'steel'
): void {
  ctx.save();
  const x = Math.min(W - 300, W * 0.84 + Math.sin(t / 7000) * 8
    - camState.dx * (1 - BG_PARALLAX) * 0.6);
  const y = H * 0.72 + Math.cos(t / 6000) * 6;
  if (tone === 'down') {
    // the coral GAUGE — a small dial with a needle at the chapter's mood
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = PALETTE.down;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 46, 0, Math.PI * 2);
    ctx.stroke();
    // the needle, sweeping low (the recession mood reads in the dial)
    const ang = Math.PI * 0.62 + Math.sin(t / 5000) * 0.06;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * 38, y + Math.sin(ang) * 38);
    ctx.stroke();
  } else if (tone === 'up') {
    // the teal RACKS/BARS — three rising bars (the market chapters)
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = PALETTE.up;
    for (let i = 0; i < 3; i++) {
      const bw = 22;
      const bh = 34 + i * 22;
      ctx.fillRect(x - 40 + i * (bw + 12), y + 44 - bh, bw, bh);
    }
  } else {
    // the gold K (gold chapters) / soft grey K (neutral) — the brand
    // object as the room's own furniture, far corner, background plane
    // C2 (market review — ONE K CONSTRUCTION): the 3D construction here
    // too — the thin outline variant is retired everywhere.
    ctx.globalAlpha = 0.16;
    drawK3D(ctx, x, y - 40, 56, 1, t, false);
  }
  ctx.restore();
}

/** P1-6 (report) — the soft radial SUBJECT HALO: a wide, barely-there white
 *  radial gradient placed behind a scene's subject (the host, the K
 *  formation) that lifts it off the flat white background. The v8 frames
 *  read as "subject drawn on paper"; a halo reads as "subject lit in a
 *  room". Pure add, drawn BEFORE the subject, zero cost.
 *
 *  S9 (Market-Standard Visual Audit — THE SPOTLIGHT IS NOT A DECAL): the
 *  fixed 430-500px pool at a fixed offset "never connects the presenter to
 *  what he presents — atmosphere as wallpaper". With a `dataRect` the halo
 *  becomes the scene's KEY LIGHT: the presenter keeps his warm core, and a
 *  second pool falls ON the presented object's face (its near edge), plus a
 *  low floor wash bridging figure and object along the ground line — the
 *  light now stages the relationship (presenter → data), not the presenter
 *  alone. Same warm register, same alpha discipline, scrub-safe. */
export interface HaloTarget {
  /** the presented object's rect, design space */
  x: number; y: number; w: number; h: number;
  /** the room's ground line (the floor wash rides it) */
  groundY?: number;
}
export function subjectHalo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  strength = 0.5,
  target?: HaloTarget
): void {
  // THE SPOTLIGHT — on the dark rooms the subject-halo becomes the key
  // light's pool: warm champagne light falling on the presenter, the
  // boardroom's own answer to the old white lift.
  const g = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
  g.addColorStop(0, rgba('#E9D9B4', 0.34 * strength));
  g.addColorStop(0.55, rgba('#D8C79E', 0.18 * strength));
  g.addColorStop(1, rgba('#D8C79E', 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  if (!target) return;
  // the light falls ON the presented object — one soft pool anchored on the
  // object's near edge (the side facing the presenter), so the panel's face
  // reads as lit, not adjacent to a lit figure
  const objCx = target.x + target.w / 2;
  const nearX = cx <= objCx ? target.x + Math.min(target.w * 0.34, 260) : target.x + target.w - Math.min(target.w * 0.34, 260);
  const objCy = target.y + target.h * 0.42;
  const objR = Math.max(180, Math.min(target.w, target.h) * 0.62);
  const og = ctx.createRadialGradient(nearX, objCy, objR * 0.15, nearX, objCy, objR);
  og.addColorStop(0, rgba('#E9D9B4', 0.20 * strength));
  og.addColorStop(0.55, rgba('#D8C79E', 0.10 * strength));
  og.addColorStop(1, rgba('#D8C79E', 0));
  ctx.fillStyle = og;
  ctx.beginPath();
  ctx.ellipse(nearX, objCy, objR, objR * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  // the floor wash bridging figure and object — the pool's pool of light on
  // the ground between them (the presenter stands IN his light's path)
  if (target.groundY !== undefined) {
    const fy = target.groundY - 26;
    const spanL = Math.min(cx, nearX) - 130;
    const spanR = Math.max(cx, nearX) + 130;
    const fg = ctx.createLinearGradient(spanL, 0, spanR, 0);
    const a = 0.14 * strength;
    fg.addColorStop(0, rgba('#D8C79E', 0));
    fg.addColorStop(0.5, rgba('#E9D9B4', a));
    fg.addColorStop(1, rgba('#D8C79E', 0));
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.ellipse((spanL + spanR) / 2, fy, (spanR - spanL) / 2, 92, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * THE MERIDIAN MARK — the Suite's small glyph: a globe set with one
 * meridian ellipse and an equator. `grow` animates the construction
 * (ring → meridian → equator). Everywhere the previous film drew its
 * letterform, this mark draws instead.
 */
export function drawK(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  lineWidth: number,
  color = PALETTE.ink,
  grow = 1
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  const ring = Math.min(1, grow * 1.8);
  const meridian = clamp01(grow * 1.8 - 0.5);
  const equator = clamp01(grow * 1.8 - 1.0);
  // the outer ring — sweep grows clockwise from the top
  ctx.beginPath();
  ctx.arc(x, y, s * 0.92, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ring);
  ctx.stroke();
  // the meridian — a vertical ellipse, rx grows with the draw
  if (meridian > 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.42 * meridian, s * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // the equator — a horizontal line wiping outward
  if (equator > 0) {
    ctx.beginPath();
    ctx.moveTo(x - s * 0.9 * equator, y);
    ctx.lineTo(x + s * 0.9 * equator, y);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * THE MERIDIAN SEAL — the Suite's brand object: a champagne globe seal
 * (outer ring, inner ring, meridians, equator, pole dots, an optional
 * serif monogram at large sizes) with a real 3D read — `turn` SPINS the
 * globe on its axis (each meridian ellipse's rx follows cos of its
 * longitude, so the meridians genuinely rotate through 90°), and the
 * depth ring behind the face answers the room's one-light offset.
 *
 * `grow` builds the seal (ring sweep → meridians → equator → monogram);
 * `face` stages it as the frame's subject (full champagne body) or as
 * background furniture (outline ghost); `turn` is the 0..1 spin event.
 * Pure function of (t, camState) — scrub-deterministic.
 */
export function drawK3D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  grow: number,
  t: number,
  face = true,
  turn = 0
): void {
  ctx.save();
  // the floor shadow — the seal rests on the room (one-light offset,
  // the same vector every shadow in the Suite obeys)
  const wPh = Math.sin(t / AMP.kWobblePeriodMs);
  if (grow > 0.15 && face) {
    const shX = x - 4 + wPh * s * 0.04 - s * 0.10;
    const shY = y + 8 + s * 1.12;
    const a = 0.5 * clamp01(grow * 1.35);
    const g = ctx.createRadialGradient(shX, shY, 2, shX, shY, s * 0.9);
    g.addColorStop(0, rgba(PALETTE.shadow, a));
    g.addColorStop(0.45, rgba(PALETTE.shadow, a * 0.55));
    g.addColorStop(1, rgba(PALETTE.shadow, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(shX, shY, s * 1.02 * (0.88 + 0.12 * grow), s * 0.18 * (0.88 + 0.12 * grow), 0, 0, Math.PI * 2);
    ctx.fill();
    // the crisp contact line
    ctx.strokeStyle = rgba(PALETTE.shadow, 0.42);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shX - s * 0.5, shY);
    ctx.lineTo(shX + s * 0.5, shY);
    ctx.stroke();
  }
  // the slow stately wobble — the seal breathes on its pivot
  const pivY = y;
  ctx.translate(x, pivY);
  ctx.rotate(wPh * AMP.kWobbleDeg * Math.PI / 180);
  ctx.translate(-x, -pivY);

  const spin = easeOutCubic(clamp01(turn)) * Math.PI / 2;
  const R = s * 0.92;
  const ring = Math.min(1, grow * 1.8);
  const meridian = clamp01(grow * 1.8 - 0.4);
  const equator = clamp01(grow * 1.8 - 0.9);
  const monoA = clamp01(grow * 2.2 - 1.2);

  // THE DEPTH WALL — a deep-tone seal offset along the one-light diagonal,
  // behind the face: the printed-plate read that grounds the gold face
  if (face && grow > 0.1) {
    ctx.save();
    ctx.globalAlpha *= 0.9;
    const d = s * 0.075;
    ctx.strokeStyle = PALETTE.goldDeep;
    ctx.lineWidth = Math.max(3, s * 0.075);
    ctx.beginPath();
    ctx.arc(x - d, y + d * 1.2, R * (0.9 + 0.1 * ring), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ring);
    ctx.stroke();
    ctx.restore();
  }

  // THE FACE RING — a champagne stroke with a lit top arc (the key light
  // catches the upper right of the ring)
  const ringGrad = ctx.createLinearGradient(x + R * 0.5, y - R, x - R * 0.5, y + R);
  ringGrad.addColorStop(0, '#F2DFB2');
  ringGrad.addColorStop(0.45, PALETTE.goldDisplay);
  ringGrad.addColorStop(1, PALETTE.goldDeep);
  ctx.strokeStyle = face ? ringGrad : rgba(PALETTE.gold, 0.5);
  ctx.lineWidth = Math.max(3.5, s * 0.105);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ring);
  ctx.stroke();

  // the inner ring — a hairline inside the face ring
  if (ring > 0.55) {
    ctx.strokeStyle = face ? rgba(PALETTE.gold, 0.5) : rgba(PALETTE.gold, 0.3);
    ctx.lineWidth = Math.max(1.5, s * 0.022);
    ctx.beginPath();
    ctx.arc(x, y, R * 0.845, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp01(ring * 1.8));
    ctx.stroke();
  }

  // THE MERIDIANS — three longitude ellipses that genuinely spin with
  // `turn` (rx follows cos of longitude + spin). The globe reads as MASS
  // during the chapter-card spin event; at rest it is the quiet seal.
  const lons = [0, Math.PI / 3, (2 * Math.PI) / 3];
  ctx.lineWidth = Math.max(2, s * 0.05);
  for (let i = 0; i < lons.length; i++) {
    const lon = lons[i] + spin;
    const rx = Math.abs(Math.cos(lon)) * R * 0.9;
    if (rx < R * 0.02) continue; // edge-on: invisible, physically true
    const lonA = meridian * (face ? 0.85 : 0.6);
    ctx.strokeStyle = rgba(face ? PALETTE.goldDisplay : PALETTE.gold, lonA * (i === 0 ? 1 : 0.72));
    ctx.beginPath();
    ctx.ellipse(x, y, rx, R * 0.9, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // THE EQUATOR — the horizontal axis, wiping outward
  if (equator > 0) {
    ctx.strokeStyle = rgba(face ? PALETTE.goldDisplay : PALETTE.gold, 0.9);
    ctx.lineWidth = Math.max(2, s * 0.05);
    ctx.beginPath();
    ctx.moveTo(x - R * 0.9 * equator, y);
    ctx.lineTo(x + R * 0.9 * equator, y);
    ctx.stroke();
  }
  // THE POLE DOTS — the axis expressed
  if (meridian > 0.6) {
    ctx.fillStyle = rgba(face ? '#F2DFB2' : PALETTE.gold, 0.9);
    ctx.beginPath();
    ctx.arc(x, y - R * 0.9, s * 0.045, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y + R * 0.9, s * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  // U6a/D3 (Counsellor fix pack): the "PW" monogram branch is RETIRED.
  // Two brand marks (the meridian globe + PW-over-globe) fought at exactly
  // the beats viewers remember — the end plates showed a PW ring, the
  // chapter plates a globe. The meridian globe is the differentiating
  // mark; it now stands alone everywhere. (The monoA argument stays in the
  // signature for call-site compatibility; it no longer paints.)
  void monoA;
  // THE GLINT — one specular dot on the ring's upper-right (the light)
  if (grow > 0.8 && face) {
    ctx.save();
    ctx.globalAlpha *= clamp01((grow - 0.8) / 0.2);
    const gx = x + R * 0.62;
    const gy = y - R * 0.62;
    const gl = ctx.createRadialGradient(gx, gy, 0.5, gx, gy, s * 0.09);
    gl.addColorStop(0, 'rgba(255, 252, 235, 0.95)');
    gl.addColorStop(1, 'rgba(255, 252, 235, 0)');
    ctx.fillStyle = gl;
    ctx.beginPath();
    ctx.arc(gx, gy, s * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  void face;
  ctx.restore();
}

/** The seal's cardinals — 4 tick marks outside the ring (chapter cards). */
export function sealTicks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  grow = 1
): void {
  ctx.save();
  ctx.strokeStyle = rgba(PALETTE.gold, 0.7 * grow);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 - Math.PI / 2;
    const r0 = s * 1.08;
    const r1 = s * 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0);
    ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

// ── Scene entry helpers (consistent motion grammar) ──────────────────────────
// P3 (100-judge audit §13 — THE ENTRANCES GET A POP): every card/element
// entrance previously decelerated to a dead stop at exactly 1.0 — "shrink-in,
// not arrival" was the panel's read, and the film's rhythm ran metronomic on
// it. Both helpers now land on the engine's own spring: the element rises
// ~10% PAST its final position and settles back (slide), or overshoots to
// ~1.04 and settles (pop) — the settle that separates premium motion from
// template motion. Scrub-safe: springTo is a pure function of elapsed ms.
export function slideUp(t: number, dur = 620, dist = 46): { dy: number; a: number } {
  // D3 FIX (100-Judge report Track D — ANTICIPATION BEFORE EVERY REVEAL):
  // the bigText recoil had a wind-up; slideUp entrances didn't — cards
  // launched without anticipation, the weakest half of the classical pair.
  // Every slideUp now opens with a 250ms pre-move: the element dips 8px
  // DOWN (the coil) before the spring rise — the same minus-then-settle
  // shape the recoil uses. The total window grows 250ms; callers key their
  // beats to the arrival, so the coil borrows from the dead zone before it.
  const ANT = 250;
  const e = springTo(0, 1, Math.min(Math.max(t - ANT, 0), dur), 200, 18);
  const coil = t < ANT ? Math.sin((t / ANT) * Math.PI) * 8 : 0;
  const p = clamp01(t / (dur + ANT));
  return { dy: (1 - e) * dist + coil, a: Math.min(1, p * 2.4) };
}

/**
 * THE GILDED SHUTTER — the Suite's brand transition (replaces the previous
 * film's letterform sweep). Six tall champagne panels sweep left→right in
 * a staggered train, each trailed by a bright leading edge — a private-bank
 * vault's gilded shutters closing across the frame. Deterministic, cheap
 * (six rects + six edge lines), and unmistakably NOT the old wipe.
 */
export function kWipe(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  tMs: number,
  dur = 420
): void {
  if (tMs < 0 || tMs > dur) return;
  const p = tMs / dur;
  const N = 6;
  const panelW = W / N * 1.18;
  // CP-1 (visual review 2026-12 — THE INVISIBLE SIGNATURE, flaw CP-1): the
  // panels swept at a 13% alpha peak — over a dark room band that is a
  // crossfade, not shutters; four frames of the chapter-one entry showed
  // no discernible panels. The shutter now commits: the champagne glass
  // peaks at 0.42 with a solid leading rail and a trailing hairline, so
  // six staggered panels READ as gilded shutters closing across the frame
  // — the brand's signature move, visible at every chapter boundary.
  for (let i = 0; i < N; i++) {
    // each panel starts a beat after the previous one
    const local = clamp01((p * (1 + 0.22 * (N - 1))) - i * 0.22);
    if (local <= 0) continue;
    const e = local < 0.5 ? 2 * local * local : 1 - Math.pow(-2 * local + 2, 2) / 2;
    const a = Math.sin(local * Math.PI) * 0.42;
    const px = -panelW + e * (W + panelW * 2) - i * (panelW * 0.12);
    ctx.save();
    // the panel — champagne-tinted glass, stronger at its leading edge
    const g = ctx.createLinearGradient(px, 0, px + panelW, 0);
    g.addColorStop(0, rgba(PALETTE.goldDisplay, a * 0.25));
    g.addColorStop(0.82, rgba(PALETTE.goldDisplay, a));
    g.addColorStop(1, rgba(PALETTE.gold, a * 0.4));
    ctx.fillStyle = g;
    ctx.fillRect(px, 0, panelW, H);
    // the leading edge — the bright rail the eye tracks
    ctx.fillStyle = rgba('#F6E8C4', Math.min(0.9, a * 1.9));
    ctx.fillRect(px + panelW - 5, 0, 5, H);
    // the trailing hairline — the shutter's back edge
    ctx.fillStyle = rgba(PALETTE.goldDisplay, Math.min(0.6, a * 0.9));
    ctx.fillRect(px + 2, 0, 2, H);
    ctx.restore();
  }
}

/** Deterministic floating gold coins (for pump / wealth scenes).
 *  PANEL-12 / P2-5 (report §14.5): coins, not bubbles — an edge ring
 *  (goldDeep stroke) gives each disc a struck-metal rim, and a spin
 *  (scaleX = cos(t/260 + i), floored at ±0.18 so the coin never vanishes
 *  edge-on) with the highlight riding the spin converts flat circles
 *  into tumbling coins. Three lines of geometry, same determinism.
 *  AUDIT-2 / §10.4: coin radius rides camState.scale — the effect layer
 *  finally participates in the camera. */
export function floatCoins(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  t: number,
  n = 5,
  spread = 90
): void {
  const cam = camState.scale;
  for (let i = 0; i < n; i++) {
    const ph = (t / 1600 + hash01(i * 3.3)) % 1;
    const a = Math.sin(ph * Math.PI) * 0.7;
    const x = cx + hashRange(i * 9.1, -spread, spread) * cam;
    const y = cy - ph * 130 * cam;
    const r = (10 + hash01(i * 4.7) * 8) * cam;
    const spin = Math.cos(t / 260 + i);
    const sx = Math.abs(spin) < 0.18 ? (spin < 0 ? -0.18 : 0.18) : spin;
    // AUDIT-3 / Finding 9 (report Phase 2.5 adjacent — "coins read as
    // PowerPoint clipart next to otherwise designed figures"): the flat
    // gold fill + 2px rim is replaced by a STRUCK COIN — radial-gradient
    // face, beveled rim, embossed inner ring, specular crescent — plus a
    // two-ghost SPIN TRAIL so each coin reads as money in motion, the
    // same "there is mass and air here" language as the scarf fix.
    // 1) the spin trail: two fading echoes of the rim at wider/flatter
    //    scaleX — velocity the eye reads before the coin itself
    if (a > 0.18) {
      for (const [gsx, ga] of [[sx * 1.55, 0.20], [sx * 1.95, 0.10]] as Array<[number, number]>) {
        ctx.save();
        ctx.globalAlpha = a * ga;
        ctx.translate(x, y);
        ctx.scale(gsx, 1);
        ctx.strokeStyle = PALETTE.gold;
        ctx.lineWidth = Math.max(1.2, r * 0.10);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(x, y);
    ctx.scale(sx, 1);
    // 2) struck face — light catches the upper-left of the relief
    const face = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.15);
    face.addColorStop(0, '#E8CB6B');
    face.addColorStop(0.55, PALETTE.gold);
    face.addColorStop(1, '#9F7D16');
    ctx.fillStyle = face;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // 3) beveled rim — the edge catch-light (bottom-right) vs shadow
    ctx.strokeStyle = 'rgba(255, 244, 204, 0.85)';
    ctx.lineWidth = Math.max(1.4, r * 0.14);
    ctx.beginPath();
    ctx.arc(0, 0, r - ctx.lineWidth * 0.55, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.goldDeep;
    ctx.lineWidth = Math.max(1.2, r * 0.12);
    ctx.beginPath();
    ctx.arc(0, 0, r - ctx.lineWidth * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    // 4) embossed inner ring — the struck relief, scales with the coin
    if (r > 11) {
      ctx.strokeStyle = 'rgba(143, 110, 18, 0.55)';
      ctx.lineWidth = Math.max(1, r * 0.09);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.stroke();
      // the currency bar — a short embossed mark inside the ring
      ctx.strokeStyle = 'rgba(143, 110, 18, 0.5)';
      ctx.lineWidth = Math.max(1, r * 0.12);
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, r * 0.28);
      ctx.lineTo(r * 0.22, r * 0.28);
      ctx.stroke();
    }
    // 5) specular crescent — the one bright thing on the coin
    ctx.strokeStyle = 'rgba(255, 252, 235, 0.9)';
    ctx.lineWidth = Math.max(1, r * 0.13);
    ctx.beginPath();
    ctx.arc(-r * 0.18, -r * 0.16, r * 0.72, Math.PI * 1.08, Math.PI * 1.55);
    ctx.stroke();
    ctx.restore();
  }
}

// ── AUDIT-2 / §10.4 (report Phase 3): THE IMPACT GRAMMAR ────────────────────
/**
 * Micro-shake — a 2px, 80ms camera jitter on data reveals. Deterministic
 * per quantized frame (pure function of t). Apply to ctx.translate BEFORE
 * the scene draws.
 * AUDIT-PHASE-4: duration 80 -> 60ms, amplitude via AMP.microShakePx 9 -> 18.
 * Faster + harder = impact; slower + smaller = camera drift.
 * 100-JUDGE DOSSIER (P3 — hero register): optional `amp` override — the
 * hero slams pass HERO.shakePx (2.3× ambient). Default stays ambient.
 */
export function popIn(t: number, dur = 560): { s: number; a: number } {
  const p = clamp01(t / dur);
  return { s: 0.86 + 0.14 * springTo(0, 1, Math.min(Math.max(p, 0) * dur, dur), 170, 21), a: Math.min(1, p * 2) };
}

/** Soft radial flash used on hard cuts / reveals.
 *  @deprecated v1 strobe — use softBloom (PATCH 5) at new call sites. */
export function flash(ctx: CanvasRenderingContext2D, W: number, H: number, age: number, dur = 340): void {
  if (age < 0 || age > dur) return;
  const p = age / dur;
  ctx.save();
  ctx.globalAlpha = (1 - p) * 0.5;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/** Soft bloom — a warm champagne wash decaying over 180ms on the Suite's
 *  cuts: felt, not seen. The Suite edition of the impact register. */
export function softBloom(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  age: number,
  dur = 180
): void {
  if (age < 0 || age > dur) return;
  const p = age / dur;
  ctx.save();
  ctx.globalAlpha = (1 - p) * 0.12;
  ctx.fillStyle = '#F2E2BC';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

/**
 * Scale punch for hard cuts — a small overshoot decaying over 200ms.
 * Multiply into the camera scale right after a cut.
 */
export function scalePunch(age: number, dur = 200, amp = 0.035): number {
  if (age < 0 || age > dur) return 1;
  const p = age / dur;
  return 1 + amp * Math.sin(p * Math.PI) * (1 - p);
}

export function microShake(t: number, t0: number, amp?: number): { dx: number; dy: number } {
  const age = t - t0;
  if (age < 0 || age > 60) return { dx: 0, dy: 0 };
  const decay = Math.sin((age / 80) * Math.PI);
  const f = Math.floor(t / 33.33);
  const a = amp ?? AMP.microShakePx;
  return {
    dx: (hash01(f * 13.7 + 0.5) - 0.5) * a * 2 * decay,
    dy: (hash01(f * 29.3 + 5.5) - 0.5) * a * 2 * decay,
  };
}

/** Impact ring — an expanding gold ring from the numeral, ~520ms, decaying
 *  stroke. The second member of the impact grammar (shake + ring + one
 *  double-radius glow frame at the strike).
 *  AUDIT-PHASE-4: 520ms -> 380ms, stroke 14px -> 22px. A faster, thicker
 *  ring reads as a slam; a slower, thinner ring reads as a ripple.
 *  100-JUDGE DOSSIER (P3 — hero register): optional `scale` multiplier —
 *  hero slams pass HERO.ringScale (radius ×1.7, stroke ×1.4, echo ring). */
export function impactRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  t: number,
  t0: number,
  r = 150,
  scale = 1,
  col: string = PALETTE.gold
): void {
  const age = t - t0;
  if (age < 0 || age > 380) return;
  const p = age / 380;
  // re-review calibration: the first pass fired at 0.55 peak alpha and
  // read "near-invisible against the pale plate" — the ring opens to 0.85
  // with a thicker decaying stroke so the slam COMMUNICATES.
  ctx.save();
  ctx.globalAlpha = (1 - p) * 0.85;
  ctx.strokeStyle = col;
  ctx.lineWidth = Math.max(2.5, 22 * (1 - p)) * (scale > 1 ? 1.4 : 1);
  ctx.beginPath();
  ctx.arc(cx, cy, r * scale * (0.22 + 0.78 * easeOutCubic(p)), 0, Math.PI * 2);
  ctx.stroke();
  // the hero echo — a second ring one beat behind, half weight: the slam
  // propagates instead of popping once (dossier P3: the hero moment must
  // move 2-3× the ambient, and one ring is the ambient's own grammar)
  if (scale > 1 && age > 130) {
    const p2 = (age - 130) / 380;
    ctx.globalAlpha = (1 - p2) * 0.45;
    ctx.lineWidth = Math.max(2, 14 * (1 - p2));
    ctx.beginPath();
    ctx.arc(cx, cy, r * scale * (0.22 + 0.78 * easeOutCubic(p2)) * 1.25, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** AUDIT-2 / §10.4 (report Phase 3, D2): ATMOSPHERIC PERSPECTIVE — the
 *  cheapest depth upgrade available and the one the panel asked for in
 *  three separate passes ("no horizon fade, no gradient falloff"). Two
 *  soft overlay fills order the planes: a 4% background-tone wash over the
 *  rearmost band and an 8% band mid-scene. Draw AFTER far content, BEFORE
 *  the subject — whatever the band covers reads as further away. */
export function hazeBands(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: { rearY?: number; midY?: number; tone?: string } = {}
): void {
  const { rearY = H * 0.3, midY = H * 0.52, tone = PALETTE.bgSoft } = opts;
  ctx.save();
  // rear band — 4%: the far elements sink into the air
  // AUDIT-PHASE-3: rear haze 0.05 -> 0.12 — the rear band becomes visible
  // atmospheric recession; far racks now read as further away, not at the
  // same plane as the near content.
  let g = ctx.createLinearGradient(0, rearY - H * 0.17, 0, rearY + H * 0.05);
  g.addColorStop(0, rgba(tone, 0));
  g.addColorStop(0.72, rgba(tone, 0.12));
  g.addColorStop(1, rgba(tone, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, rearY - H * 0.17, W, H * 0.22);
  // mid band — 8%: the depth seam between mid-ground and fore
  // AUDIT-PHASE-3: mid haze 0.09 -> 0.20 — the depth seam between the
  // rack field and the stat cards becomes a real atmospheric break.
  g = ctx.createLinearGradient(0, midY - H * 0.075, 0, midY + H * 0.075);
  g.addColorStop(0, rgba(tone, 0));
  g.addColorStop(0.5, rgba(tone, 0.20));
  g.addColorStop(1, rgba(tone, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, midY - H * 0.075, W, H * 0.15);
  ctx.restore();
}
