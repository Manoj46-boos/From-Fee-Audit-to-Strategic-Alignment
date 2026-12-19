/**
 * THE AUDIT SCENES — the Suite's data layer. Every test's evidence lives
 * on the Suite's materials: glass plates, ledger rows, champagne rules,
 * jade/garnet signals, Playfair titles. Shared kit first, then one drawer
 * per scene type. Each drawer takes only SceneCtx and reads props from
 * g.s; entrances stagger; every plate registers with the guard.
 */

import { clamp01, easeOutCubic, easeOutQuad, easeInOutSine, hash01, hashStr, springTo, landPulse } from './easing';
import { PALETTE, TONE, card, chip, rgba, roundRect, setFont, paintBg, scenePlate, chapterFamily, FONT_DISPLAY, FONT_UI, CAPTION_ZONE_TOP, goldRule, kicker as kickText, toneRoom, deskRule, ellipsize } from './theme';
import { bokehField, drawK3D, sparkles, impactRing, microShake, depthShift, subjectHalo } from './effects';
import { SceneCtx, declareOnScreenHeadline, reactionAt } from './scene-context';
import { lineChart } from './charts';
import { wrapText } from './charts';
import { registerRect, registerText, registerPill, declareHostContact, guardRects } from './collision';
import { registerHeroObject } from './composition';
import { Stickman, POSES, blendPose, walkIn, Pose } from './stickman';
import { drawStickmanV2, talkAt, armIk } from './stickman-v2';
import { hostScaleRig, FIGURE_SCALE, registerFigure } from './scale-law';
// UPGRADE P4 (visual audit — THE CLASSICAL PAIR BECOMES VISIBLE): the voice's
// ballistic launch pulse and the two-tier accent envelope drive the rig's
// squash/stretch and speedline channels from the cameo's own word clock.
import { accentPulse, launchPulse } from './stickman';
import { microPulse, pulseItem } from './micropulse';
// R-4/R-5/B-6/A-6 (market-standard visual audit — UPGRADE B): the hold-event
// scheduler, narrated-row tracking, entrance-fill law, entrance rotation and
// the cameo walk plan. See upgrade-b.ts.
import { holdEvent, holdEventSent, holdRow, narratedRow, fillLeadAlpha, entranceMove, cameoWalkPlan } from './upgrade-b';
import { resolveProp, notePropDraw } from './scene-props';
// VISUAL REVIEW 2026-12 (Part 3 delivery): the contact-verb kit, the window
// dressing, the anchoring props and the feed floor — the review's own
// helpers, wired at the call sites it prescribes.
import {
  windowLightDressing, windowToneFor, gestureVerbOf,
  drawConsoleRail, drawPedestal, drawEasel, feedTypeFloor,
} from './upgrade-v2';
// UPG-6(a) (Premium Visual Review 2026-12): the shared style system — type
// floors, panel grammar and the measured contrast pairs, one source of truth.
import { TOKENS, assertContrast } from './style-tokens';
import { faceMoodFor, FACE_MOOD_REGISTER, type FaceMood } from './scene-context';

// CM-2 (Premium Visual Review 2026-12 — EASING PERSONALITIES): rows, cards
// and flags all arrived on one fade-rise curve (easeOutCubic + a 16px rise
// across every scene type) — uniform easing is how templated explainers
// feel templated. Three personalities, one constant each (the report's own
// list): SNAP for flags (lands almost immediately — the alarm reads at a
// glance), SETTLE for ledger rows (a visible overshoot that settles — the
// pen lands), DRIFT for panels/cards (a long slow rise — the page turns).
const easeSnap = (x: number): number => 1 - Math.pow(1 - clamp01(x), 4);
const easeSettle = (x: number): number => {
  const t = clamp01(x);
  const c1 = 0.9;                       // the overshoot constant
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeDrift = (x: number): number => {
  const t = clamp01(x);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

/** AN-1 (Premium Visual Review 2026-12 — THE COMPLETE-PANEL TAIL): builds
 *  finish ≈60-70% into the beat and the finished panel rests for 3-5s — a
 *  rest stop for the thumb (perceived news stops when the last row lands).
 *  The tail pulse converts it: once the build is complete and <2.6s of the
 *  beat remain, a champagne sweep travels down the panel (one row per
 *  420ms) — the tail keeps a visible event per second without re-running
 *  the build. Deterministic in (beatT, beatDurMs). */
function buildTailPulse(
  g: SceneCtx, x: number, y: number, w: number, rowH: number, rows: number,
  gap: number, buildDone: boolean
): void {
  const remain = g.beatDurMs - g.beatT;
  if (!buildDone || remain > 2600 || remain <= 0 || rows <= 0) return;
  const phase = (2600 - remain) / 420;
  const sweepRow = Math.floor(phase);
  if (sweepRow >= rows) return;
  const p = clamp01(phase - sweepRow);
  const ry = y + sweepRow * (rowH + gap);
  const ctx = g.ctx;
  ctx.save();
  ctx.globalAlpha = Math.sin(p * Math.PI) * 0.5;
  ctx.fillStyle = rgba(PALETTE.gold, 0.42);
  roundRect(ctx, x - 10, ry - 6, w + 20, rowH + 12, 10);
  ctx.fill();
  ctx.restore();
  goldRule(ctx, x, ry + rowH + 3, w * easeOutCubic(p), p, { h: 3 });
}

/** U9 (THE EXPRESSION PACK): blend ONLY the face channels toward the beat's
 *  mood register — the body's pose keys are untouched, and the scripted
 *  reaction emotion keys still blend AFTER this at the call sites (the
 *  reaction wins when its window is live). */
function withFaceMood(pose: Pose, mood: FaceMood): Pose {
  const r = FACE_MOOD_REGISTER[mood];
  // the independent panel's phone-scale pass: 0.75 read as 2-4px at the
  // twin — the blend rises to 0.85 so the skeptical/pressed register
  // survives compression (the reaction keys still blend on top after).
  const k = 0.85;
  return {
    ...pose,
    browRaise: pose.browRaise * (1 - k) + r.browRaise * k,
    browAngle: pose.browAngle * (1 - k) + r.browAngle * k,
    smile: pose.smile * (1 - k) + r.smile * k,
    headTilt: (pose.headTilt ?? 0) * (1 - k) + r.headTilt * k,
  };
}

type Tone = 'up' | 'down' | 'gold' | 'neutral';

// S1 (Market-Standard Visual Audit): the Suite's ONE stage line — the side
// hosts stand on the same floor plane as the editorial host, one step
// deeper in the room (HOST_GROUND − the depth step). The old per-scene
// H*0.70–0.72 grounds planted the side hosts ~60px lower — straight into
// the caption pill's band once their staging came inside the frame; one
// room reads one floor, and the shadow tails clear the two-row pill under
// the worst certified camera.
const SUITE_STAGE = 1080 * 0.64 + 8;

// ── THE AUDIT KIT ────────────────────────────────────────────────────────────

function auditBg(g: SceneCtx, opts: { strength?: number; bokeh?: number; window?: boolean } = {}): void {
  const { strength = 0.9, bokeh = 0.6 } = opts;
  paintBg(g.ctx, g.W, g.H, g.t, g.chapterTone);
  // R-7: the tone passes through uncast — 'steel' must reach the room plate
  // BP-1/AR-1 (visual review 2026-12): furniture: true re-declares the room
  // family — the director's post-restore chrome draws the family's desk,
  // console and rail. The boardroom finally exists behind the data.
  scenePlate(g.ctx, g.W, g.H, g.chapterTone ?? 'neutral', strength, chapterFamily(g.chapterIdx), { furniture: true });
  // U3 (visual review 2026-12 — THE WINDOW): the mullioned window band with
  // city bokeh fills the empty upper wall at parallax depth, tone-matched
  // per chapter. Data scenes seat it RIGHT (the left column holds the
  // title); host scenes call it LEFT at the review's measured band.
  // BG-2 (Premium Visual Review 2026-12 — THE ROOM TRAVELS): adjacent
  // chapters reused one geometry — panel positions, column rhythm and
  // light-shaft angles repeated. The dressing layer now rotates per
  // chapter: the window slab's shear steps through a 6-chapter register
  // (deterministic in chapterIdx), rewarding long viewers with travel.
  windowLightDressing(g.ctx, g.W, g.H, g.sceneT, {
    side: 'right', alpha: 0.19,
    tone: windowToneFor(g.chapterTone),
    angle: [-0.055, 0.022, -0.075, 0.042, -0.03, 0.06][((g.chapterIdx % 6) + 6) % 6],
  });
  if (bokeh > 0) bokehField(g.ctx, g.W, g.H, g.t, { intensity: bokeh, seed: 9 });
  // BG-1 (Premium Visual Review 2026-12 — THE MID-GROUND): the room's
  // bottom quarter was bare dark floor with only the contact shadow — the
  // navy room read handsome but shallow. One mid-ground prop layer at the
  // sides sells the boardroom without touching the focal content: a bench
  // silhouette on the left flank, a cabinet + hanging rail on the right,
  // in the room's own shadow family. The prop SET rotates per chapter
  // (BG-2's travel), deterministic in chapterIdx.
  roomPropLayer(g.ctx, g.W, g.H, g.chapterIdx);
}

/** BG-1 (Premium Visual Review 2026-12 — THE MID-GROUND PROP LAYER): two
 *  low furniture silhouettes at the frame's flanks, below the focal band,
 *  in the room's shadow family. Variant per chapter (BG-2): chapters
 *  alternate bench+cabinet / rail+coat-stand / credenza+bench so adjacent
 *  chapters never reuse one dressing. Pure function of (W, H, chapterIdx). */
function roomPropLayer(ctx: CanvasRenderingContext2D, W: number, H: number, chapterIdx: number): void {
  // the props ground at the wall-floor junction (the room's back plane) —
  // above the caption band, clear of the focal band, at the frame flanks
  const floorY = H * 0.715;
  const variant = ((chapterIdx % 3) + 3) % 3;
  const prop = rgba('#0C1826', 0.55);            // the room's own shadow family
  const propEdge = rgba('#31435C', 0.5);
  // LEFT flank — the bench (v0/v2) or the coat stand (v1)
  ctx.save();
  if (variant !== 1) {
    ctx.fillStyle = prop;
    roundRect(ctx, 26, floorY - 24, 168, 16, 6);
    ctx.fill();
    ctx.fillStyle = propEdge;
    ctx.fillRect(38, floorY - 9, 9, 12);
    ctx.fillRect(172, floorY - 9, 9, 12);
  } else {
    ctx.strokeStyle = prop;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(74, floorY + 6);
    ctx.lineTo(74, floorY - 104);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(74, floorY - 90);
    ctx.lineTo(124, floorY - 90);
    ctx.stroke();
    ctx.fillStyle = prop;
    roundRect(ctx, 84, floorY - 72, 28, 54, 6);   // the coat body
    ctx.fill();
  }
  ctx.restore();
  // RIGHT flank — the cabinet (v0/v1) or the credenza + rail (v2)
  ctx.save();
  if (variant !== 2) {
    ctx.fillStyle = prop;
    roundRect(ctx, W - 206, floorY - 66, 158, 66, 8);
    ctx.fill();
    ctx.strokeStyle = propEdge;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(W - 206, floorY - 33);
    ctx.lineTo(W - 48, floorY - 33);
    ctx.stroke();
  } else {
    ctx.strokeStyle = prop;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(W - 234, floorY - 112);
    ctx.lineTo(W - 40, floorY - 112);
    ctx.stroke();
    ctx.fillStyle = prop;
    roundRect(ctx, W - 188, floorY - 50, 144, 50, 7);  // the credenza
    ctx.fill();
  }
  ctx.restore();
}

/** The Suite's data-scene title row: kicker chip + Playfair title + source. */
function titleRow(
  g: SceneCtx,
  title: string,
  opts: { kicker?: string; source?: string; x?: number; y?: number; maxW?: number } = {}
): number {
  const ctx = g.ctx;
  // U2 (Market-Standard Visual Audit — LEFT-EDGE SAFE ZONE): the default
  // title column moves 110 -> 150 — 40px more edge margin for the kicker +
  // headline + gold rule, so the whip/drift settle can never walk the
  // reading column into the frame edge (the S-02 measured x=99-135 swing).
  const { kicker, source, x = 150, y = 128, maxW = 1280 } = opts;
  let bottom = y;
  if (kicker) {
    kickText(ctx, kicker.toUpperCase(), x, y, { size: 27, fill: PALETTE.goldInk, spacing: 5 });
    bottom = y + 44;
  }
  setFont(ctx, 50, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.fillText(title, x, bottom + 26, maxW);
  registerText('scene-title', x, bottom, Math.min(maxW, ctx.measureText(title).width + 10), 62);
  declareOnScreenHeadline(title);
  bottom += 46;
  // S4: the rule wipes once per RUN (the scene clock), not once per beat —
  // single-beat scenes are unchanged (sceneT == beatT there), multi-beat
  // scenes stop re-wiping the divider at every seam.
  goldRule(ctx, x, bottom - 6, 120, clamp01(g.sceneT / 600), { h: 4 });
  // U1c (Counsellor fix pack): the inline camera-space source draw is
  // RETIRED — the director draws the beat's source in SCREEN space via
  // charts.drawScreenSource after ctx.restore(), so the hero trucks can
  // never clip it again (the moneyFlow ±180px truck did). The `source`
  // option stays in the signature for call-site compatibility; the props
  // carry the string to the director.
  if (source) void source;
  return bottom + 18;
}

/** A ledger row — the Suite's list primitive: label, value, tone bar. */
function ledgerRow(
  g: SceneCtx,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  value: string,
  tone: Tone,
  a: number,
  opts: { sub?: string; dim?: boolean } = {}
): void {
  const ctx = g.ctx;
  if (a <= 0.01) return;
  const tn = TONE(tone);
  ctx.save();
  ctx.globalAlpha = a;
  // the row's glass — barely raised from the plate
  ctx.fillStyle = rgba(PALETTE.card, 0.72);
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.7);
  ctx.lineWidth = 1.2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  // the tone spine on the left edge
  ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.85);
  roundRect(ctx, x + 3, y + 8, 5, h - 16, 2.5);
  ctx.fill();
  // label + value
  setFont(ctx, 32, 700, FONT_UI);
  ctx.fillStyle = opts.dim ? PALETTE.inkSoft : PALETTE.ink;
  ctx.fillText(label, x + 30, y + h / 2 + (opts.sub ? -4 : 0));
  if (opts.sub) {
    // U-8 (Market-Standard Visual Audit — FEED-FIRST TYPE): the stacked 26px
    // descriptor collapsed into grey mush at the 320px feed (4.3px type).
    // The row's key term now rides a KEYWORD CHIP at 34px in a 48px pill —
    // the pill block keeps >= 8px at the 320 twin, the feed gate's floor.
    const keyword = opts.sub.split(/[ ,·—-]+/).filter(Boolean)[0]?.toUpperCase() ?? '';
    const kw = keyword.slice(0, 14);
    setFont(ctx, 34, 800, FONT_UI);
    const pad = 14;
    const tw = Math.min(ctx.measureText(kw).width + pad * 2, w - 320);
    const ph = 48;
    const px = x + 30, py = y + h / 2 + 4;
    ctx.fillStyle = rgba(tn.main, 0.16);
    roundRect(ctx, px, py, tw, ph, 10);
    ctx.fill();
    ctx.strokeStyle = rgba(tn.main, 0.55);
    ctx.lineWidth = 1.2;
    roundRect(ctx, px, py, tw, ph, 10);
    ctx.stroke();
    ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.95);
    ctx.textBaseline = 'middle';
    ctx.fillText(kw, px + pad, py + ph / 2);
    ctx.textBaseline = 'alphabetic';
  }
  setFont(ctx, 40, 700, FONT_DISPLAY);
  ctx.fillStyle = tn.vivid ?? tn.main;
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 30, y + h / 2 + (opts.sub ? -4 : 0));
  ctx.textAlign = 'left';
  ctx.restore();
  registerRect(`row:${label.slice(0, 12)}`, x, y, w, h);
}

/** The suite side-host (a light copy so this file owns its staging).
 *  S1+S2 (Market-Standard Visual Audit): the Suite's edge-anchored staging
 *  put the presenter in the doorway of his own film (the body cut by the
 *  frame edge) and the contact machinery — armIk, pointAt, the clearance
 *  band — shipped and idle. auditHost now stages the S1 law (the presenter
 *  fully inside the frame with air around the gesture — call sites derive x
 *  from the panel's edge, never from W-170) and wires the S2 verbs: the
 *  contact/pointAt solve lands the near hand ON the panel's 40-60px
 *  clearance band while the figure keeps talking. The entrance is a real
 *  walk-in (the motion vocabulary the rig certifies), keyed to the scene
 *  clock so the arrival happens ONCE per scene. */
function auditHost(
  g: SceneCtx,
  x: number,
  gesture: string,
  groundY: number,
  rig: number,
  opts: {
    look?: number;
    contact?: { x: number; y: number; hand?: 'palm' | 'point' | 'fist'; easeAt?: number };
    pointAt?: { x: number; y: number; w: number; h: number; hand?: 'point' | 'palm' | 'fist' | 'open' | 'count1' | 'count2' | 'count3'; strength?: number };
    dataRect?: { x: number; y: number; w: number; h: number };
    /** F15 (Counsellor fix pack): blend toward a shipped emotion key — the
     *  reaction close-ups act on the face, not only the arms. */
    emotion?: { key: string; amp: number };
    /** U1 (visual review 2026-12 — THE CHAIN WALK): a per-sentence
     *  reposition — the figure WALKS fromX → toX over the walk cycle while
     *  localT runs (moneyFlow steps the cameo one node per sentence). The
     *  walk rides the same trapezoid-profile cycle as the entrance, so the
     *  figure never slides between marks. */
    reposition?: { fromX: number; toX: number; localT: number };
  } = {}
): void {
  const ctx = g.ctx;
  const seed = (hash01(g.t / 1000 + x) * 13) | 0;
  const tier: 'subject' | 'participant' | 'marker' = rig >= 2.0 ? 'subject' : rig >= 1.4 ? 'participant' : 'marker';
  let pose = Stickman.poseAt(g.t, {
    gesture,
    speaking: g.speaking,
    seed: 9,
    sentenceId: g.sentenceId,
    prevSentenceId: g.prevSentenceId,
    sentenceT: g.sentenceT,
    wordTimes: g.wordTimes,
    words: g.wordTexts,
  });
  // U9: the scene-wide mood rides the face; opts.emotion still wins after.
  pose = withFaceMood(pose, faceMoodFor(String(g.beat.scene?.type ?? ''), g.chapterTone));
  if (opts.emotion) {
    const ek = POSES[opts.emotion.key];
    if (ek) pose = blendPose(pose, ek, clamp01(opts.emotion.amp));
  }
  subjectHalo(ctx, x, groundY - 240 * (rig / 2.6), 400, 0.8, opts.dataRect ? { ...opts.dataRect, groundY } : undefined);
  // the walk-in — the presenter arrives ONCE per scene (scene clock), then
  // holds his contact verb; during the walk the pose rides the stride
  // A-6 (market-standard visual audit — ONE READABLE ARRIVAL): the shipped
  // 950ms slide from just off the mark ran SIMULTANEOUSLY with the card
  // slide-up and the entry whip-truck — three small motions at every cut,
  // the template tell. The cameo now walks the host's verified
  // trapezoid-profile walk from off-frame, STARTING AS THE CARD LANDS
  // (walkStart 430ms): the cut reads card → person walks in → points.
  let drawX = x;
  let walkPhase: number | undefined;
  let drawn = pose;
  if (opts.reposition) {
    // U1: the per-sentence chain walk (moneyFlow) — the same keyed walk the
    // entrance rides, at the sentence's own clock.
    const rp = opts.reposition;
    if (rp.localT >= 0 && rp.localT < 950) {
      const w = walkIn(rp.localT, rp.fromX, rp.toX, 950, pose, rig, 9);
      drawX = w.x;
      drawn = w.pose;
      if (w.walking) walkPhase = w.phase;
    } else {
      drawX = rp.localT >= 950 ? rp.toX : rp.fromX;
    }
  } else {
    const plan = cameoWalkPlan(g, x);
    if (plan.waiting) {
      drawX = plan.fromX;            // off-frame until the card lands
    } else if (plan.active) {
      const w = walkIn(plan.localT, plan.fromX, x, plan.walkMs, pose, rig, 9);
      drawX = w.x;
      drawn = w.pose;
      if (w.walking) walkPhase = w.phase;
    }
  }
  drawStickmanV2(ctx, drawX, groundY, rig, g.t, {
    pose: drawn,
    look: opts.look ?? 0.1,
    // F15: the reaction jaw — the emotion key drives the 2x jaw register
    // the face rig already ships (the gasp/half-smile reads at distance).
    jaw2x: opts.emotion ? 1 + 0.9 * clamp01(opts.emotion.amp) : 1,
    talk: g.speaking ? talkAt(g.beatT, g.wordTimes) : 0,
    // U-3 (fix-run 2026-12 — THE FACE ACTS): the beat's voStyle clock drives
    // the brow band + mouth register (reveal/urgent lift + arch, quote
    // presses the line) — the same direction the TTS rate/pitch ride.
    voStyle: g.beat.voStyle,
    wordTexts: g.wordTexts,
    wordTimes: g.wordTimes,
    beatT: g.beatT,
    // AD-1 (visual review 2026-12): the sentence clock rides through — the
    // pointAt override's per-sentence re-cock (anticipation + overshoot)
    // consumes it.
    sentenceT: g.sentenceT,
    // CA-1 (fix-run 2026-12 — THE BODY ANSWERS THE CUT): every sentence
    // start lands a short weight recoil — the figure's mass settles about
    // the ground contact over the first 240ms (a decaying ~8% squash), the
    // kinetic pair of the launchPulse stretch the body already rides. The
    // review convicted the mechanism's absence: "turns, run-stops and
    // shock reactions have no squash, stretch or drift". Pure function of
    // sentenceT — scrub-safe.
    squash: g.speaking && g.sentenceT !== undefined && g.sentenceT >= 0 && g.sentenceT < 240
      ? (1 - g.sentenceT / 240) * 0.6   // CA-3: the recoil amplitude rises
      : undefined,
    // UPGRADE P10 (visual audit — THE GUARD THAT ACTUALLY GUARDS): the
    // cameo joins the host-vs-content pass. It registered as 'participant',
    // which that pass ignores — precisely why the F5 class (a figure ON a
    // card) shipped unseen. New occlusions — a figure over undeclared
    // content — now fail the render instead of shipping.
    // CO-3 / QA-3 / B-1 (visual review 2026-12 — THE GUARD SEES THE HOST):
    // auditHost's figure was INVISIBLE to the guard — the host-vs-content
    // pass, the band-note's own yield bound and the figure-over-label
    // checks all read the hostBody registry, and auditHost never joined
    // it. The moneyFlow cameo stood ON the chain's node labels and the
    // serif band note for whole sentences while the guard reported
    // 'clean'. The auditHost register now declares its body like every
    // other cameo drawer.
    hostBody: true,
    contact: opts.contact,
    pointAt: opts.pointAt,
    walkPhase,
    subject: tier === 'subject',
    // UPGRADE P5 (visual audit — THE SIGNATURE CLOTH RENDERS): the brand
    // scarf rides EVERY cameo drawer from rig 1.4 up (the report's own
    // register: "scarf: scale >= 1.4 on every cameo and the thumbnail").
    scarf: rig >= 1.4,
    // UPGRADE P4: the classical pair on the auditHost register too — the
    // launch stretch rides the voice, the speedlines only on tier-1
    // accent strikes; the walk plant squash derives from walkPhase.
    stretch: g.speaking ? launchPulse(g.beatT, g.wordTimes) * 0.9 : 0,
    armSmear: g.speaking
      ? Math.max(0, accentPulse(g.beatT, g.wordTimes, g.wordTexts) - 0.55) * 2.2
      : 0,
  }, 9);
  if (tier === 'subject') {
    void hostScaleRig;
  }
}

/* ── U-03: THE CAMEO SYSTEM (report Part 3, U-03) ──────────────────────────
 * The audit's HIGH finding: the presenter is absent from roughly half the
 * film, including the payoff. One reusable cameo drawer converts every
 * figure-less data scene into a guided tour — the 'person at the whiteboard'
 * contract the niche's retained videos run on. The cameo:
 *   • stages the figure at the scene's free edge on the U-11 LADDER
 *     (cameo 1.7; the fourDoors payoff takes the hero rung),
 *   • aims the near arm at the scene's hero object through the angle-
 *     bucketed pickPointPose (the report's own helper) + pointAt,
 *   • reacts on the beat's reveal word via the shared reaction clock.
 */
/** Angle-bucketed point pose: aims the extended arm at a scene-space target.
 *  Shoulder estimate: 150 rig units above ground (v2 rig, 5.1 heads). */
export function pickPointPose(figX: number, groundY: number, scale: number,
                              target: { x: number; y: number }): string {
  const shY = groundY - 150 * scale;
  const dx = target.x - figX, dy = target.y - shY;
  const ang = Math.atan2(dy, dx) * 180 / Math.PI;   // -90 up, 0 right, 90 down
  if (ang < -50) return 'heroPoint';
  if (ang > 40)  return 'leanIn';
  return dx >= 0 ? 'pointR' : 'pointL';
}

export function presenterCameo(g: SceneCtx, x: number, groundY: number,
    scale: number, target: { x: number; y: number; w?: number; h?: number; anchor?: { x: number; y: number } } | null,
    opts: { present?: boolean; emotion?: { key: string; amp: number }; walkFrom?: number } = {}): void {
  // U-6 (Market-Standard Visual Audit): target may be null — the
  // silhouette-only register for the punch-line plates (present, no
  // contact): the face stays in frame without aiming at anything.
  const aim = target
    ? { x: target.x + (target.w ?? 0) / 2, y: target.y + (target.h ?? 0) / 2 }
    : { x: x + (x < (g.W / 2) ? 260 : -260), y: groundY - 300 * (scale / 2.6) };
  // U8 (Market-Standard Visual Audit — THE DATA-SCENE INTERACTION CYCLE):
  // the cameo held ONE pointing pose for the full 10-20s run (the audit's
  // S-08: "point-and-hold is the weakest possible answer — the presenter a
  // signpost, not a guide"). The pose now runs a three-beat cycle keyed to
  // the group clock: POINT at the target (0-1.2s), TOUCH — the near arm
  // solved to the target's near edge so the hand lands ON the card
  // (1.2-2.6s) — then open-palm PRESENT while the narration advances
  // (2.6-4.0s), repeating. Null-target silhouettes hold the present
  // register throughout. A pure function of (g.t, sentenceId) — scrub-safe.
  //
  // VFX-U2 (THE NARRATION-LOCKED HAND — the group clock retires; report R1,
  // flaw AN-01): the old `% 4000` cycle struck the card on an arbitrary
  // wall-clock phase — the touch landed mid-clause as often as on the point
  // being made. The cycle now keys to the ACTIVE SENTENCE: POINT while the
  // sentence reads its setup (first 55%), TOUCH on the payoff beat (55-78% —
  // the hand lands ON the object as the sentence lands its point), PRESENT
  // as the sentence releases (78-100%). Sentences without a clock fall back
  // to the legacy cycle. The hand now hits the data ON the narrated
  // emphasis, exactly the 'person at the whiteboard' contract the audit
  // prescribed (benchmark: Kurzgesagt — bodies advance WITH the narration).
  let mode: 'point' | 'touch' | 'present';
  if (opts.present || !target) {
    mode = 'present';
  } else if (g.sentenceT !== undefined && (g.sentenceDurMs ?? 0) > 900) {
    const u = clamp01(g.sentenceT / g.sentenceDurMs!);
    mode = u < 0.55 ? 'point' : u < 0.78 ? 'touch' : 'present';
  } else {
    const tc = g.t % 4000;
    mode = tc < 1200 ? 'point' : tc < 2600 ? 'touch' : 'present';
  }
  const touchTarget = target
    ? { x: target.x + (target.w ?? 0) - 14, y: target.y + (target.h ?? 0) - 18 }
    : aim;
  const gesture = mode === 'point' ? pickPointPose(x, groundY, scale, aim) : 'present';
  // UPGRADE P1 (visual audit — THE LEFT-SEAT SILHOUETTE): the rig's authored
  // sentence gestures raise the near arm screen-LEFT. On a right-seat cameo
  // that swings toward the content (correct — verified on quotePlate/twrMwr);
  // on a LEFT-seat silhouette (target === null, e.g. bigLine's slams) the
  // same poses swing AWAY from the headline and the hand reached x≈0
  // (clipped by the frame edge). When a silhouette stands LEFT of its aim
  // the whole rig MIRRORS (flip), so every authored gesture now swings
  // toward the content; the head look inverts with the mirror. Targeted:
  // only the null-target register flips — solved-target cameos (pointAt
  // overrides the arm angles every frame) keep today's geometry.
  const flip = !target && aim.x > x;
  const pose = Stickman.poseAt(g.t, {
    gesture,
    speaking: g.speaking, seed: 7, sentenceId: g.sentenceId,
    prevSentenceId: g.prevSentenceId, sentenceT: g.sentenceT,
    wordTimes: g.wordTimes, words: g.wordTexts,
    // UPGRADE P1b: the sentence-gesture list biases TOWARD the content —
    // in rig space that is 'left' when mirrored (post-flip it renders
    // screen-right, at the headline) and 'right' otherwise.
    pointBias: flip ? 'left' : 'right',
  });
  const rP = reactionAt(String(g.s.sceneKey ?? ''), g.t, g.d);
  // U9 (THE EXPRESSION PACK): the beat's scene-wide mood rides the face
  // FIRST; the scripted reaction emotion blends AFTER and wins on its
  // window (the shock/wry keys still own their close-ups).
  let posed = withFaceMood(pose, faceMoodFor(String(g.beat.scene?.type ?? ''), g.chapterTone));
  // R-9 (market-standard visual audit — REACTION COVERAGE, fixes A-5/B-8):
  // the F15 emotion mechanism joins the cameo — the reaction window blends
  // a shipped emotion key on the face (the pack points shock at the Wells
  // Fargo case file and the red-flag pattern).
  if (opts.emotion && POSES[opts.emotion.key]) {
    posed = blendPose(posed, POSES[opts.emotion.key], clamp01(opts.emotion.amp));
  } else if (rP > 0.05) {
    const ek = String((g.s as { emotion?: string }).emotion ?? 'shock');
    if (POSES[ek]) posed = blendPose(posed, POSES[ek], clamp01(rP * 0.85));
  }
  // the touch beat solves BOTH arm bones to the card's near edge (armIk is
  // exported for exactly this call site) — the hand lands ON the card.
  let pointOpts: Record<string, unknown> | undefined;
  // U1 (THE CONTACT-VERB KIT — the hand follows the sentence's verb): the
  // sentence verb (gestureScore rotation) picks the pointAt hand glyph —
  // point sentences aim the fingertip, count sentences lift the counting
  // fingers at the data, press sentences present the palm. The hand now
  // varies WITH the narration (CA-4: "nothing is ticked, pressed, balanced,
  // pushed or caught").
  const verb = gestureVerbOf(g.sentenceId);
  const verbHand = verb === 'count'
    ? (`count${1 + ((Number(String(g.sentenceId ?? '0').split('-')[2]) || 0) % 3)}` as const)
    : verb === 'open' ? 'palm' as const
    : 'point' as const;
  if (mode === 'touch' && target) {
    const shoulderY = groundY - 210 * (scale / 2.6);
    const ik = armIk(x, shoulderY, touchTarget.x, touchTarget.y,
                      46 * (scale / 2.6), 42 * (scale / 2.6), -1);
    posed = blendPose(posed, { ...posed, rAU: ik.aU, rAL: ik.aL } as Pose, 0.85);
    pointOpts = { x: touchTarget.x - 8, y: touchTarget.y, w: 16, h: 16,
                  hand: 'point', strength: 0.8, bend: -1 };
  } else if (!opts.present && target) {
    pointOpts = { x: target.x, y: target.y, w: target.w ?? 120, h: target.h ?? 120,
                  anchor: target.anchor, hand: verbHand, strength: 1, bend: -1 };
  }
  subjectHalo(ctxOf(g), x, groundY - 240 * (scale / 2.6), 380, 0.7);
  // U8 WALK-IN at re-split seams: the cameo teleported at every group seam
  // (the 12s cap re-splits multi-beat scenes). When the group is entering
  // (gt < 900) the figure WALKS the last 90px to his seat over 900ms — the
  // arrival reads as a person taking his mark, never a teleport. The walk
  // pose rides the stride; walkPhase feeds the keyed walk cycle.
  let drawX = x;
  let walkPhase: number | undefined;
  {
    // SB-2 (fix-run 2026-12): the walk-in approaches from BEHIND the seat —
    // the side AWAY from the aim target — so the stride transit never
    // crosses the data column the figure is about to present (the
    // waterfall's rotated staging walks him in from the right; the old
    // nearer-edge approach transited his own rows). opts.walkFrom shortens
    // the approach where the scene's right flank is tight (the waterfall's
    // terms column: a 90px approach started inside the card's band).
    const fromBehind = (aim.x >= x ? -1 : 1) * (opts.walkFrom ?? 90);
    const w = walkIn(g.t, x + fromBehind, x, 900, posed, scale, 11);
    if (g.t < 900) {
      drawX = w.x;
      posed = w.pose;
      if (w.walking) walkPhase = w.phase;
    }
  }
  drawStickmanV2(ctxOf(g), drawX, groundY, scale, g.t, {
    pose: posed,
    flip,
    // the head follows the AIM; under the P1 mirror the sign inverts
    look: flip ? -0.8 : (aim.x >= x ? 0.8 : -0.8),
    // R4 (report Part 4 · the emotional ceiling, flaw AN-04): the payoff
    // close-ups live on the CAMEO stages — the face register must ride the
    // same window the camera push consumes (faceScale travel to 1.45,
    // reaction-only; the general HEAD_LOCK cap untouched elsewhere).
    faceScale: 1 + rP * 0.45,
    talk: g.speaking ? talkAt(g.beatT, g.wordTimes) : 0,
    // U-3 (fix-run 2026-12 — THE FACE ACTS): the beat's voStyle clock drives
    // the brow band + mouth register (reveal/urgent lift + arch, quote
    // presses the line) — the same direction the TTS rate/pitch ride.
    voStyle: g.beat.voStyle,
    wordTexts: g.wordTexts,
    wordTimes: g.wordTimes,
    beatT: g.beatT,
    // AD-1 (visual review 2026-12): the sentence clock rides through — the
    // pointAt override's per-sentence re-cock consumes it.
    sentenceT: g.sentenceT,
    // QA-1 (visual review 2026-12 — ONE SQUASH TERM): the cameo block
    // declared `squash` twice in the same object literal (the sentence-start
    // recoil at the top and the walk-landing/settle stack at the bottom) —
    // error TS1117 on every fresh build path (scripts/tts-node.mjs,
    // frame-dump.mjs, Kaggle cell 2): the production chain failed before
    // frame 0. The two terms merge into one expression: sentence-start
    // recoil + walk-in landing pulse + the rig-scaled sentence settle, so
    // every behaviour the two declarations owned still rides one channel.
    squash: ((): number => {
      // CA-1: the sentence-start weight recoil (the launchPulse stretch's
      // kinetic pair) — a decaying ~8% compress across the first 240ms.
      const recoil = g.speaking && g.sentenceT !== undefined && g.sentenceT >= 0 && g.sentenceT < 240
        ? (1 - g.sentenceT / 240) * 0.45
        : 0;
      // CA-3: the walk-in ENDS with a weight event — one decaying squash
      // pulse across the 260ms after the final foot-plant (the weight
      // arrives after the feet do).
      const landing = (g.t >= 780 && g.t <= 1060
        ? Math.sin(((g.t - 780) / 280) * Math.PI) * 0.85
        : 0)
        + (g.t >= 900 && g.t < 1160
          ? Math.sin(((g.t - 900) / 260) * Math.PI) * 0.45
          : 0);
      // the sentence-punctuation settle — a closed-form anticipation INTO
      // the sentence break and a follow-through OUT of it, scaled WITH the
      // rig so the settle stays legible at cameo/wide registers.
      const sDur = g.sentenceDurMs ?? 0;
      const sT = g.sentenceT ?? Number.POSITIVE_INFINITY;
      let settle = 0;
      if (sDur > 400 && sT !== Number.POSITIVE_INFINITY) {
        const tail = clamp01((sT - (sDur - 240)) / 240);
        const head = sT < 200 ? 1 - sT / 200 : 0;
        const settleRig = Math.min(2, Math.max(1, 2.2 / scale));
        settle = Math.max(tail * tail, head) * 0.52 * settleRig;   // CA-3: feed-visible settle
      }
      return recoil + landing + settle;
    })(),
    subject: false,               // cameo register (smaller boil/face)
    // UPGRADE P5 (visual audit — THE SIGNATURE CLOTH RENDERS): the gold
    // scarf is the character's brand accent and the rig ships a verlet
    // follow-through chain for it (scarfTail) — but no scene ever passed
    // the flag, so the film's most-engineered cloth layer never rendered
    // once. It draws from cameo rig up, where the flick escapes the
    // shoulder line at feed scale; below 1.4 the mitten-band rule holds
    // (the tail would dissolve to noise).
    scarf: scale >= 1.4,
    // UPGRADE P4 (visual audit — THE CLASSICAL PAIR BECOMES VISIBLE):
    //   squash — one decaying half-sine at the walk-in's final foot-plant
    //   stretch — the voice's ballistic launch pulse on sentence starts
    //   armSmear — speedlines only on full-amplitude content-word strikes
    //   (the smear-as-event rule: the pulse rides accentPulse, gated above
    //   0.55 so only tier-1 strikes draw the trail)
    stretch: g.speaking ? launchPulse(g.beatT, g.wordTimes) * 0.9 : 0,
    armSmear: g.speaking
      ? Math.max(0, accentPulse(g.beatT, g.wordTimes, g.wordTexts) - 0.55) * 2.2
      : 0,
    // UPGRADE P10 (visual audit — THE GUARD THAT ACTUALLY GUARDS): the
    // cameo joins the host-vs-content pass. It registered as 'participant',
    // which that pass ignores — precisely why the F5 class (a figure ON a
    // card) shipped unseen. New occlusions — a figure over undeclared
    // content — now fail the render instead of shipping.
    hostBody: true,
    // U-2 Patch B: the anchor rides through — the arm aims at the CONTENT
    // the narration names (the numeral, the bar tip), not the box corner.
    pointAt: pointOpts as never,
    walkPhase,
    jaw2x: rP > 0.4 ? 1.4 : 1,
    jawBoost: rP > 0.4,
    // PREMIUM PASS U3 (retention upgrade pack): the sentence-punctuation
    // settle and the CA-3 walk-landing pulse both ride the SINGLE merged
    // `squash` term at the top of this object literal (QA-1 — one squash
    // channel, declared once; the duplicate declaration was the TS1117
    // compile break).
  }, 7);
  // UPG-4 (Premium Visual Review 2026-12 — CONTACT VERBS, flaw CM-3): the
  // touch lands WITH consequence. When the TOUCH window is open, a 120ms
  // impact ring expands 18→52 rig-px on the touched rect and fades (the
  // report's exact constants) — contact reads as contact, not pointing
  // near things. The touched card's own 1° micro-tilt lives in the scene
  // drawers via touchWindowP (costStack carries the worked example).
  if (mode === 'touch' && target && g.sentenceT !== undefined && (g.sentenceDurMs ?? 0) > 900) {
    const uTouch = clamp01(g.sentenceT / (g.sentenceDurMs as number));
    const ringP = clamp01(((uTouch - 0.55) * (g.sentenceDurMs as number)) / 120);
    if (ringP < 1) {
      const cxR = target.x + (target.w ?? 0) / 2;
      const cyR = target.y + (target.h ?? 0) / 2;
      const rR = (18 + ringP * 34) * (scale / 2.6);
      g.ctx.save();
      g.ctx.strokeStyle = `rgba(228,199,140,${(0.75 * (1 - ringP)).toFixed(3)})`;
      g.ctx.lineWidth = 2.4;
      g.ctx.beginPath();
      g.ctx.arc(cxR, cyR, rR, 0, Math.PI * 2);
      g.ctx.stroke();
      g.ctx.restore();
    }
  }
  registerFigure(String(g.s.sceneKey ?? 'cameo'), 'cameo-host', 'participant', scale, g.H, true);
}

/** UPG-4 (Premium Visual Review 2026-12 — THE TOUCH WINDOW): 0..1 while
 *  the cameo's TOUCH window (55-78% of the active sentence) is open — the
 *  same sentence clock presenterCameo publishes. Scene drawers ride it for
 *  the touched card's micro-tilt (the report's in-scene half of UPG-4).
 *  0 whenever no sentence clock is running or the sentence is short. */
export function touchWindowP(g: SceneCtx): number {
  if (g.sentenceT === undefined || !(g.sentenceDurMs ?? 0) || (g.sentenceDurMs ?? 0) <= 900) return 0;
  const u = clamp01(g.sentenceT / (g.sentenceDurMs as number));
  if (u < 0.55 || u > 0.78) return 0;
  return (u - 0.55) / 0.23;
}

// ═════════════════════════════════════════════════════════════════════════════
// 01 · THE FIVE-COLUMN RELATIONSHIP P&L (ledgerBuild)
// ═════════════════════════════════════════════════════════════════════════════
export function ledgerBuild(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.88 });
  const bottom = titleRow(g, (s.title as string) ?? 'The relationship P&L', { kicker: 'the invoice, in one place', source: s.source as string });

  const cols = (s.columns as Array<{ label: string; sub: string; tone?: Tone }>) ?? [];
  const n = Math.max(1, cols.length);
  const gap = 18;
  // S1: the column band holds the camera-safe width so the presenter stands
  // inside the frame at its edge (the old W-190 anchor overlapped the fifth
  // column AND the frame edge)
  const bandW = Math.min(W - 220, W * 0.56);
  const cw = (bandW - gap * (n - 1)) / n;
  const y0 = bottom + 26;
  const chh = 330;
  cols.forEach((c, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 320 - i * 220) / 520));
    if (a <= 0) return;
    const cx = 110 + i * (cw + gap);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 26);
    const tn = TONE(c.tone ?? 'neutral');
    // the glass column
    const grad = ctx.createLinearGradient(0, y0, 0, y0 + chh);
    grad.addColorStop(0, rgba(PALETTE.card, 0.88));
    grad.addColorStop(1, rgba(tn.main, 0.14));
    ctx.fillStyle = grad;
    roundRect(ctx, cx, y0, cw, chh, 14);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.85);
    ctx.lineWidth = 1.5;
    roundRect(ctx, cx, y0, cw, chh, 14);
    ctx.stroke();
    // the numeral — the column's ordinal
    setFont(ctx, 56, 700, FONT_DISPLAY);
    ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.9);
    ctx.fillText(String(i + 1).padStart(2, '0'), cx + 24, y0 + 74);
    // the label, wrapped
    setFont(ctx, 29, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, c.label, cw - 48, 29, 700).slice(0, 3).forEach((ln, li) => {
      ctx.fillText(ln, cx + 24, y0 + 122 + li * 36);
    });
    // the sub-copy
    setFont(ctx, 26, 500, FONT_UI);
    ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
    wrapText(ctx, c.sub, cw - 48, 26, 500).slice(0, 3).forEach((ln, li) => {
      ctx.fillText(ln, cx + 24, y0 + 232 + li * 32);
    });
    ctx.restore();
    registerRect(`ledger-col-${i}`, cx, y0, cw, chh);
  });
  const ledgerRect = { x: 110, y: y0, w: bandW, h: chh };
  registerHeroObject(String(s.sceneKey ?? 'ledger'), 'ledger-cols', bandW, chh, W, H);
  // the counsellor walks the columns' edge — pointing ONTO the plate
  auditHost(g, 110 + bandW + 240, 'present', SUITE_STAGE, FIGURE_SCALE.cameo, {
    look: -0.75,
    pointAt: { ...ledgerRect, hand: 'point', strength: 1 },
    dataRect: ledgerRect,
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// 02 · THE CONTRAST BARS — two numbers that refuse to agree (gapBars)
// ═════════════════════════════════════════════════════════════════════════════
export function gapBars(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.88 });
  titleRow(g, (s.title as string) ?? 'The gap', { kicker: s.kicker as string | undefined, source: s.source as string });

  const bars = (s.bars as Array<{ big: string; label: string; tone: Tone; note?: string }>) ?? [];
  const barW = W * 0.34;
  // U3 (BP-2 — THE ANCHORING PROP): the presentation easel — the stat pair
  // reads as PRESENTED objects on a tripod easel, not floating panels.
  if (bars.length) drawEasel(ctx, 110, H * 0.255, barW * 2 + W * 0.08, 330);
  bars.forEach((b, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 380 - i * 480) / 560));
    if (a <= 0) return;
    const bx = 110 + i * (barW + W * 0.08);
    const by = H * 0.255;
    // R2 (report Part 4 · value-contrast law, flaw DV-01): any two-card
    // comparison draws ONE JADE AND ONE GARNET so the gap lands pre-verbally
    // — the film's own up/down law applied to the thesis pair (97 vs 17
    // shipped as jade-on-jade; the comparison read only through the
    // numerals). Benchmark: The Plain Bagel — comparison pairs are
    // colour-opposed so the gap reads before the narration names it.
    const pairTone: Tone = bars.length === 2 ? (i === 0 ? 'up' : 'down') : (b.tone ?? 'neutral');
    const tn = TONE(b.tone === 'gold' ? 'gold' : pairTone);
    ctx.save();
    ctx.globalAlpha = a;
    // U-5 (fix-run 2026-12 — THE CARD FLIPS ONTO THE EASEL): the thesis
    // pair's second card lands as a FLIP — scaleX eases -0.25 → 1 on the
    // easeSettle overshoot (a card turned face-up and slapped down on the
    // easel) instead of the shared slide-up. The reveal card now MOVES like
    // the object it is; the touch window's contact (below) lands on a
    // card that physically arrived. Fires once per run on the card's own
    // named slot (sceneT-keyed) — scrub-safe, never re-flickers.
    const flipRaw = clamp01((g.sceneT - 380 - i * 480) / 560);
    const flipSx = i === 1 && bars.length === 2 ? -0.25 + 1.25 * easeSettle(flipRaw) : 1;
    if (i === 1 && bars.length === 2) {
      ctx.translate(bx + barW / 2, by + 165);
      ctx.scale(Math.max(0.12, flipSx), 1);
      ctx.translate(-(bx + barW / 2), -(by + 165));
    } else {
      ctx.translate(0, (1 - a) * 30);
    }
    // the hero card
    card(ctx, bx, by, barW, 330, { r: 20, glow: rgba(tn.main, 0.10) });
    // the pair's tone lintel — the same device the paired verdict cards draw
    ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.85);
    roundRect(ctx, bx, by, barW, 7, 3);
    ctx.fill();
    // the number — the pair's opposed vivid.
    // MG-1 (visual review 2026-12 — THE DATA PERFORMS): the pair's 8.2s
    // hold measured zero count-up and zero bar-grow between sampled frames
    // — "the data never performs" on the film's thesis scene. The numerals
    // now COUNT to their value over 1.05s as each card lands (pure function
    // of sceneT — scrub-safe), and a value bar under the numeral block
    // GROWS to the number's own share (the jade/garnet pair made
    // proportional, not just opposed).
    const countM = b.big.match(/^(\d+)(%.*)?$/);
    let bigText = b.big;
    if (countM) {
      const target = Number(countM[1]);
      // MG-1 (review round): the count rides a 2.2s clock — the data performs through the beat's opening hold instead of finishing before it.
      const grow = easeOutCubic(clamp01((g.sceneT - 480 - i * 480) / 2200));
      bigText = `${Math.round(target * grow)}${countM[2] ?? ''}`;
    }
    setFont(ctx, 132, 800, FONT_DISPLAY);
    ctx.fillStyle = b.tone === 'gold' ? PALETTE.goldDisplay : (tn.vivid ?? tn.main);
    ctx.textAlign = 'left';
    ctx.fillText(bigText, bx + 36, by + 150);
    // the value bar — the number's own share, grown to scale
    if (countM) {
      const trackW = barW - 76;
      const grow = easeOutCubic(clamp01((g.sceneT - 560 - i * 480) / 2600));
      const fillW = trackW * Math.min(1, Number(countM[1]) / 100) * grow;
      ctx.fillStyle = rgba(PALETTE.shadow, 0.5);
      roundRect(ctx, bx + 38, by + 172, trackW, 9, 4.5);
      ctx.fill();
      ctx.fillStyle = tn.vivid ?? tn.main;
      if (fillW > 2) {
        roundRect(ctx, bx + 38, by + 172, fillW, 9, 4.5);
        ctx.fill();
      }
    }
    // the label + note
    setFont(ctx, 31, 600, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, b.label, barW - 72, 31, 600).slice(0, 3).forEach((ln, li) => {
      ctx.fillText(ln, bx + 38, by + 214 + li * 40);
    });
    if (b.note) {
      // P9 (visual audit — FEED LEGIBILITY FLOOR): the card's trust note
      // rides 28px — readable at the 320 twin.
      setFont(ctx, 28, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      ctx.fillText(b.note, bx + 38, by + 298);
    }
    ctx.restore();
    registerRect(`gap-${i}`, bx, by, barW, 330);
    if (a > 0.9 && i === 0) impactRing(ctx, bx + barW / 2, by + 140, g.t, 380 + i * 480, 170, 1, PALETTE.gold);
  });
  registerHeroObject(String(s.sceneKey ?? 'gap'), 'gap-bars', barW * 2 + W * 0.08, 330, W, H);
  // U6 (visual review 2026-12 — THE 14-SECOND LAW): the hold-event scheduler
  // generalizes here — the 97/17 pair held ~16s with only captions changing
  // (AN-2's second-longest cold-open hold). One narrated sweep per sentence:
  // the active card's numeral band re-inks (a wash + rule) so the hold
  // carries a visible state change.
  if (bars.length) {
    const gapEv = holdEventSent(String(s.sceneKey ?? 'gap'), g.sentenceId, g.sentenceT, bars.length, g.sceneT);
    if (gapEv && g.sceneT > 2600) {
      const ex = 110 + holdRow(gapEv, 0) * (barW + W * 0.08);
      ctx.save();
      ctx.globalAlpha = gapEv.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.20);
      roundRect(ctx, ex - 8, H * 0.255 - 6, barW + 16, 342, 14);
      ctx.fill();
      ctx.restore();
      goldRule(ctx, ex, H * 0.255 + 336, barW * easeOutCubic(gapEv.p), gapEv.p, { h: 3 });
    }
  }
  // U-6 (Market-Standard Visual Audit — THE THESIS GETS ITS PRESENTER):
  // gapBars frames the whole film's premise (the 97/17 pair — the
  // thumbnail-grade moment) and ran figure-free. The cameo system already
  // exists; this is one call plus a clearance target aimed at the CONTENT:
  // the anchor sits on the 97% card's numeral block, so the arm reads as
  // 'presenting the number', not 'waving near a sign'. The presenting arm
  // crosses the 17% card's right margin corridor BY DESIGN (the A5 92%
  // reach clamp parks the fingertip at the designed clearance band, the
  // audit's S6 verified the staging clean) — declared so the torso band's
  // reach zone doesn't re-flag the presenting verb.
  if (bars.length) {
    presenterCameo(g, W * 0.86, SUITE_STAGE, FIGURE_SCALE.cameo,
      { x: 110 + barW * 0.5, y: H * 0.255, w: barW, h: 330,      // the 97% card
        anchor: { x: 110 + barW * 0.5 + 60, y: H * 0.255 + 150 } });   // the numeral
    const gx1 = 110 + barW + W * 0.08;
    declareHostContact(`card@${Math.round(gx1)},${Math.round(H * 0.255)}`, 'gap-1');
  }
  // the connecting verdict — the "both true" line between the cards
  // (drawn AFTER the cameo so the figure envelope bounds it)
  // U2: moved from H*0.695/0.72 into the shared band above the caption zone.
  // P9 (visual audit — FEED LEGIBILITY FLOOR): the verdict is the frame's
  // one reading line between the two heroes — 34 → 38 so the italic line
  // carries at the 320 twin — with the bandNote clamp law (the block's
  // center clamps short of the cameo's registered envelope, >= 40px of
  // air): at 38px the wider line would otherwise run into the figure.
  const verdict = s.verdict as string | undefined;
  if (verdict) {
    const a = easeOutCubic(clamp01((g.sceneT - 1400) / 600));
    if (a > 0) {
      let figLeft = Infinity;
      for (const r of guardRects()) {
        if (!r.id.startsWith('hostBody')) continue;
        if (r.x < figLeft) figLeft = r.x;
      }
      setFont(ctx, 38, 600, FONT_DISPLAY);
      const vw = ctx.measureText(verdict).width;
      let vcx = W / 2;
      if (figLeft < Infinity) {
        const capped = figLeft - 40 - vw / 2;
        if (capped < vcx) vcx = Math.max(200 + vw / 2, capped);
      }
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.textAlign = 'center';
      ctx.fillText(verdict, vcx, 696);
      goldRule(ctx, vcx - 190, 720, 380, a, { h: 3 });
      ctx.restore();
      registerRect('gap-verdict', vcx - vw / 2 - 8, 696 - 38, vw + 16, 48);
    }
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 03 · THE COST STACK — five layers, billed to embedded (costStack)
// ═════════════════════════════════════════════════════════════════════════════
export function costStack(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.88 });
  titleRow(g, (s.title as string) ?? 'The five layers', { kicker: 'ask for them separately', source: s.source as string });

  // S1 (Market-Standard Visual Audit): the rows narrow to the editorial
  // column so the presenter can STAND INSIDE the frame beside them — the
  // old W-170 edge anchor parked him in the doorway of his own film.
  const layers = (s.layers as Array<{ label: string; sub: string; tone?: Tone }>) ?? [];
  // U5a: `prevLayers` (from the script) says how many rows the RUN already
  // showed before this beat — those persist on the scene clock; this beat's
  // new rows land one per SENTENCE (narration-locked, deterministic).
  const prevLayers = (s.prevLayers as number | undefined) ?? Math.max(0, layers.length - 1);
  const sentIdx = g.sentenceId ? Number(g.sentenceId.split('-')[2]) || 0 : 0;
  const x = 150;
  // QA-1 occupancy (fix-run 2026-12): the stack registered 845×430 = 17.5%
  // against the 18% data-hero floor. The editorial column widens one step
  // (W*0.44 -> 0.456): the rows own 18.4% at the same row height, the
  // presenter's seat and the KEEP SEPARATE card keep their air.
  const w = W * 0.456;
  // U2: rows clamp so five layers clear the caption band's 40px clearance
  // law at the certified camera worst case (design end ≤ 700).
  const rowH = Math.min(74, (H * 0.40) / Math.max(1, layers.length));
  const y0 = H * 0.235;
  // R-4 (market-standard visual audit — THE HOLD-EVENT SCHEDULER, fixes
  // B-1): the 28.1s two-beat c2-stack run was the film's second-longest
  // single-framing family with only the note card as novelty. One clock
  // now fires a row-level event every 5.2s on the stack.
  const stackEv = holdEventSent(String(s.sceneKey ?? 'stack'), g.sentenceId, g.sentenceT, layers.length, g.sceneT); // VFX-U3: narration-keyed (R1/AN-02)
  // B-6: the run's container rides the per-sceneKey entrance rotation.
  const stackEnt = entranceMove(String(s.sceneKey ?? 'stack'), g.sceneT, 620, 44);
  // UPG-4 (Premium Visual Review 2026-12 — THE PANEL ANSWERS THE HAND):
  // during the cameo's TOUCH window the whole ledger panel micro-tilts 1°
  // toward the hand (the report's worked example: pivot at the panel's
  // bottom centre, 0.017 rad) — the touch has physical consequence.
  const touchTilt = touchWindowP(g) * 0.017;
  const panelPivotX = x + w / 2, panelPivotY = stackEnt.dy + y0 + layers.length * (rowH + 12);
  ctx.save();
  if (touchTilt > 0) {
    ctx.translate(panelPivotX, panelPivotY);
    ctx.rotate(touchTilt);
    ctx.translate(-panelPivotX, -panelPivotY);
  }
  layers.forEach((l, i) => {
    let a: number;
    if (i < prevLayers) {
      a = clamp01(g.sceneT / 320);
    } else {
      const slot = i - prevLayers;
      // CM-2: ledger rows arrive on the SETTLE personality (overshoot that
      // settles — the pen lands), not the shared easeOutCubic.
      a = sentIdx > slot ? 1 : sentIdx === slot ? easeSettle(clamp01((g.sentenceT ?? 0) / 500)) : 0;
    }
    const tone: Tone = l.tone ?? (i === layers.length - 1 ? 'gold' : 'neutral');
    ledgerRow(g, x, stackEnt.dy + y0 + i * (rowH + 12), w, rowH, l.label, String(i + 1).padStart(2, '0'), tone, a, { sub: l.sub });
  });
  // R-4: the scheduler's row event — a gold wash or a rule sweep, a REAL
  // row state the eye parses.
  if (stackEv && stackEv.kind === 'rowHighlight') {
    const ey = stackEnt.dy + y0 + stackEv.row * (rowH + 12);
    ctx.save();
    ctx.globalAlpha = stackEv.p * 0.5;
    ctx.fillStyle = rgba(PALETTE.gold, 0.18);
    roundRect(ctx, x - 10, ey - 6, w + 20, rowH + 12, 10);
    ctx.fill();
    ctx.restore();
  } else if (stackEv && stackEv.kind === 'ruleSweep') {
    const ey = stackEnt.dy + y0 + stackEv.row * (rowH + 12);
    ctx.save();
    ctx.globalAlpha = stackEv.p * 0.5;
    ctx.fillStyle = rgba(PALETTE.gold, 0.42);
    roundRect(ctx, x - 10, ey - 6, w + 20, rowH + 12, 10);
    ctx.fill();
    ctx.restore();
    goldRule(ctx, x, ey + rowH + 3, w * easeOutCubic(stackEv.p), stackEv.p, { h: 3 });
  } else if (stackEv && stackEv.kind === 'numeralGlint') {
    const ey = stackEnt.dy + y0 + stackEv.row * (rowH + 12);
    ctx.save();
    ctx.globalAlpha = stackEv.p * 0.5;
    ctx.fillStyle = rgba(PALETTE.gold, 0.42);
    roundRect(ctx, x - 10, ey - 6, w + 20, rowH + 12, 10);
    ctx.fill();
    ctx.restore();
  }
  // AN-1 (Premium Visual Review 2026-12 — THE COMPLETE-PANEL TAIL): after
  // the last row lands, the finished stack rests for the beat's tail. The
  // tail pulse sweeps one champagne highlight down the rows so the tail
  // keeps a visible event per second.
  {
    const newRows = Math.max(0, layers.length - prevLayers);
    const buildDone = sentIdx >= newRows - 1 && (sentIdx > newRows - 1 || (g.sentenceT ?? 0) > 520);
    buildTailPulse(g, x, stackEnt.dy + y0, w, rowH, layers.length, 12, buildDone);
  }
  ctx.restore();   // UPG-4 tilt scope
  const stackH = layers.length * (rowH + 12);
  registerHeroObject(String(s.sceneKey ?? 'stack'), 'cost-stack', w, stackH, W, H);
  const rowsRect = { x, y: y0, w, h: stackH };
  // U3 (BP-2 — THE ANCHORING PROP): the ledger console — the rows stand ON
  // a low console with a champagne rail instead of floating in the room.
  drawConsoleRail(ctx, x, stackEnt.dy + y0 + stackH + 4, w);
  // the side rule: recurring vs one-off — re-homed to the annotation column
  // above the presenter (the old x+w+70 slot is the presenter's own stage
  // now), entering ONCE on the run clock.
  const note = s.note as string | undefined;
  if (note) {
    const a = easeOutCubic(clamp01((g.sceneT - 1500) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      // CP-1 (Premium Visual Review 2026-12 — THE CARD INSIDE THE FRAME):
      // the keep-separate card's right edge overhung the 1920px frame by
      // ≈10px during the camera drift (58 measured 'edge' violations at
      // frames 4372-4430 — the guard caught it, the film still muxed). The
      // card's design anchor moves left 52px so the certified camera worst
      // case keeps the card's right edge ≥ 24px inside the frame. The
      // satchel slot below follows the card's left edge.
      const nx = W * 0.628;
      const ny = 150;
      // the card grows to hold three 32px lines at the guard's own 14px
      // card-pad law (3-line body budget = 116px + kicker 100 + pad)
      card(ctx, nx, ny, W * 0.224, 216, { r: 16, glow: rgba(PALETTE.gold, 0.1) });
      kickText(ctx, 'KEEP SEPARATE', nx + 28, ny + 56, { size: 28, fill: PALETTE.goldInk, spacing: 4 });
      // D1 (Counsellor fix pack): the note was 25px — below the film's own
      // readability line. 27px, three lines max, same card.
      // P9 (visual audit — FEED LEGIBILITY FLOOR): 27 → 30 — the callout's
      // body survives the 320 twin.
      // the independent panel's re-review: 30px still blurred at the 320
      // twin — 32/700 with the line clock re-keyed.
      // U5 (visual review 2026-12): the size rides feedTypeFloor — the
      // side-card floor the review prescribes, never below the floor.
      const noteSize = Math.max(32, feedTypeFloor(g.W, 'sideCard'));
      setFont(ctx, noteSize, 700, FONT_UI);
      ctx.fillStyle = PALETTE.inkSoft;
      const noteLines = wrapText(ctx, note, W * 0.224 - 60, noteSize, 700).slice(0, 3);
      noteLines.forEach((ln, li) => {
        ctx.fillText(ln, nx + 28, ny + 100 + li * 40);
      });
      // MG-1: the side-card body joins the squint sweep's registry — the
      // rect wraps the DRAWN ink (baselines at ny+100 + li*40) so the
      // guard's card-pad law still reads the real footprint.
      registerText('stack-note-body', nx + 28, ny + 100 - Math.round(noteSize * 0.78),
        W * 0.224 - 60, (noteLines.length - 1) * 40 + Math.round(noteSize * 1.12));
      ctx.restore();
      registerRect('stack-note', nx, ny, W * 0.224, 216);
    }
  }
  // S2 + U3c: the presenter stands at his column's edge and points at the
  // ROW THE NARRATION IS ON — the newest layer of the beat (the audit's
  // "at the stack, not the layer" conviction), blending between rows over
  // ~450ms with the shared spring so the arm sweeps instead of teleporting.
  // U1 (visual review 2026-12 — THE LEDGER PRESS): the target now locks to
  // the row the CURRENT sentence lands (prevLayers + sentence index) and,
  // after the build completes, follows the hold-event scheduler's row — the
  // arm advances WITH the narration for the whole run, and the landing
  // sentence PRESSES (fist) instead of hovering a fingertip.
  {
    const newRows = Math.max(0, layers.length - prevLayers);
    const landRow = prevLayers + Math.max(0, sentIdx - 1); // the row the last finished sentence landed
    const followRow = holdRow(stackEv, layers.length - 1);
    const rowIdx = sentIdx > 0 && sentIdx <= newRows
      ? Math.min(layers.length - 1, landRow)
      : Math.min(layers.length - 1, followRow);
    const targetRow = { x, y: y0 + rowIdx * (rowH + 12), w, h: rowH };
    const prevIdx = Math.max(0, rowIdx - 1);
    const prevRow = rowIdx > 0 ? { x, y: y0 + prevIdx * (rowH + 12), w, h: rowH } : null;
    const pt = pointBlend(targetRow, prevRow, g.beatT);
    const pressHand = sentIdx > 0 && sentIdx <= newRows ? 'fist' as const : undefined;
    // B-1 (visual review 2026-12 — THE SEAT THE GUARD NOW SEES): the
    // presenter's seat sat INSIDE the side card's x-range — his dome
    // band overlapped the KEEP-SEPARATE card and its body text (the
    // guard could not see it before auditHost declared its body). The
    // seat clamps right of the annotation card: envelope + 120px of air.
    auditHost(g, Math.max(x + w + 205, W * 0.628 + W * 0.224 + 120), 'pointR', SUITE_STAGE, FIGURE_SCALE.cameo, {
      look: -0.85,
      pointAt: { ...pt, hand: pressHand ?? 'point', strength: 1 },
      dataRect: rowsRect,
    });
  }
  // U-10: the satchel-open ritual — the chapter's first data beat: the flap
  // opens at the figure's side. BP-1 (fix-run 2026-12 — ONE FOCAL POINT):
  // the mini K-chart easel that used to rise into the slot under the KEEP
  // SEPARATE plate was this scene's FOURTH focal point (rows + note card +
  // easel + figure) — the film's own one-focal-point law convicted it in
  // the review (BP-1). The bag stays (costume); the easel retires; the
  // scene reads rows ← figure ← note card, one lead.
  satchelRitual(g, x + w + 205 + 118, SUITE_STAGE - 4, W * 0.628 + 40, 400, W * 0.224 * 0.52, { chart: false });
}

// ═════════════════════════════════════════════════════════════════════════════
// 04 · THE CASE FILE — Wells Fargo SEC matter (caseFile)
// ═════════════════════════════════════════════════════════════════════════════
export function caseFile(g: SceneCtx): void {
  const ctx = ctxOf(g);
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  const bottom = titleRow(g, (s.title as string) ?? 'The billing-control failure', { kicker: 'case file · SEC 2023-159', source: s.source as string });

  // the folder — one wide glass dossier with three stat compartments
  const fx = 130;
  const fy = bottom + 30;
  const fw = W * 0.60;
  const fh = 330;
  // U-5 (Market-Standard Visual Audit — ENTRANCE FILL DISCIPLINE): the
  // container led its content by ~700ms — a full-width card sitting EMPTY
  // reads as 'loading', not ceremony. The chips now lead at 120ms with a
  // 220ms stagger and the container's alpha FOLLOWS the first chip (never
  // visible empty); the hero value lands within 300ms of the cut.
  const stats = (s.stats as Array<{ big: string; label: string; tone?: Tone }>) ?? [];
  // CM-2: the dossier's compartments arrive on the DRIFT personality (a
  // long slow rise — the page turns), not the shared easeOutCubic.
  const chipA = stats.map((_, i) => easeDrift(clamp01((g.sceneT - 120 - i * 220) / 420)));
  const rise = Math.max(...chipA.map((c) => c), 0) * 0.9;   // container = f(content)
  ctx.save();
  ctx.globalAlpha = rise;
  ctx.translate(0, (1 - rise) * 30);
  card(ctx, fx, fy, fw, fh, { r: 20, glow: rgba(PALETTE.down, 0.12) });
  const cw2 = (fw - 90) / Math.max(1, stats.length);
  stats.forEach((st, i) => {
    const a = chipA[i];
    if (a <= 0) return;
    const sx = fx + 30 + i * cw2;
    ctx.save();
    ctx.globalAlpha = a;
    const tn = TONE(st.tone ?? 'down');
    setFont(ctx, 64, 800, FONT_DISPLAY);
    // AR-2 (Premium Visual Review 2026-12 — THE VALUE HIERARCHY): the
    // overcharge numerals were garnet-on-garnet — the scene's whole point
    // is a warning, and the warning's numbers were the quietest values on
    // screen ("only ~$40M pops at a glance"). The 'down' numerals draw in
    // the ivory ink register (the loudest value on the card) and the
    // compartment's rule carries the garnet semantics instead. The pair is
    // checked against the style system's own contrast law (UPG-6a).
    const numeralCol = (st.tone ?? 'down') === 'down' ? PALETTE.ink : (tn.vivid ?? tn.main);
    assertContrast(numeralCol, '#142437', TOKENS.contrast.minTextVsPanel);
    ctx.fillStyle = numeralCol;
    ctx.fillText(st.big, sx + 8, fy + 140);
    if ((st.tone ?? 'down') === 'down') {
      goldRule(ctx, sx + 10, fy + 168, 70, a, { h: 3, color: tn.vivid ?? tn.main });
    } else {
      goldRule(ctx, sx + 10, fy + 168, 70, a, { h: 3 });
    }
    setFont(ctx, 26, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    wrapText(ctx, st.label, cw2 - 46, 26, 600).slice(0, 3).forEach((ln, li) => {
      ctx.fillText(ln, sx + 10, fy + 208 + li * 30);
    });
    ctx.restore();
  });
  // the folder tab
  ctx.fillStyle = rgba(PALETTE.gold, 0.85);
  roundRect(ctx, fx + 26, fy - 16, 190, 34, 8);
  ctx.fill();
  setFont(ctx, 26, 800, FONT_UI);
  ctx.fillStyle = '#101B28';
  ctx.fillText('RECONCILE: PROMISED → CHARGED', fx + 40, fy + 8);
  ctx.restore();
  registerRect('case-folder', fx, fy, fw, fh);
  registerHeroObject(String(s.sceneKey ?? 'case'), 'case-file', fw, fh, W, H);
  // U-03: the presenter walks INTO the case file — cameo beside the folder,
  // arm aimed at the dossier (the 'person at the whiteboard' contract).
  presenterCameo(g, fx + fw + 268, SUITE_STAGE, FIGURE_SCALE.cameo, { x: fx, y: fy, w: fw, h: fh });
  // U6 (visual review 2026-12 — THE 14-SECOND LAW): the case file held one
  // framing for 20.5s (AN-1's third-longest run). One narrated event per
  // sentence: the hold-event scheduler's stat compartment re-inks (wash +
  // rule) — the dossier reads as a guided inspection, not a still page.
  if (stats.length) {
    const cfEv = holdEventSent(String(s.sceneKey ?? 'case'), g.sentenceId, g.sentenceT, stats.length, g.sceneT);
    if (cfEv && g.sceneT > 2600) {
      const cwE = (fw - 90) / Math.max(1, stats.length);
      const ex = fx + 30 + holdRow(cfEv, 0) * cwE;
      ctx.save();
      ctx.globalAlpha = cfEv.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.20);
      roundRect(ctx, ex - 6, fy + 16, cwE - 12, fh - 40, 10);
      ctx.fill();
      ctx.restore();
      goldRule(ctx, ex, fy + fh - 24, (cwE - 40) * easeOutCubic(cfEv.p), cfEv.p, { h: 3 });
    }
  }

  // the lesson line — U2: in the shared band above the caption zone (was
  // fy+fh+92/138, tight against the pill's reach)
  // S16 (Market-Standard Visual Audit — PULL-LINE CLEARANCE): the serif
  // pull-line's wrapped tail ended within ~30px of the guide's feet. The
  // band bounds short of the cameo's left extent (>= 40px of air).
  const lesson = s.lesson as string | undefined;
  if (lesson) {
    bandNote(g, lesson, { at: 1600, size: 34, display: true, maxW: W * 0.515, fill: PALETTE.ink, weight: 600 });
  }
}

function ctxOf(g: SceneCtx): CanvasRenderingContext2D {
  return g.ctx;
}

// ── U-10 (Market-Standard Visual Audit): ONE SIGNATURE RITUAL — THE
// SATCHEL OPENS ───────────────────────────────────────────────────────────────
// The film owns a satchel walk-in, but the prop is decorative. The data
// chapters gain one recurring 3-second ritual: at the chapter's first data
// beat the Counsellor's satchel flap OPENS and the chapter's K-chart rises
// out of the bag into the scene's hero slot. The walk-in already passes the
// satchel prop; the open is one prop-ledger entry and this two-phase draw.
// Deterministic in (sceneKey, sceneT); the ledger governs where it fires.

/** The satchel at rest beside the figure; the flap rotates up by openP. */
function drawSatchelFlap(
  ctx: CanvasRenderingContext2D,
  bagX: number, bagY: number, scale: number, openP: number, t: number
): void {
  const s = 1.05 * scale;
  ctx.save();
  ctx.translate(bagX, bagY);
  // B-05 (Market-Standard Visual Audit — THE SATCHEL IS A PROP, NOT A
  // SHADOW): the rest bag drew in the jacket's own navy (#16273C) on a navy
  // room — at feed scale it read as "a dark blob with a gold clasp", a
  // shadow beside the figure. The bag now draws in the walk-in satchel's
  // own ivory/leather family with the ink outline (one prop language across
  // both draws) — the object separates from the room at every scale.
  ctx.fillStyle = '#F6F1E3';
  roundRect(ctx, -26 * s, -34 * s, 52 * s, 34 * s, 6 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,18,28,0.85)';
  ctx.lineWidth = 2.6;
  roundRect(ctx, -26 * s, -34 * s, 52 * s, 34 * s, 6 * s);
  ctx.stroke();
  // the flap — rotates up around the bag's top hinge as openP runs 0..1
  ctx.save();
  ctx.translate(0, -34 * s);
  ctx.rotate(-openP * 1.35);
  ctx.fillStyle = '#EFE7D2';
  roundRect(ctx, -26 * s, -14 * s, 52 * s, 14 * s, 5 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10,18,28,0.6)';
  roundRect(ctx, -26 * s, -14 * s, 52 * s, 14 * s, 5 * s);
  ctx.stroke();
  ctx.restore();
  // the gold buckle — the closure the walk-in bag ships, always on
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, -4.5 * s, -36 * s, 9 * s, 8 * s, 2 * s);
  ctx.fill();
  // the clasp glint when the flap clears
  if (openP > 0.55) {
    const g2 = (openP - 0.55) / 0.45;
    ctx.fillStyle = `rgba(232,196,128,${(0.9 * g2).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, -36 * s, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  void t;
}

/** The chapter's K-chart, rising from the bag toward the scene's slot. */
function drawMiniChart(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, p: number
): void {
  if (p <= 0.02) return;
  const h = w * 0.62;
  const a = clamp01(p * 1.4);
  const rise = (1 - p) * 60;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(0, rise);
  // the glass plate
  ctx.fillStyle = 'rgba(22,39,60,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201,166,107,0.7)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  // the K — an up line with one drawdown (the chapter's own shape)
  const pts: Array<[number, number]> = [
    [0.10, 0.72], [0.30, 0.50], [0.46, 0.62], [0.68, 0.30], [0.90, 0.18],
  ];
  ctx.strokeStyle = 'rgba(232,196,128,0.95)';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([px2, py2], i) => {
    const qx = x + 10 + (w - 20) * px2;
    const qy = y + 10 + (h - 20) * py2;
    if (i === 0) ctx.moveTo(qx, qy); else ctx.lineTo(qx, qy);
  });
  ctx.stroke();
  // the last point's dot
  ctx.fillStyle = '#E8C480';
  ctx.beginPath();
  ctx.arc(x + 10 + (w - 20) * 0.90, y + 10 + (h - 20) * 0.18, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The ritual, ledger-governed: flap opens, chart rises into the slot.
 *  BP-1 (fix-run 2026-12): `chart: false` renders the satchel flap only —
 *  the COST-STACK scene keeps its bag (costume) but not the mini K easel
 *  (a fourth focal point the film's one-focal-point law convicts). The
 *  chart registers a collision rect, never a HERO object — a 118-224px
 *  prop is not the beat's hero and can never own the 18% hero floor. */
function satchelRitual(
  g: SceneCtx,
  bagX: number, bagY: number,
  slotX: number, slotY: number, slotW: number,
  opts: { chart?: boolean } = {},
): void {
  const s = g.s;
  const satchel = resolveProp(String(s.sceneKey ?? ''), 'satchel', s.satchel === true);
  if (!satchel) return;
  const openP = easeOutCubic(clamp01((g.sceneT - 400) / 700));
  if (openP <= 0) return;
  const ctx = g.ctx;
  // the chart travels from the bag's mouth UP into the scene's hero slot
  const chartY = bagY - 60 + ((slotY + 90) - (bagY - 60)) * Math.min(1, openP * 1.15);
  drawSatchelFlap(ctx, bagX, bagY, FIGURE_SCALE.cameo, openP, g.t);
  if (opts.chart !== false) {
    drawMiniChart(ctx, slotX, chartY - 90, slotW, openP);
    if (openP > 0.6) {
      registerRect('satchel-chart', slotX, chartY - 90, slotW, slotW * 0.62);
      // QA-1 (fix-run 2026-12): the chart rises out of the FIGURE'S OWN
      // satchel — his body brushing it in the walk transit is contact by
      // design (the prop is his), declared so the host-vs-content pass
      // stops reading the figure's own bag as an occluded card.
      declareHostContact('satchel-chart');
    }
  }
  if (openP > 0.05) notePropDraw('satchel');
}

/**
 * U2 (Counsellor fix pack — THE BOTTOM-NOTE BAND): every scene's ask /
 * verdict / note lands in ONE shared band ABOVE the caption zone the pill
 * owns — two lines max, bottom baseline 756, cleared of the band at
 * CAPTION_ZONE_TOP − 28 = 772 with margin. The convicted placements sat at
 * H*0.72–0.83 (777–896), inside the pill's reach. Registered so the
 * caption-zone guard rule sees it. Deterministic; entry keyed per scene.
 */
function bandNote(
  g: SceneCtx,
  text: string,
  opts: { at?: number; size?: number; display?: boolean; maxW?: number; fill?: string; weight?: 400 | 500 | 600 | 700 } = {}
): void {
  const a = easeOutCubic(clamp01((g.sceneT - (opts.at ?? 1600)) / 600));
  if (a <= 0) return;
  const ctx = g.ctx;
  // P9 (visual audit — FEED LEGIBILITY FLOOR): the shared band note is a
  // data-scene reading line — the default rises 27 → 30 so the caveat
  // survives the 320px feed twin (the 26/27px floor was 1080p-only).
  const size = opts.size ?? 30;
  const lineH = Math.round(size * 1.36);
  const maxW = opts.maxW ?? g.W * 0.68;
  const font = opts.display ? FONT_DISPLAY : FONT_UI;
  // P9/F8 (visual audit — THE BOUND THAT ACTUALLY BOUNDS): the S16 fix
  // wrapped the text but still CENTERED the block at W/2, so a note could
  // run under the frame's figure column. The block now fits the space the
  // figure leaves: the tightest registered hostBody envelope's left extent
  // bounds BOTH the wrap width (the note re-wraps narrower when the figure
  // stands close) and the center (>= 40px of air to the envelope edge).
  // The cameo draws BEFORE the note in every band-note scene, so the
  // registry is live here. The band note is the U2 SHARED BAND — the
  // figure standing beside it is the designed staging (the note-vs-figure
  // air law is enforced HERE, inside the drawer) — declared so the guard's
  // ±149px walking-band envelope doesn't re-flag the designed proximity.
  let figLeft = Infinity;
  for (const r of guardRects()) {
    if (!r.id.startsWith('hostBody')) continue;
    if (r.x < figLeft) figLeft = r.x;
  }
  const effMaxW = figLeft < Infinity ? Math.max(320, Math.min(maxW, figLeft - 40 - 200)) : maxW;
  const lines = wrapText(ctx, text, effMaxW, size, opts.weight ?? 500).slice(0, 2);
  if (!lines.length) return;
  const tw = Math.max(...lines.map((ln) => ctx.measureText(ln).width));
  // U2: the band's bottom clears the repo's own 40px caption-clearance law
  // at the certified camera worst case (reframe scale 1.12 + drift) — the
  // raw design floor is the pill band minus camera growth.
  const bottomBase = 696;
  const y0 = bottomBase - (lines.length - 1) * lineH;
  let cx = g.W / 2;
  if (figLeft < Infinity) {
    const capped = figLeft - 40 - tw / 2;
    if (capped < cx) cx = Math.max(200 + tw / 2, capped);
  }
  declareHostContact('band-note');
  ctx.save();
  ctx.globalAlpha = a;
  setFont(ctx, size, opts.weight ?? 500, font);
  // AR-3 (visual review 2026-12 — THE SQUINT MICROCOPY): the band note
  // shipped inkFaint (mid-grey) on the mid-blue rooms — legible at 1080p,
  // gone at feed. The note lifts one value step (ink at 0.85) and 600
  // weight: the honest-labeling discipline survives the compression.
  ctx.fillStyle = opts.fill ?? rgba(PALETTE.ink, 0.85);
  ctx.textAlign = 'center';
  lines.forEach((ln, li) => {
    ctx.fillText(ln, cx, y0 + li * lineH);
  });
  ctx.restore();
  setFont(ctx, size, opts.weight ?? 500, font);
  // MG-1 companion: the band note's block joins the squint sweep's registry
  // (the gate reads registered CAMERA-space TEXT rects — the note was
  // invisible to it, which is exactly how the mush certified).
  registerText('band-note-text', cx - tw / 2 - 8, y0 - size, tw + 16, (lines.length - 1) * lineH + size + 10);
  registerRect('band-note', cx - tw / 2 - 8, y0 - size, tw + 16, (lines.length - 1) * lineH + size + 10);
}

/**
 * U3c (Counsellor fix pack — THE TARGET BLEND): narration-tracked pointing
 * needs the arm to POP between items without teleporting. Blends the
 * previous item's center into the current one over ~450ms with the same
 * closed-form spring the gestures use (springTo) — a pure function of the
 * slot-local time, so scrub-determinism holds. Pass prev=null on first slot.
 */
function pointBlend(
  cur: { x: number; y: number; w: number; h: number },
  prev: { x: number; y: number; w: number; h: number } | null,
  localT: number
): { x: number; y: number; w: number; h: number } {
  if (!prev || localT >= 450) return cur;
  const k = clamp01(springTo(0, 1, localT, 170, 21));
  return {
    x: prev.x + (cur.x - prev.x) * k,
    y: prev.y + (cur.y - prev.y) * k,
    w: prev.w + (cur.w - prev.w) * k,
    h: prev.h + (cur.h - prev.h) * k,
  };
}

// ═════════════════════════════════════════════════════════════════════════════
// 05 · THE AUDIT SPINE — the five tests, one standing agenda (auditSpine)
// ═════════════════════════════════════════════════════════════════════════════
export function auditSpine(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.86, bokeh: 0.5 });
  titleRow(g, (s.title as string) ?? 'The five tests', { kicker: 'the audit spine' });

  const tests = (s.tests as Array<{ n: string; label: string; sub?: string }>) ?? [];
  const focus = (s.focus as number) ?? -1;
  // U2 (Counsellor fix pack): the spine's five rows ended at ~823 — row 05
  // shipped UNDER the caption pill. The block clamps so the fifth row's
  // bottom edge clears the caption band's clearance law at the certified
  // camera worst case (design end ≤ 700).
  const y0 = H * 0.27;
  // S1: the spine narrows to its editorial column — the presenter stands
  // INSIDE the frame at the column's edge (the old W-175 anchor clipped him).
  // QA-1 occupancy (fix-run 2026-12): the spine registered 845×420 = 17.1%
  // against the 18% data-hero floor. The column widens one step
  // (W*0.44 -> 0.465): the five-test rows own 18.1% at the same row height.
  const colW = W * 0.465;
  const rowH = Math.min(72, (H * 0.46) / Math.max(1, tests.length));
  tests.forEach((t, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 300 - i * 260) / 500));
    if (a <= 0) return;
    const active = i === focus - 1;
    const x = 130;
    const w = colW;
    const y = y0 + i * (rowH + 12);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 22);
    // the row — the active test lights up in champagne
    ctx.fillStyle = active ? rgba(PALETTE.goldWash, 0.92) : rgba(PALETTE.card, 0.7);
    roundRect(ctx, x, y, w, rowH, 12);
    ctx.fill();
    ctx.strokeStyle = active ? rgba(PALETTE.gold, 0.9) : rgba(PALETTE.cardBorder, 0.7);
    ctx.lineWidth = active ? 2 : 1.2;
    roundRect(ctx, x, y, w, rowH, 12);
    ctx.stroke();
    // the numeral
    setFont(ctx, 44, 700, FONT_DISPLAY);
    ctx.fillStyle = active ? PALETTE.goldDisplay : rgba(PALETTE.gold, 0.75);
    ctx.fillText(t.n, x + 26, y + rowH / 2 + 16);
    // the label
    setFont(ctx, 33, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(t.label, x + 108, y + rowH / 2 + (t.sub ? -6 : 2), w - 260);
    if (t.sub) {
      // D1 + U-04: the spine's sub-line rides the 26px floor.
      setFont(ctx, 26, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      ctx.fillText(t.sub, x + 108, y + rowH / 2 + 24);
    }
    ctx.restore();
    registerRect(`spine-${i}`, x, y, w, rowH);
  });
  registerHeroObject(String(s.sceneKey ?? 'spine'), 'audit-spine', colW, tests.length * (rowH + 12), W, H);
  const spineRect = { x: 130, y: y0, w: colW, h: tests.length * (rowH + 12) };
  // the decision brief chip — the spine's promise (annotation column, above
  // the presenter's head band)
  const brief = s.brief as string | undefined;
  if (brief) {
    const a = easeOutCubic(clamp01((g.sceneT - 1600) / 600));
    if (a > 0) {
      chip(ctx, brief, 130 + colW + 110, 150, {
        bg: rgba(PALETTE.card, 0.85),
        fg: PALETTE.goldInk,
        border: rgba(PALETTE.gold, 0.7),
        size: 27,
        weight: 700,
      });
    }
  }
  // S2 + U3c: the presenter points at the TEST THE SENTENCE IS ABOUT — one
  // narrated row per sentence (deterministic hash pick, per the audit's
  // prescription), blending between rows over ~450ms on the sentence clock.
  {
    const curIdx = Math.min(tests.length - 1, Math.floor(hashStr(String(g.sentenceId ?? 'd')) * tests.length));
    const prevIdx = Math.min(tests.length - 1, Math.floor(hashStr(String(g.prevSentenceId ?? g.sentenceId ?? 'd')) * tests.length));
    const rowAt = (i: number) => ({ x: 130, y: y0 + i * (rowH + 12), w: colW, h: rowH });
    const pt = pointBlend(rowAt(curIdx), curIdx !== prevIdx ? rowAt(prevIdx) : null, g.sentenceT ?? 9999);
    auditHost(g, 130 + colW + 250, 'present', SUITE_STAGE, FIGURE_SCALE.cameo, {
      look: -0.8,
      pointAt: { ...pt, hand: 'point', strength: 1 },
      dataRect: spineRect,
    });
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 06 · THE NUANCE PANEL — headline vs what the number actually says
// ═════════════════════════════════════════════════════════════════════════════
export function nuancePanel(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? 'Read the number carefully', { kicker: 'headline vs source' });

  const headline = (s.headline as string) ?? '';
  const nuance = (s.nuance as string) ?? '';
  const cw = W * 0.36;
  // left: the headline card
  {
    const a = easeOutCubic(clamp01((g.sceneT - 340) / 520));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(0, (1 - a) * 24);
      card(ctx, 130, H * 0.25, cw, 300, { r: 18 });
      kickText(ctx, 'THE HEADLINE SAYS', 130 + 30, H * 0.25 + 56, { size: 26, fill: PALETTE.inkFaint, spacing: 4 });
      setFont(ctx, 40, 700, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.ink;
      wrapText(ctx, headline, cw - 64, 40, 700).slice(0, 4).forEach((ln, li) => {
        ctx.fillText(ln, 130 + 32, H * 0.25 + 122 + li * 50);
      });
      ctx.restore();
      registerRect('nuance-head', 130, H * 0.25, cw, 300);
    }
  }
  // right: the source's nuance — jade framed
  {
    const a = easeOutCubic(clamp01((g.sceneT - 950) / 560));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(0, (1 - a) * 24);
      card(ctx, 130 + cw + 60, H * 0.25, cw, 330, { r: 18, glow: rgba(PALETTE.up, 0.14) });
      kickText(ctx, 'THE SOURCE SAYS', 130 + cw + 90, H * 0.25 + 56, { size: 26, fill: PALETTE.upVivid, spacing: 4 });
      setFont(ctx, 36, 600, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.ink;
      wrapText(ctx, nuance, cw - 64, 36, 600).slice(0, 5).forEach((ln, li) => {
        ctx.fillText(ln, 130 + cw + 92, H * 0.25 + 118 + li * 46);
        // UPG-6(b) (Premium Visual Review 2026-12): the panel's own body
        // ink joins the 320px squint sweep's registry — the gate measures
        // the real drawn lines, not just the plate rect.
        registerText(`nuance-src-${li}`, 130 + cw + 92, H * 0.25 + 118 + li * 46 - 30, cw - 64, 38);
      });
      ctx.restore();
      // QA-1 (fix-run 2026-12): the card grew 300 -> 330 with its fifth
      // wrapped line — the old plate's bottom edge sat 2px above the
      // fifth baseline (nuance-src-4 cardPad 24px, a real overflow the
      // sweep convicted). The plate now holds five lines + the 14px pad.
      registerRect('nuance-source', 130 + cw + 60, H * 0.25, cw, 330);
    }
  }
  registerHeroObject(String(s.sceneKey ?? 'nuance'), 'nuance-panel', cw * 2 + 60, 330, W, H);
  // U-03: the film's key nuance distinction gets its presenter (the audit's
  // scene walk: "no presenter for the film's key nuance distinction").
  presenterCameo(g, 130 + cw * 2 + 60 + 178, SUITE_STAGE, FIGURE_SCALE.cameo, { x: 130 + cw + 60, y: H * 0.25, w: cw, h: 330 });
  if (g.t > 1500) microShake(g.t, 1500, 7);
  const note = s.note as string | undefined;
  if (note) {
    // U2: was H*0.72 — inside the pill band; now the shared band.
    bandNote(g, note, { at: 1800, size: 30 });  // P9: the 30px data-scene floor
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 07 · THE CHECKLIST PLATE — the fee-base questions (checklistPlate)
// ═════════════════════════════════════════════════════════════════════════════
export function checklistPlate(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.88 });
  titleRow(g, (s.title as string) ?? 'The fee base', { kicker: 'ask each one, in writing' });

  const items = (s.items as string[]) ?? [];
  // S1: the checklist narrows to its editorial column — the presenter stands
  // inside the frame beside it (the old W-180 anchor clipped him)
  const x = 170;
  const w = W * 0.44;
  // U2: rows clamp for the caption band (six-item beats must clear too).
  const y0 = H * 0.235;
  const rowH = Math.min(68, (H * 0.36) / Math.max(1, items.length));
  // R-4b (market-standard visual audit — NARRATED-ROW TRACKING): the rows
  // follow the narration — the sentence the VO is on highlights its row
  // (the fourDoors mechanism, generalized), so the checklist plate reads
  // as a guided tour instead of a static list, and the repeated c6
  // checklist (post-R-12 one merged beat) walks its five items with the VO.
  const activeRow = items.length > 2 ? narratedRow(g, items.length) : -1;
  // B-6 (market-standard visual audit — THE ENTRANCE ROTATION): the plate's
  // container moves on the per-sceneKey rotation (rise / rule-first /
  // drop-settle) instead of the one slide-up every data scene shipped.
  // FIX (visual review 2026-12 — THE SELF-ERASING CHECKLIST): the rows keyed
  // on g.t (the GROUP clock). The 12s cap re-splits every long run at beat /
  // sentence seams, so at each seam g.t reset to 0, every row's alpha hit 0
  // and the completed list visibly wiped EMPTY for ~1.7s before re-entering
  // (measured on c6-check at 687.5s). The drawer now keys on g.sceneT (the
  // RUN clock — the same clock costStack already rides), so the build plays
  // once per run and survives every seam, exactly as the computeGroups
  // contract ("the build never resets at a beat or re-split seam") intends.
  const ent = entranceMove(String(s.sceneKey ?? 'check'), g.sceneT, 620, 44);
  // U-5 / SB-1 (fix-run 2026-12 — THE CHECKLIST BECOMES THE METAPHOR): the
  // narrated row's checkbox is a PHYSICAL control — during the cameo's
  // touch window the hand presses it ON the plate (the box dips 3px and
  // washes champagne under the palm as the tick lands). The enumerated
  // list the review convicted (SB-1: "the checklist scenes are the one
  // un-upgraded province of the film's language") now plays as the audit
  // ritual itself: the presenter walks the list and TICKS each box as the
  // VO names it. Pure functions of (g, i) — scrub-safe.
  const pressRowP = touchWindowP(g);
  items.forEach((it, i) => {
    // CM-2: ledger rows arrive on the SETTLE personality (overshoot that
    // settles — the pen lands), not the shared easeOutCubic.
    const a = easeSettle(clamp01((g.sceneT - 320 - i * 280) / 480));
    if (a <= 0) return;
    const y = y0 + i * (rowH + 10);
    ctx.save();
    ctx.globalAlpha = a * (ent.style === 1 ? ent.a : 1);
    ctx.translate(0, ((1 - a) * 18) * (ent.style === 1 ? 0 : 1) + ent.dy);
    // the check box draws its tick
    // U-5: the narrated row's box DIPS under the press (see the block above).
    const boxPress = i === activeRow ? pressRowP : 0;
    ctx.save();
    ctx.translate(0, boxPress * 3);
    if (boxPress > 0.02) {
      ctx.fillStyle = rgba(PALETTE.gold, 0.16 * boxPress);
      roundRect(ctx, x, y + rowH / 2 - 19, 38, 38, 8);
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    roundRect(ctx, x, y + rowH / 2 - 19, 38, 38, 8);
    ctx.stroke();
    ctx.restore();
    const tick = easeOutCubic(clamp01((g.sceneT - 520 - i * 280) / 340));
    if (tick > 0) {
      ctx.beginPath();
      ctx.moveTo(x + 9, y + rowH / 2);
      ctx.lineTo(x + 17, y + rowH / 2 + 9 * tick);
      ctx.lineTo(x + 30, y + rowH / 2 - 10 * tick);
      ctx.stroke();
    }
    setFont(ctx, 34, 600, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(it, x + 64, y + rowH / 2 + 10, w - 80);
    ctx.restore();
    registerRect(`check-${i}`, x, y, w, rowH);
  });
  // R-4b: the narrated row's persistent highlight — the eye parses a real
  // row state, and the presenter's point rides it (re-aimed below).
  if (activeRow >= 0) {
    const hy2 = y0 + activeRow * (rowH + 10);
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = rgba(PALETTE.gold, 0.26);
    roundRect(ctx, x - 8, hy2 - 5, w + 16, rowH + 10, 10);
    ctx.fill();
    ctx.restore();
  }
  // R-4 (market-standard visual audit — THE HOLD-EVENT SCHEDULER, fixes
  // B-1): the shipped microPulse glint re-struck a 3px underline — an event
  // the eye did not parse on the 26.7s conviction hold. One scheduler now
  // fires a REAL row-level event every 5.2s: a gold row highlight or a rule
  // sweep on a hashed row. (The narrated-row highlight above carries the
  // narration; this clock carries the hold.)
  if (items.length) {
    const ev = holdEventSent(String(s.sceneKey ?? 'check'), g.sentenceId, g.sentenceT, items.length, g.sceneT); // VFX-U3: narration-keyed (R1/AN-02)
    if (ev && ev.kind === 'rowHighlight') {
      const hy2 = y0 + ev.row * (rowH + 10);
      ctx.save();
      ctx.globalAlpha = ev.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.42);   // champagne row wash (the eye parses gold on navy)
      roundRect(ctx, x - 10, hy2 - 6, w + 20, rowH + 12, 10);
      ctx.fill();
      ctx.restore();
    } else if (ev && ev.kind === 'ruleSweep') {
      // RUBRIC ITERATION (panel pass 1): a 3px hairline alone did not parse —
      // the sweep rides a row wash so every scheduler slot reads at a glance.
      const hy2 = y0 + ev.row * (rowH + 10);
      ctx.save();
      ctx.globalAlpha = ev.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.42);
      roundRect(ctx, x - 10, hy2 - 6, w + 20, rowH + 12, 10);
      ctx.fill();
      ctx.restore();
      goldRule(ctx, x, hy2 + rowH + 3, w * easeOutCubic(ev.p), ev.p, { h: 3 });
    } else if (ev && ev.kind === 'numeralGlint') {
      const hy2 = y0 + ev.row * (rowH + 10);
      ctx.save();
      ctx.globalAlpha = ev.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.42);
      roundRect(ctx, x - 10, hy2 - 6, w + 20, rowH + 12, 10);
      ctx.fill();
      ctx.restore();
    }
  }
  registerHeroObject(String(s.sceneKey ?? 'check'), 'checklist', w, items.length * (rowH + 10), W, H);
  // AN-1 (Premium Visual Review 2026-12 — THE COMPLETE-PANEL TAIL): after
  // the last checklist row lands, the tail pulse sweeps one champagne
  // highlight down the items across the beat's last 2.6s.
  buildTailPulse(g, x, y0, w, rowH, items.length, 10, g.sceneT > 320 + (items.length - 1) * 280 + 480);
  // U3 (BP-2 — THE ANCHORING PROP): the checklist's console — the rows rest
  // on the same ledger console family as the cost stack.
  drawConsoleRail(ctx, x, y0 + items.length * (rowH + 10) + 4, w);
  // S2: the presenter's fingertip parks on the checklist's clearance band
  // R-4b: the point rides the NARRATED row (the aim follows the VO over the
  // pointBlend spring — the fourDoors aim mechanism, generalized).
  // U1 (visual review 2026-12 — THE CHECKLIST TICK): after the narrated tour
  // completes (sentence index ≥ items), the aim does NOT freeze on the last
  // row (the "16-20s static pointing pose" conviction) — it follows the
  // hold-event scheduler's row, which advances every sentence.
  const evRow = holdEventSent(String(s.sceneKey ?? 'check'), g.sentenceId, g.sentenceT, items.length, g.sceneT);
  const siCheck = g.sentenceId ? Number(g.sentenceId.split('-')[2]) || 0 : 0;
  const aimRowIdx = siCheck < items.length ? activeRow : holdRow(evRow, Math.max(0, items.length - 1));
  const checkRect = { x, y: y0, w, h: items.length * (rowH + 10) };
  const aimRowY = aimRowIdx >= 0 ? y0 + aimRowIdx * (rowH + 10) + rowH / 2 : y0 + checkRect.h / 2;
  // U-5: during the touch window the hand lands ON the narrated row's
  // checkbox (the press above) — contact, not a hover point.
  const pressBox = aimRowIdx >= 0 && pressRowP > 0.05;
  const boxRect = { x: x, y: y0 + aimRowIdx * (rowH + 10) + rowH / 2 - 19, w: 38, h: 38 };
  auditHost(g, x + w + 200, 'pointR', SUITE_STAGE, FIGURE_SCALE.cameo, {
    look: -0.8,
    ...(pressBox
      ? { contact: { x: boxRect.x + 19, y: boxRect.y + 19, hand: 'palm' as const } }
      : {}),
    pointAt: pressBox ? undefined : { x: checkRect.x, y: aimRowY - rowH / 2, w: checkRect.w, h: rowH, hand: 'point', strength: 1 },
    dataRect: checkRect,
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// 08 · THE MONEY FLOW — one recommendation, four hands (moneyFlow)
// ═════════════════════════════════════════════════════════════════════════════
export function moneyFlow(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? 'Follow the money', { kicker: 'who gets paid if you say yes', source: s.source as string });

  // S7 (Market-Standard Visual Audit): the chain lays out inside the
  // camera-safe band — the old full-width row put the last node (YOU) under
  // the chapter truck, half off-frame at the push peak. Cards narrow to 250
  // and the row starts at 170: at the certified camera worst case
  // (truck 90 + drift 52 + reframe 18 at scale ≤ 1.12) every card holds
  // ~30px of frame-edge margin at every sample of the beat.
  const nodes = (s.nodes as Array<{ label: string; sub?: string; tone?: Tone }>) ?? [];
  const y = H * 0.42;
  const ndW = 250;
  // QA-1 occupancy (fix-run 2026-12 — THE CHAIN SCALES TO ITS TEMPLATE): the
  // chain registered 1450×160 = 11.2% of frame against the data family's
  // 18% hero floor — the beat's hero object was under the film's own
  // data-beat template. The node cards grow to the template band (250 tall,
  // label + sub-copy re-centred inside), the rail re-centres on the card
  // axis, and the registered hero extent covers the chain's full drawn band
  // (cards + pedestal) — 1450×280 = 19.5%.
  const ndH = 250;
  // FP3-F3 (premium visual review 2026-12 — THE WALK GAP): 110px gaps held
  // the 1.7-rig cameo ON both neighbour cards. 150px + the wide (1.2) rung
  // keeps the figure clear of the chain it is presenting (row still ends at
  // 170 + 3*(250+150) + 250 = 1620 inside the 1920 frame at the worst case).
  const gap = nodes.length > 1 ? 150 : 0;
  const nodeRects: Array<{ x: number; y: number; w: number; h: number; a: number }> = [];
  nodes.forEach((nd, i) => {
    // AN-1 (fix-run 2026-12 — THE DEAD-STAGE BREATH): the build's 340ms
    // hold + 420ms steps left the group's first ~0.8s a title-only stage —
    // the measured dead window sat at the edge of its budget. The chain
    // now lands its first node at 200ms and steps 380ms — every visible
    // gap in the build stays under the 0.5s the animatic budget gives a
    // rhythm point. Pure function of sceneT — scrub-safe.
    const a = easeOutCubic(clamp01((g.sceneT - 200 - i * 380) / 520));
    if (a <= 0) { nodeRects.push({ x: 0, y: 0, w: 0, h: 0, a: 0 }); return; }
    const nx = 170 + i * (ndW + gap);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 22);
    card(ctx, nx, y - ndH / 2, ndW, ndH, { r: 16 });
    setFont(ctx, 30, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, nd.label, ndW - 44, 30, 700).slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, nx + 22, y - 56 + li * 36);
    });
    if (nd.sub) {
      // U-04: the 22px node sub-copy was the F-02 conviction — 26px floor
      // R8 (report Part 4 · feed-density pass, flaw DV-03): the chain's node
      // evidence (who does what) sat at the 26px floor inside the 250px
      // cards — legible at 1080p, gone at the 320px feed twin. The sub-copy
      // rides 28px and the script copy is cut to ≤2 words per node, so the
      // evidence survives the phone (benchmark: How Money Works — text
      // forward, one read per node).
      // QA-1: the sub-copy re-centres inside the template-height card.
      setFont(ctx, 28, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      wrapText(ctx, nd.sub, ndW - 40, 28, 500).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, nx + 22, y + 26 + li * 30);
      });
    }
    ctx.restore();
    registerRect(`flow-${i}`, nx, y - ndH / 2, ndW, ndH);
    nodeRects.push({ x: nx, y: y - ndH / 2, w: ndW, h: ndH, a });
  });
  // S3 (Market-Standard Visual Audit): the four node cards floated with NO
  // connectors and no flow — the film's whole point is the chain. One
  // persistent gold rail per gap (under-shadow + rail + receiving chevron)
  // and a continuous coin flow riding it: the money visibly TRAVELS bank →
  // fund → trade → you for the life of the scene, not a 420ms blip.
  for (let i = 0; i < nodes.length - 1; i++) {
    const a0 = nodeRects[i]?.a ?? 0;
    const a1 = nodeRects[i + 1]?.a ?? 0;
    const ra = Math.min(a0, a1);
    if (ra <= 0.01) continue;
    const gx0 = 170 + i * (ndW + gap) + ndW + 4;
    const gx1 = gx0 + gap - 8;
    const ry = y;
    ctx.save();
    ctx.globalAlpha = ra;
    // under-shadow, then the rail
    ctx.strokeStyle = rgba(PALETTE.goldDeep, 0.5);
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(gx0, ry + 2.5); ctx.lineTo(gx1 - 10, ry + 2.5); ctx.stroke();
    ctx.strokeStyle = rgba(PALETTE.goldDisplay, 0.85);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(gx0, ry); ctx.lineTo(gx1 - 10, ry); ctx.stroke();
    // the receiving chevron
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(gx1 - 16, ry - 9);
    ctx.lineTo(gx1 - 4, ry);
    ctx.lineTo(gx1 - 16, ry + 9);
    ctx.stroke();
    ctx.restore();
    // the traveling coins — two per rail, phase-locked, scrub-safe
    for (let c = 0; c < 2; c++) {
      const ph = ((g.t / 1500 + i * 0.37 + c * 0.5) % 1 + 1) % 1;
      const cxp = gx0 + (gx1 - 12 - gx0) * ph;
      const cyp = ry - 2 - Math.sin(ph * Math.PI) * 16;
      ctx.save();
      ctx.globalAlpha = ra * Math.sin(ph * Math.PI) * 0.95;
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.beginPath();
      ctx.arc(cxp, cyp, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.goldDeep;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }
  }
  // QA-1: the hero registration covers the chain's full drawn band — cards
  // + pedestal — the beat's hero measured at its honest extent.
  registerHeroObject(String(s.sceneKey ?? 'flow'), 'money-flow', nodes.length * ndW + Math.max(0, nodes.length - 1) * gap, ndH + 30, W, H);
  const flowRect = { x: 170, y: y - ndH / 2, w: nodes.length * ndW + Math.max(0, nodes.length - 1) * gap, h: ndH + 30 };
  // U3 (BP-2 — THE ANCHORING PROP): the chain pedestal — the four nodes
  // stand ON a slim plinth instead of floating.
  if (nodes.length) drawPedestal(ctx, 150, y + ndH / 2 + 12, nodes.length * ndW + Math.max(0, nodes.length - 1) * gap + 40);
  // S2 + U1d + U3c: the presenter walks IN (the entrance keeps the report's
  // 'he walks INTO the data' read) and POINTS ONTO the chain — at the NODE
  // the narration names, blending between nodes with the shared spring. The
  // anchor clamps against the frame edge (U1d): the raised fist stays
  // inside [24, W−24] in every certified camera state.
  // U1 (visual review 2026-12): the node index keys to the SENTENCE.
  // CA-2 / B-1 (visual review 2026-12 — THE SEAT THAT NEVER COVERS):
  // the per-sentence walk crossed the very cards it presented — the cameo
  // stood ON "manufactures · lends" and progressively covered every node
  // on the way to the next seat, and his legs crossed the serif band note
  // (the review photographed both). The staging now separates the CHANNELS:
  // the figure WALKS once, into a fixed presenter seat right of the chain
  // (clear of every card at the wide rung), and the DATA does the moving —
  // the named node lifts 10px + its rail pulses + the pointing arm re-cocks
  // at every sentence boundary. The guide still reads as walking the chain
  // with the money; the labels never leave the frame.
  if (nodes.length) {
    const siFlow = g.sentenceId ? Number(g.sentenceId.split('-')[2]) || 0 : 0;
    const curIdx = Math.min(nodes.length - 1, siFlow);
    const nodeAt = (i: number) => ({ x: 170 + i * (ndW + gap), y: y - ndH / 2, w: ndW, h: ndH });
    const pt = pointBlend(nodeAt(curIdx), curIdx > 0 ? nodeAt(curIdx - 1) : null, g.sentenceT ?? 9999);
    // the fixed seat: one body-envelope right of the LAST node (the YOU
    // card) — at the wide rung the drawn body spans ±67px, so the seat
    // parks 130px past the last card's right edge and clamps inside the
    // frame. The guard's hostBody band proves the clearance every frame.
    const hostX = Math.min(W - 150, 170 + nodes.length * (ndW + gap) - gap + 130);
    // CA-2 companion: the named node LIFTS toward the pointing arm — the
    // data answers the gesture, the guide never covers the data.
    const liftP = easeOutCubic(clamp01((g.sentenceT ?? 9999) / 420))
      * (1 - easeOutCubic(clamp01(((g.sentenceT ?? 9999) - (g.sentenceDurMs ?? 420) + 220) / 220)));
    const named = nodeAt(curIdx);
    if (liftP > 0.01) {
      ctx.save();
      ctx.translate(0, -10 * liftP);
      ctx.strokeStyle = rgba(PALETTE.goldDisplay, 0.5 * liftP);
      ctx.lineWidth = 2.4;
      roundRect(ctx, named.x, named.y, named.w, named.h, 16);
      ctx.stroke();
      ctx.restore();
    }
    const rP = reactionAt(String(s.sceneKey ?? ''), g.t, g.d);
    // the entrance window: the figure is still walking in from off-frame —
    // the aim opens AFTER arrival (present while walking, point at the
    // node on arrival). The pointing solve firing mid-entrance parked the
    // fingertip pad at the frame edge (the guard's contact class).
    const entering = g.t < 1500;
    auditHost(g, hostX, entering ? 'present' : 'pointR', SUITE_STAGE, FIGURE_SCALE.wide, {
      look: -0.85,
      pointAt: entering ? undefined : { ...pt, hand: 'point', strength: 1 },
      dataRect: flowRect,
      emotion: { key: 'wry', amp: rP * 0.85 },
    });
  }
  // the two-level question chip — U2: was H*0.72, inside the pill band
  const q = s.question as string | undefined;
  if (q) {
    bandNote(g, q, { at: 2100, size: 31, display: true, fill: PALETTE.goldDisplay, weight: 600, maxW: W * 0.72 });
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 09 · THE STANDARD COMPARE — adviser vs broker duties (standardCompare)
// ═════════════════════════════════════════════════════════════════════════════
export function standardCompare(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? 'Two legal standards', { kicker: 'know the capacity', source: s.source as string });

  const cols = (s.cols as Array<{ title: string; points: string[]; tone: Tone }>) ?? [];
  const cw = W * 0.335;
  // R2 (report Part 4 · value-contrast law): the two standards draw
  // colour-opposed — the adviser's jade vs the broker-dealer's garnet — so
  // the legal gap lands pre-verbally (the shipped 'up' vs 'neutral' pair
  // read as one family). Benchmark: The Plain Bagel's colour-opposed pairs.
  const pairCols = cols.length === 2;
  cols.forEach((c, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 360 - i * 420) / 540));
    if (a <= 0) return;
    const cx = 150 + i * (cw + W * 0.06);
    const cy = H * 0.245;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 26);
    // QA-1 feed floor (fix-run 2026-12): the standards pair grew 10px
    // taller — the certified frame measured 44.9% feed structure against
    // the 45 data floor (a 0.1 miss on the calibration border); the plates
    // own 45.2% at the same type register.
    card(ctx, cx, cy, cw, 360, { r: 18, glow: rgba(TONE(pairCols ? (i === 0 ? 'up' : 'down') : c.tone).main, 0.10) });
    const tn = TONE(pairCols ? (i === 0 ? 'up' : 'down') : c.tone);
    ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.9);
    roundRect(ctx, cx, cy, cw, 7, 3);
    ctx.fill();
    setFont(ctx, 38, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(c.title, cx + 30, cy + 70);
    setFont(ctx, 28, 500, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    c.points.slice(0, 5).forEach((p, pi) => {
      // the small champagne diamond bullet
      ctx.save();
      ctx.translate(cx + 40, cy + 120 + pi * 44);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = rgba(PALETTE.gold, 0.9);
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
      ctx.fillText(p, cx + 62, cy + 128 + pi * 44, cw - 92);
    });
    ctx.restore();
    registerRect(`std-${i}`, cx, cy, cw, 360);
  });
  registerHeroObject(String(s.sceneKey ?? 'std'), 'standard-compare', cw * 2 + W * 0.06, 360, W, H);
  // U-03: the comparison is the niche's highest-retention format — it gets
  // a guide, not two documents (report F-03 / U-03).
  presenterCameo(g, 150 + cw * 2 + W * 0.06 + 199, SUITE_STAGE, FIGURE_SCALE.cameo, { x: 150 + cw + W * 0.06, y: H * 0.245, w: cw, h: 350 });
  const note = s.note as string | undefined;
  if (note) {
    // U2: was H*0.75 — inside the pill band; now the shared band.
    bandNote(g, note, { at: 1500, size: 28 });
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 10 · THE NOTE ANATOMY — issue price vs estimated initial value
// ═════════════════════════════════════════════════════════════════════════════
export function noteAnatomy(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? 'The structured note, opened up', { kicker: 'product anatomy', source: s.source as string });

  // the price gap — the two bars and the space between them
  // SB-1 (visual review 2026-12 — THE NOTE ACTUALLY OPENS): the scene's own
  // metaphor ("the structured note, opened up") was narrated but never
  // drawn — two floating bars + four question chips, no instrument. The
  // bars now sit ON the note itself: a cream term-sheet document with a
  // gold binding spine, its navy cover flap SLIDING OPEN over the first
  // 1.1s (the act the VO narrates), and leader lines tying the four
  // question chips to the instrument they interrogate.
  const bx = 150;
  const bw = W * 0.42;
  const by = H * 0.30;
  // the document body — the term sheet behind the bars
  // QA-1 occupancy (fix-run 2026-12): the scene's hero is the TERM-SHEET
  // DOCUMENT, not the bare bars band (806×200 = 7.8% — the old
  // registration measured a slice of the hero). The document registers at
  // its full drawn extent and grows to the data template (docH 296 -> 340):
  // 1146×340 = 18.4% of frame.
  const docX = bx - 26, docY = by - 86, docW = bw + 320, docH = 340;
  ctx.save();
  ctx.fillStyle = rgba('#F3ECD9', 0.94);
  roundRect(ctx, docX, docY, docW, docH, 10);
  ctx.fill();
  ctx.strokeStyle = rgba(PALETTE.gold, 0.45);
  ctx.lineWidth = 1.5;
  roundRect(ctx, docX, docY, docW, docH, 10);
  ctx.stroke();
  // the binding spine + punch holes
  ctx.fillStyle = rgba(PALETTE.gold, 0.4);
  roundRect(ctx, docX + 8, docY + 10, 5, docH - 20, 2.5);
  ctx.fill();
  // the serif header
  setFont(ctx, 26, 700, FONT_DISPLAY);
  ctx.fillStyle = rgba('#22364C', 0.95);
  ctx.fillText('STRUCTURED NOTE — TERM SHEET', docX + 34, docY + 44);
  setFont(ctx, 26, 600, FONT_UI);
  ctx.fillStyle = rgba('#22364C', 0.55);
  ctx.fillText('the instrument, opened up', docX + 34, docY + 76);
  ctx.restore();
  // THE COVER FLAP — the opening act (sceneT 200→1100): the navy cover
  // slides left and fades, revealing the terms beneath
  {
    const openP = easeInOutSine(clamp01((g.sceneT - 200) / 900));
    if (openP < 1) {
      ctx.save();
      ctx.globalAlpha = (1 - openP) * 0.96;
      const flapW = docW * (1 - openP * 0.86);
      ctx.fillStyle = '#16273A';
      roundRect(ctx, docX, docY, Math.max(46, flapW), docH, 10);
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.gold, 0.5);
      ctx.lineWidth = 2;
      roundRect(ctx, docX, docY, Math.max(46, flapW), docH, 10);
      ctx.stroke();
      if (flapW > 150) {
        setFont(ctx, 28, 800, FONT_DISPLAY);
        ctx.fillStyle = rgba('#EADFC8', 0.9);
        ctx.fillText('STRUCTURED NOTE', docX + 34, docY + 130);
        setFont(ctx, 26, 600, FONT_UI);
        ctx.fillStyle = rgba('#EADFC8', 0.6);
        ctx.fillText('issued by the bank · bought by you', docX + 34, docY + 170);
      }
      ctx.restore();
    }
  }
  const issueA = easeOutCubic(clamp01((g.sceneT - 340) / 520));
  const eivA = easeOutCubic(clamp01((g.sceneT - 780) / 520));
  // issue price bar
  if (issueA > 0) {
    ctx.save();
    ctx.globalAlpha = issueA;
    ctx.fillStyle = rgba(PALETTE.sage, 0.55);
    roundRect(ctx, bx, by, bw * issueA, 74, 10);
    ctx.fill();
    setFont(ctx, 30, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText('ISSUE PRICE — what you pay', bx + 18, by + 45);
    ctx.restore();
  }
  // estimated initial value bar
  if (eivA > 0) {
    ctx.save();
    ctx.globalAlpha = eivA;
    ctx.fillStyle = rgba(PALETTE.up, 0.6);
    roundRect(ctx, bx, by + 96, bw * 0.8 * eivA, 74, 10);
    ctx.fill();
    setFont(ctx, 30, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText('ESTIMATED INITIAL VALUE — what it backs', bx + 18, by + 141);
    ctx.restore();
    // the gap bracket — the costs + issuer margin, labelled
    const a = easeOutCubic(clamp01((g.sceneT - 1200) / 480));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.8 + 16, by + 96);
      ctx.lineTo(bx + bw * 0.8 + 16, by + 170);
      ctx.stroke();
      setFont(ctx, 26, 700, FONT_UI);
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.fillText('selling · structuring · hedging costs', bx + bw * 0.8 + 34, by + 140);
      ctx.restore();
    }
  }
  registerHeroObject(String(s.sceneKey ?? 'note'), 'note-bars', docW, docH, W, H);
  // U-03: the structured note gets its guide — cameo aimed at the price gap
  presenterCameo(g, W * 0.885, SUITE_STAGE, FIGURE_SCALE.cameo, { x: bx + bw * 0.8, y: by + 96, w: 120, h: 100 });
  // SB-1: the leader lines — each question chip ties back to the instrument
  // it interrogates (the anatomy: questions attach to the note).
  {
    const risksL = ((s.risks as string[]) ?? []).length;
    const openP2 = clamp01((g.sceneT - 1500) / 600);
    if (risksL > 0 && openP2 > 0) {
      ctx.save();
      ctx.globalAlpha = openP2 * 0.55;
      ctx.strokeStyle = rgba(PALETTE.gold, 0.8);
      ctx.lineWidth = 1.6;
      const chipY = H * 0.545 + 55;
      for (let i = 0; i < risksL; i++) {
        const rx = 130 + i * (((W * 0.66 - 300 - 16 * (risksL - 1)) / Math.max(1, risksL)) + 16);
        // the leaders leave the document's BOTTOM edge (never cross its own face)
        const lx = docX + 70 + i * ((docW - 140) / Math.max(1, risksL));
        ctx.beginPath();
        ctx.moveTo(lx, docY + docH + 2);
        ctx.lineTo(rx + 24, chipY - 8);
        ctx.stroke();
        ctx.fillStyle = rgba(PALETTE.gold, 0.9);
        ctx.beginPath();
        ctx.arc(rx + 24, chipY - 8, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // the four questions row — upside / barrier / dividends / issuer risk
  // U2 + U1d: the row sat at 0.585H (its bottom in the caption band) and
  // the fourth chip crossed the frame edge under the reframe camera.
  const risks = (s.risks as string[]) ?? [];
  // U-03: the row narrows to its editorial width so the cameo (the scene's
  // guide) stages clear of the fourth chip at the frame edge.
  const rw = (W * 0.66 - 300 - 16 * (risks.length - 1)) / Math.max(1, risks.length);
  risks.forEach((r, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 1500 - i * 220) / 460));
    if (a <= 0) return;
    const rx = 130 + i * (rw + 16);
    const ry = H * 0.545;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 20);
    ctx.fillStyle = rgba(PALETTE.card, 0.8);
    roundRect(ctx, rx, ry, rw, 110, 12);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.8);
    ctx.lineWidth = 1.2;
    roundRect(ctx, rx, ry, rw, 110, 12);
    ctx.stroke();
    setFont(ctx, 44, 700, FONT_DISPLAY);
    ctx.fillStyle = rgba(PALETTE.downVivid, 0.9);
    ctx.fillText('?', rx + 22, ry + 54);
    // P9 (visual audit — FEED LEGIBILITY FLOOR): the "?" chips' text was
    // the F13e conviction — fine at 1080p, noise at 320. 26 → 30 with the
    // wrap width re-keyed so the chips keep their three-line budget.
    setFont(ctx, 30, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    wrapText(ctx, r, rw - 96, 30, 600).slice(0, 3).forEach((ln, li) => {
      ctx.fillText(ln, rx + 62, ry + 46 + li * 32);
    });
    ctx.restore();
    registerRect(`risk-${i}`, rx, ry, rw, 110);
  });
  // U6: the hold-event scheduler generalized — the four question chips pick
  // one narrated re-ink per sentence (the anatomy tour stays guided).
  if (risks.length) {
    const naEv = holdEventSent(String(s.sceneKey ?? 'note'), g.sentenceId, g.sentenceT, risks.length, g.sceneT);
    if (naEv && g.sceneT > 2600) {
      const ex = 130 + holdRow(naEv, 0) * (rw + 16);
      ctx.save();
      ctx.globalAlpha = naEv.p * 0.5;
      ctx.strokeStyle = rgba(PALETTE.gold, 0.85);
      ctx.lineWidth = 2;
      roundRect(ctx, ex - 6, H * 0.545 - 6, rw + 12, 122, 12);
      ctx.stroke();
      ctx.restore();
    }
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 11 · THE FEE WATERFALL — private-market fees, in order (waterfall)
// ═════════════════════════════════════════════════════════════════════════════
export function waterfall(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.88 });
  titleRow(g, (s.title as string) ?? 'The complete fee waterfall', { kicker: 'before the return, the fees', source: s.source as string });

  const fees = (s.fees as Array<{ label: string; tone?: Tone }>) ?? [];
  const steps = (s.terms as string[]) ?? [];
  const x = 170;
  // FIX (visual review 2026-12): the rows narrow one step (W*0.5 → W*0.455)
  // to fund the wider terms card below — the card's right edge must stay
  // clear of the walking cameo's body envelope (hostBody left edge ≈1506 at
  // the certified anchor; rows 874px + 70px gutter + 384px card = 1498).
  const w = W * 0.455;
  const y0 = H * 0.235;
  // QA-1 (fix-run 2026-12 — THE BASELINE TAG'S AIR): at rowH 80 the five
  // rows ended at 704 and the 0%-line tag's descenders entered the caption
  // pill's 40px clearance band by 20-24px (wf-baseline-tag, three sweep
  // frames). The row cap drops 80 -> 72 — the five rows end at 664 and the
  // tag clears the band at the widest two-row caption.
  const rowH = Math.min(72, (H * 0.5) / Math.max(1, fees.length));
  const rowA: number[] = [];
  fees.forEach((f, i) => {
    // FIX (visual review 2026-12): rows ride the RUN clock (g.sceneT) like
    // every other build — the group clock re-seats at the 12s cap's sentence
    // seams, which wiped the completed waterfall rows mid-scene.
    // CM-2: ledger rows arrive on the SETTLE personality (the pen lands).
    const a = easeSettle(clamp01((g.sceneT - 300 - i * 260) / 480));
    rowA.push(a);
    ledgerRow(g, x, y0 + i * (rowH + 10), w, rowH, f.label, `${i + 1}`, f.tone ?? 'neutral', a);
  });
  // U6 (visual review 2026-12 — MAKE THE WATERFALL A FLOW, flaw SB-1):
  // the scene named after a chart type shipped a numbered ledger. The
  // cumulative FEE DRIP gauge rides the rows' right edge: each row's
  // landing pours a proportional segment into a vertical gauge that fills
  // toward the return, so the scene finally SHOWS fees arriving before any
  // return — deterministic from the row entrance alphas already computed.
  {
    const gx = x + w + 26, gw = 14;
    const gh = fees.length * (rowH + 10);
    const fillT = rowA.reduce((acc, a) => acc + a / Math.max(1, fees.length), 0);
    roundRect(ctx, gx, y0, gw, gh, 7);
    ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.9);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    const fh = Math.max(0, (gh - 6) * Math.min(1, fillT));
    roundRect(ctx, gx + 2, y0 + 3 + (gh - 6 - fh), gw - 4, fh, 5);
    ctx.fillStyle = rgba(PALETTE.down, 0.78); // garnet = fees
    ctx.fill();
    setFont(ctx, 26, 700, FONT_UI); // the engine's 26px type floor (the 24px draft threw the gate)
    // MG-2 (Premium Visual Review 2026-12): the gauge caption lifts to full
    // ink — it explains the metaphor, it does not whisper in the corner.
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    ctx.fillText('fees,', gx + gw / 2, y0 + gh + 26);
    ctx.fillText('before any return', gx + gw / 2, y0 + gh + 52);
    ctx.textAlign = 'left';
    registerRect('wf-gauge', gx - 8, y0 - 8, gw + 16, gh + 68);
    // SB-2 + MG-2 (Premium Visual Review 2026-12 — THE AXIS THAT EXPLAINS
    // ITSELF): the strongest metaphor in the film spent its first seconds
    // unexplained — the baseline was a thin line with a small label nobody
    // read. With the first row, a champagne hairline spans the rows' foot
    // (the 0%-return line the fees come off before growth) carrying a
    // full-contrast 28px tag (the style system's caption floor, UPG-6a).
    const baseA = rowA[0] ?? 0;
    if (baseA > 0) {
      ctx.save();
      ctx.globalAlpha = baseA;
      ctx.strokeStyle = rgba(PALETTE.gold, 0.85);
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.moveTo(x, y0 + gh + 16);
      ctx.lineTo(x + w, y0 + gh + 16);
      ctx.stroke();
      ctx.setLineDash([]);
      setFont(ctx, Math.max(TOKENS.typeFloor.caption, 28), 700, FONT_UI);
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText('THE 0% LINE — FEES COME OFF BEFORE ANY RETURN', x + 4, y0 + gh + 46);
      ctx.restore();
      registerText('wf-baseline-tag', x + 4, y0 + gh + 20, w - 8, 32);
    }
  }
  registerHeroObject(String(s.sceneKey ?? 'wf'), 'waterfall', w, fees.length * (rowH + 10) + 52, W, H);
  // R-4 (market-standard visual audit — THE HOLD-EVENT SCHEDULER): the
  // micro-pulse underline retires; one scheduler fires a REAL row-level
  // event every 5.2s (a gold wash or a rule sweep the eye parses).
  {
    const ev = holdEventSent(String(s.sceneKey ?? 'wf'), g.sentenceId, g.sentenceT, fees.length, g.sceneT); // R1: the sentence-keyed helper replaces the wall clock at the waterfall site
    if (ev && ev.kind === 'rowHighlight') {
      const wy = y0 + ev.row * (rowH + 10);
      ctx.save();
      ctx.globalAlpha = ev.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.42);   // champagne row wash (the eye parses gold on navy)
      roundRect(ctx, x - 10, wy - 6, w + 20, rowH + 12, 10);
      ctx.fill();
      ctx.restore();
    } else if (ev && ev.kind === 'ruleSweep') {
      const wy = y0 + ev.row * (rowH + 10);
      ctx.save();
      ctx.globalAlpha = ev.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.42);
      roundRect(ctx, x - 10, wy - 6, w + 20, rowH + 12, 10);
      ctx.fill();
      ctx.restore();
      goldRule(ctx, x, wy + rowH + 1, w * easeOutCubic(ev.p), ev.p, { h: 3 });
    } else if (ev && ev.kind === 'numeralGlint') {
      const wy = y0 + ev.row * (rowH + 10);
      ctx.save();
      ctx.globalAlpha = ev.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.42);
      roundRect(ctx, x - 10, wy - 6, w + 20, rowH + 12, 10);
      ctx.fill();
      ctx.restore();
    }
  }
  // the terms column — lock-ups, gates, suspensions
  // FIX (visual review 2026-12): the card rides the RUN clock too — on the
  // 13.6s waterfall run the 12s cap's sentence seam reset g.t and wiped the
  // finished terms card for ~0.6s.
  const a = easeOutCubic(clamp01((g.sceneT - 1300) / 600));
  if (a > 0 && steps.length) {
    ctx.save();
    ctx.globalAlpha = a;
    // SB-2 (fix-run 2026-12 — THE PATTERN BREAKS): the "grid + side card +
    // host" formula ran three times inside ~100s (standardCompare →
    // waterfall → constraintMap) — the mid-film read turned predictable.
    // The waterfall, the run's middle scene, ROTATES: the terms column
    // moves to the frame's right margin and the presenter takes the slot
    // BESIDE THE ROWS he is narrating — the composition becomes
    // [rows · presenter · terms], the only staging of the three that
    // seats the guide inside his own chart. The card's right edge keeps
    // the certified 24px camera margin (worst case 1885 < 1920).
    const WF_TERMS_W = W * 0.2;
    const tx = W - 170 - WF_TERMS_W;
    const ty = y0 + 20;
    card(ctx, tx, ty, WF_TERMS_W, 118 + steps.length * 40, { r: 16, glow: rgba(PALETTE.gold, 0.1) });
    // the kicker wraps INSIDE the card (the single 500px line overflowed the
    // narrowed card and ran under the cameo — gate finding, chunk 6)
    kickText(ctx, 'WHEN DO YOU', tx + 26, ty + 40, { size: 26, fill: PALETTE.goldInk, spacing: 3 });
    kickText(ctx, 'GET IT BACK?', tx + 26, ty + 76, { size: 26, fill: PALETTE.goldInk, spacing: 3 });
    steps.forEach((st, i) => {
      // U11 (Market-Standard Visual Audit — MEASURE-AND-ELLIPSIZE): the
      // third bullet ran past the card edge and clipped mid-word
      // ("suspension provisio..."). Each term now measures against the
      // card's inner width and ellipsizes whole-word-safe instead of
      // touching the edge.
      setFont(ctx, 28, 600, FONT_UI);
      ctx.fillStyle = PALETTE.inkSoft;
      ctx.fillText(`· ${ellipsize(ctx, st, WF_TERMS_W - 56)}`, tx + 28, ty + 124 + i * 40);
    });
    ctx.restore();
    registerRect('wf-terms', tx, ty, WF_TERMS_W, 118 + steps.length * 40);
  }
  // U-03: the fee waterfall — the film's most screenshot-able chart — walks
  // with its presenter. SB-2: he now stands BESIDE THE ROWS (the rotated
  // staging above) and runs his point/touch/present cycle AIMED AT THE
  // ROWS — the data he narrates — while the terms column reads from the
  // right margin. The seat clears the fee gauge strip (the drawn torso at
  // 1200 keeps 41px off the gauge's right edge) and the terms card keeps
  // 71px of gutter; the approach shortens to 60px so the walk-in never
  // starts inside the card's band.
  presenterCameo(g, x + w + 157, SUITE_STAGE, FIGURE_SCALE.cameo,
    { x, y: y0, w, h: fees.length * (rowH + 10) }, { walkFrom: 60 });
}

// ═════════════════════════════════════════════════════════════════════════════
// 12 · THE TWIN PORTFOLIOS — same return, different risk (twinPortfolios)
// ═════════════════════════════════════════════════════════════════════════════
export function twinPortfolios(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? 'Same headline return', { kicker: 'different assignments', source: s.source as string });

  const twins = (s.twins as Array<{ name: string; ret: string; stats: Array<[string, string]>; tone: Tone }>) ?? [];
  const cw = W * 0.335;
  twins.forEach((tw, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 360 - i * 460) / 540));
    if (a <= 0) return;
    const cx = 150 + i * (cw + W * 0.06);
    const cy = H * 0.235;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 26);
    card(ctx, cx, cy, cw, 360, { r: 18, glow: i === 1 ? rgba(PALETTE.gold, 0.12) : undefined });
    setFont(ctx, 34, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(tw.name, cx + 28, cy + 56);
    // the big return
    setFont(ctx, 86, 800, FONT_DISPLAY);
    const tn = TONE(tw.tone);
    ctx.fillStyle = tn.vivid ?? tn.main;
    ctx.fillText(tw.ret, cx + 26, cy + 148);
    // the stats rows
    tw.stats.forEach(([k, v], si) => {
      const rowA = easeOutCubic(clamp01((g.sceneT - 800 - i * 460 - si * 180) / 400));
      if (rowA <= 0) return;
      ctx.save();
      ctx.globalAlpha = rowA;
      setFont(ctx, 26, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      ctx.fillText(k, cx + 28, cy + 212 + si * 46);
      setFont(ctx, 28, 700, FONT_UI);
      ctx.fillStyle = PALETTE.ink;
      ctx.textAlign = 'right';
      ctx.fillText(v, cx + cw - 28, cy + 212 + si * 46);
      ctx.textAlign = 'left';
      // the hairline
      ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.6);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + 28, cy + 224 + si * 46);
      ctx.lineTo(cx + cw - 28, cy + 224 + si * 46);
      ctx.stroke();
      ctx.restore();
    });
    ctx.restore();
    registerRect(`twin-${i}`, cx, cy, cw, 360);
  });
  registerHeroObject(String(s.sceneKey ?? 'twins'), 'twin-portfolios', cw * 2 + W * 0.06, 380, W, H);
  const verdict = s.verdict as string | undefined;
  if (verdict) {
    // U2: was H*0.78 — deep inside the pill band.
    bandNote(g, verdict, { at: 1900, size: 33, display: true, fill: PALETTE.goldDisplay, weight: 600, maxW: W * 0.7 });
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 13 · TWR vs MWR — two honest questions (twrMwr)
// ═════════════════════════════════════════════════════════════════════════════
export function twrMwr(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? 'Two return questions', { kicker: 'both are honest', source: s.source as string });

  const cols = (s.cols as Array<{ tag: string; name: string; answers: string; sub: string; tone: Tone }>) ?? [];
  const cw = W * 0.335;
  cols.forEach((c, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 360 - i * 460) / 540));
    if (a <= 0) return;
    const cx = 150 + i * (cw + W * 0.06);
    const cy = H * 0.245;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 26);
    card(ctx, cx, cy, cw, 340, { r: 18 });
    const tn = TONE(c.tone);
    chip(ctx, c.tag, cx + 28, cy + 26, {
      bg: rgba(tn.soft, 0.9),
      fg: tn.main === PALETTE.goldDisplay ? PALETTE.goldInk : '#F1ECE1',
      border: rgba(tn.main, 0.7),
      size: 26,
      weight: 700,
    });
    setFont(ctx, 40, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(c.name, cx + 28, cy + 118);
    setFont(ctx, 27, 600, FONT_UI);
    ctx.fillStyle = PALETTE.goldDisplay;
    wrapText(ctx, c.answers, cw - 60, 27, 600).slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, cx + 30, cy + 172 + li * 36);
    });
    setFont(ctx, 26, 500, FONT_UI);
    ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
    wrapText(ctx, c.sub, cw - 60, 26, 500).slice(0, 3).forEach((ln, li) => {
      ctx.fillText(ln, cx + 30, cy + 246 + li * 32);
    });
    ctx.restore();
    registerRect(`twr-${i}`, cx, cy, cw, 340);
  });
  registerHeroObject(String(s.sceneKey ?? 'twrmwr'), 'twr-mwr', cw * 2 + W * 0.06, 340, W, H);
  // U-03: the TWR/MWR distinction gets the presenter experiencing it —
  // cameo beside the twin cards (report scene walk: "the distinction begs
  // for the presenter experiencing it").
  // F23 (visual audit — THE POINT PARKS IN THE BAND): the cameo's point
  // hand terminated at the MWR card's edge — the 40-60px clearance band's
  // lower bound — and the touch beat pulled the fingertip to the card's
  // bottom corner, reading as pointing at the floor. The anchor rides the
  // target: the point solve parks the fingertip ON the shoulder→anchor
  // axis at the card's right edge, mid-height — the hand aims at the card,
  // never at the floor.
  const mwrCard = { x: 150 + cw + W * 0.06, y: H * 0.245, w: cw, h: 340 };
  presenterCameo(g, 150 + cw * 2 + W * 0.06 + 199, SUITE_STAGE, FIGURE_SCALE.cameo,
    { ...mwrCard, anchor: { x: mwrCard.x + mwrCard.w, y: mwrCard.y + 170 } });
  // U-10: the chapter-four satchel-open — the bag at the cameo's right, the
  // TWR/MWR K-chart rising into the free slot at the frame's right edge.
  // UPGRADE P3 (visual audit — THE SATCHEL TRAVELS WITH ITS OWNER): the
  // shipped slot anchored the bag + K-chart chip at the frame's LEFT edge
  // (bag x=146, chip x=84) while the owning cameo stood at ~1750 — a
  // floating white blob at the opposite frame edge for the whole ~17s
  // beat, visible at 320px. The ritual anchors to the cameo: the bag rides
  // one body-width LEFT of the seat and the K-chart chip opens beside it.
  // Geometry: bag left ≈ 1511, chip slot 1566-1698 (13px clear of the
  // cameo's torso ink at ~1707 and 14px clear of the MWR card's right
  // edge) — all inside 1920 at the certified camera worst case.
  const cameoSeat = 150 + cw * 2 + W * 0.06 + 199;
  // FP3-F5 (premium visual review 2026-12 — THE FLAP VS THE CARD): the 430px
  // ritual lifted the opening flap into the MWR card's bottom-right corner,
  // reading as a hand coming out of the card (convicted at frac 0.55).
  // 360/118 keeps the flap's arc below the card's bottom edge.
  satchelRitual(g, cameoSeat - 240, SUITE_STAGE - 4, cameoSeat - 185, 360, 118);
  // U3d: the two cards held still after landing — one answers-line re-glint
  // per ~6s keeps the comparison breathing.
  if (cols.length && g.t > 2400) {
    const p = microPulse(String(s.sceneKey ?? 'twr'), g.t);
    if (p > 0) {
      const it = pulseItem(String(s.sceneKey ?? 'twr'), g.t, 6000, cols.length);
      const cx = 150 + it * (cw + W * 0.06);
      goldRule(ctx, cx + 30, H * 0.245 + 186, cw - 60, p, { h: 3 });
    }
  }
  const note = s.note as string | undefined;
  if (note) {
    // U2: was H*0.75 — inside the pill band.
    // P9: the note rides the 30px data-scene floor.
    bandNote(g, note, { at: 1600, size: 30 });
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 14 · THE ATTRIBUTION BARS — where the return came from (attributionBars)
// ═════════════════════════════════════════════════════════════════════════════
export function attributionBars(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? 'Where did the return come from?', { kicker: 'performance attribution', source: s.source as string });

  const bars = (s.bars as Array<{ label: string; pct: number; tone?: Tone }>) ?? [];
  const x = 170;
  const w = W * 0.56;
  // U2: rows lift so the band note clears the caption band at the camera
  // worst case.
  const y0 = H * 0.235;
  const rowH = Math.min(84, (H * 0.50) / Math.max(1, bars.length));
  bars.forEach((b, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 320 - i * 300) / 520));
    if (a <= 0) return;
    const y = y0 + i * (rowH + 10);
    const tn = TONE(b.tone ?? 'up');
    ctx.save();
    ctx.globalAlpha = a;
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(b.label, x, y + 26);
    // the track + the bar
    ctx.fillStyle = rgba(PALETTE.track, 0.5);
    roundRect(ctx, x, y + 40, w, 26, 13);
    ctx.fill();
    const grow = easeOutQuad(clamp01((g.sceneT - 400 - i * 300) / 700));
    const barW2 = Math.max(8, w * (b.pct / 100) * grow);
    ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.85);
    roundRect(ctx, x, y + 40, barW2, 26, 13);
    ctx.fill();
    // D1 (Counsellor fix pack): the % label rode 27px at the FAR end of the
    // track, away from its bar — tiny at feed and detached at 1080p. It now
    // rides the bar's own tip, at the bar's tone, 30px.
    setFont(ctx, 30, 700, FONT_DISPLAY);
    ctx.fillStyle = tn.vivid ?? tn.main;
    ctx.fillText(`${b.pct}%`, Math.min(x + barW2 + 16, x + w - 70), y + 26);
    ctx.textAlign = 'left';
    ctx.restore();
    registerRect(`attr-${i}`, x, y, w, rowH);
  });
  registerHeroObject(String(s.sceneKey ?? 'attr'), 'attribution', w, bars.length * (rowH + 10), W, H);
  // R-8 (market-standard visual audit — TOTAL FIGURE COVERAGE, fixes B-4):
  // the attribution room shipped figure-free (16.3s). The certified cameo
  // joins at the rows' right edge; the anchor rides the FEES bar — the
  // narration's punchline row (the S2/U-2 Patch B anchor law).
  presenterCameo(
    g, x + w + 215, SUITE_STAGE, FIGURE_SCALE.cameo,
    { x, y: y0, w, h: bars.length * (rowH + 10), anchor: { x: x + w * (12 / 100) + 40, y: y0 + 3 * (rowH + 10) + 30 } },
  );
  // U3d: one bar re-underline per ~6s (the attribution beat held still).
  if (bars.length && g.t > 2400) {
    const p = microPulse(String(s.sceneKey ?? 'attr'), g.t);
    if (p > 0) {
      const it = pulseItem(String(s.sceneKey ?? 'attr'), g.t, 6000, bars.length);
      goldRule(ctx, x, y0 + it * (rowH + 10) + rowH + 1, w, p, { h: 3 });
    }
  }
  const note = s.note as string | undefined;
  if (note) {
    // U2: was H*0.79 — inside the pill band.
    bandNote(g, note, { at: 1800, size: 30 });  // P9: the 30px data-scene floor
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 15 · STRONG vs WEAK ANSWERS — the personalization test (strongWeak)
// ═════════════════════════════════════════════════════════════════════════════
export function strongWeak(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? 'What a real answer sounds like', { kicker: 'strong vs weak', source: s.source as string });

  const strong = (s.strong as string[]) ?? [];
  const weak = (s.weak as string[]) ?? [];
  const cw = W * 0.335;
  // STRONG — jade framed
  {
    const a = easeOutCubic(clamp01((g.sceneT - 360) / 540));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(0, (1 - a) * 26);
      card(ctx, 150, H * 0.235, cw, 360, { r: 18, glow: rgba(PALETTE.up, 0.16) });
      ctx.fillStyle = rgba(PALETTE.upVivid, 0.9);
      roundRect(ctx, 150, H * 0.235, cw, 7, 3);
      ctx.fill();
      kickText(ctx, 'STRONG — EVIDENCE', 180, H * 0.235 + 54, { size: 26, fill: PALETTE.upVivid, spacing: 4 });
      strong.slice(0, 5).forEach((p, i) => {
        setFont(ctx, 28, 600, FONT_UI);
        ctx.fillStyle = PALETTE.ink;
        wrapText(ctx, p, cw - 84, 28, 600).slice(0, 2).forEach((ln, li) => {
          ctx.fillText(ln, 182, H * 0.235 + 108 + i * 52 + li * 26);
        });
      });
      ctx.restore();
      registerRect('strong-col', 150, H * 0.235, cw, 360);
    }
  }
  // WEAK — garnet framed
  {
    const a = easeOutCubic(clamp01((g.sceneT - 800) / 540));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(0, (1 - a) * 26);
      card(ctx, 150 + cw + W * 0.06, H * 0.235, cw, 360, { r: 18 });
      ctx.fillStyle = rgba(PALETTE.down, 0.8);
      roundRect(ctx, 150 + cw + W * 0.06, H * 0.235, cw, 7, 3);
      ctx.fill();
      kickText(ctx, 'WEAK — A TIER', 150 + cw + W * 0.06 + 30, H * 0.235 + 54, { size: 26, fill: PALETTE.downVivid, spacing: 4 });
      weak.slice(0, 3).forEach((p, i) => {
        setFont(ctx, 28, 600, FONT_UI);
        ctx.fillStyle = PALETTE.inkSoft;
        wrapText(ctx, p, cw - 84, 28, 600).slice(0, 2).forEach((ln, li) => {
          ctx.fillText(ln, 150 + cw + W * 0.06 + 32, H * 0.235 + 108 + i * 52 + li * 26);
        });
      });
      ctx.restore();
      registerRect('weak-col', 150 + cw + W * 0.06, H * 0.235, cw, 360);
    }
  }
  registerHeroObject(String(s.sceneKey ?? 'sw'), 'strong-weak', cw * 2 + W * 0.06, 360, W, H);
  // U6: the hold-event scheduler generalized — one column re-ink per
  // sentence on the strong/weak pair (the evaluation stays a guided read).
  {
    const swEv = holdEventSent(String(s.sceneKey ?? 'sw'), g.sentenceId, g.sentenceT, 2, g.sceneT);
    if (swEv && g.sceneT > 2600) {
      const swRow = holdRow(swEv, 0);
      const ex = 150 + swRow * (cw + W * 0.06);
      ctx.save();
      ctx.globalAlpha = swEv.p * 0.45;
      ctx.strokeStyle = rgba(swRow === 0 ? PALETTE.up : PALETTE.down, 0.9);
      ctx.lineWidth = 2.5;
      roundRect(ctx, ex - 6, H * 0.235 - 6, cw + 12, 372, 14);
      ctx.stroke();
      ctx.restore();
    }
  }
  // U-03: the green/red card semantics keep their guide — cameo beside them
  presenterCameo(g, 150 + cw * 2 + W * 0.06 + 199, SUITE_STAGE, FIGURE_SCALE.cameo, { x: 150 + cw + W * 0.06, y: H * 0.235, w: cw, h: 360 });
  const verdict = s.verdict as string | undefined;
  if (verdict) {
    // U2: was H*0.76 — inside the pill band.
    bandNote(g, verdict, { at: 1700, size: 32, display: true, fill: PALETTE.ink, weight: 600, maxW: W * 0.7 });
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 16 · THE SILOED ADVISERS — four experts, no coordination (siloedAdvisers)
// ═════════════════════════════════════════════════════════════════════════════
export function siloedAdvisers(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? 'Four experts. One question.', { kicker: 'does anyone reconcile the timing?', source: s.source as string });

  const roles = (s.roles as Array<{ label: string; does: string }>) ?? [];
  const n = Math.max(1, roles.length);
  // U1b (Counsellor fix pack — THE ROW CAN NEVER TOUCH THE EDGE): the fixed
  // 120..W-120 runway computed a gap that threw the fourth card past the
  // frame edge (its label truncated to two lines, "MANAGER" dropped). The
  // row is now CENTERED from its own measured width; the gap clamps to
  // [48, 300] so four cards always hold both margins at every camera state.
  const aw = 230;
  // U1b: the gap clamp carries the certified camera worst case (reframe
  // scale 1.12 + drift) — the report's 300-clamp row ends at design 1800,
  // which the reframe pushes to ~1944 on screen (the probe measured it).
  // U-03: the gap clamps tighter so the four-silo row clears the cameo's
  // stage at the frame's right edge.
  const gap = Math.max(48, Math.min(100, (W - 240 - aw * n) / Math.max(1, n - 1)));
  const rowW = aw * n + gap * (n - 1);
  // UPGRADE P2 (visual audit — THE CAMEO OWNS ITS OWN COLUMN): the centered
  // row put card n's right edge at ~1570 and the cameo seat at 1548 — the
  // figure stood ON the last expert card (the "YOUR INVESTMENT MANAGER"
  // label occluded at 1080p, verified in the rendered frame). The row now
  // biases LEFT (min x0 200, centered minus 80) and the seat owns the
  // recovered right column with >= 40px of air to the last card at every
  // certified camera state (whip floor -70, drift +52, reframe +1.12):
  // row right = x0+rowW <= 1490, body envelope = seat ± 85 <= 1705 →
  // worst-case screen right = (1705-960)*1.12+1012 = 1846 < 1920.
  const x0 = Math.max(200, (W - rowW) / 2 - 80);
  const ay = H * 0.40;
  roles.forEach((r, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 340 - i * 380) / 520));
    if (a <= 0) return;
    const ax = x0 + i * (aw + gap);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 22);
    // the silo — a glass column with the role
    card(ctx, ax, ay - 90, aw, 190, { r: 16 });
    // U1b + D1: the label SHRINKS TO FIT over up to three lines instead of
    // being dropped at two ("YOUR INVESTMENT MANAGER" lost its noun); the
    // sub-line rises from 22px dust to 24px.
    let labSize = 29;
    let labLines = wrapText(ctx, r.label, aw - 44, labSize, 700);
    while (labLines.length > 3 && labSize > 24) {
      labSize -= 2;
      labLines = wrapText(ctx, r.label, aw - 44, labSize, 700);
    }
    setFont(ctx, labSize, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    labLines.slice(0, 3).forEach((ln, li) => {
      ctx.fillText(ln, ax + 22, ay - 52 + li * (labSize + 6));
    });
    setFont(ctx, 26, 500, FONT_UI);
    ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
    wrapText(ctx, r.does, aw - 44, 26, 500).slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, ax + 22, ay + 46 + li * 28);
    });
    ctx.restore();
    registerRect(`silo-${i}`, ax, ay - 90, aw, 190);
    // the BROKEN link — a dashed, faded connector between silos
    if (i < n - 1) {
      const la = easeOutCubic(clamp01((g.sceneT - 340 - i * 380 - 260) / 420));
      if (la > 0) {
        ctx.save();
        ctx.globalAlpha = la * 0.55;
        ctx.strokeStyle = rgba(PALETTE.downVivid, 0.9);
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 12]);
        ctx.beginPath();
        ctx.moveTo(ax + aw + 8, ay);
        ctx.lineTo(ax + aw + gap - 8, ay);
        ctx.stroke();
        ctx.restore();
      }
    }
  });
  registerHeroObject(String(s.sceneKey ?? 'silo'), 'silos', W - 240, 190, W, H);
  // U-03: the four-expert chain gets its guide — cameo at the row's end
  // U12 (Market-Standard Visual Audit — FIGURE PLACEMENT PASS): the shipped
  // seat (x0+rowW+180 = 1750) put the pointing hand past the right frame
  // edge at the camera worst case (S-12). The seat clamps to 1548 — the
  // rendered check shows the silo text fully readable, the U8 touch hand
  // still lands ON the card's near edge (reach 57px), and the figure holds
  // the frame at the certified camera worst case.
  presenterCameo(g, Math.min(x0 + rowW + 130, 1680), SUITE_STAGE, FIGURE_SCALE.cameo, { x: x0, y: ay - 90, w: rowW, h: 190 });
  // the ask: who owns the list? — U2: was H*0.72, inside the pill band
  const ask = s.ask as string | undefined;
  if (ask) {
    bandNote(g, ask, { at: 1900, size: 34, display: true, fill: PALETTE.goldDisplay, weight: 600, maxW: W * 0.66 });
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 17 · THE TREND BARS — 39% → 19% (trendBars)
// ═════════════════════════════════════════════════════════════════════════════
export function trendBars(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? (s.titleKicker ? 'The one-firm relationship is dissolving' : 'The trend'), { kicker: s.kicker as string | undefined, source: s.source as string });

  const bars = (s.bars as Array<{ year: string; pct: number; note?: string }>) ?? [];
  // R2 (report Part 4 · value-contrast law, flaw DV-02): a DECLINING series
  // wears the down register — the film's own colour law (jade = up, garnet =
  // down) had the 39% → 19% columns drawn in the jade 'up' family, and
  // finance viewers read jade bars as growth. Benchmark: The Plain Bagel's
  // chart-first restraint — the trend's direction reads in the fill, not
  // only the dashed line.
  const falling = bars.length >= 2 && bars[bars.length - 1].pct < bars[0].pct;
  const seriesTone: 'up' | 'down' = falling ? 'down' : 'up';
  const chartX = 170;
  const chartW = W * 0.42;
  const baseY = H * 0.62;
  const maxV = Math.max(...bars.map((b) => b.pct), 10) * 1.15;
  bars.forEach((b, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 340 - i * 420) / 560));
    if (a <= 0) return;
    const bw2 = 120;
    const bx = chartX + 60 + i * 260;
    const bh = (b.pct / maxV) * (baseY - H * 0.24) * a;
    // the column — glass with the vivid fill
    ctx.save();
    ctx.globalAlpha = a;
    const grad = ctx.createLinearGradient(0, baseY - bh, 0, baseY);
    grad.addColorStop(0, rgba(seriesTone === 'down' ? PALETTE.downVivid : PALETTE.upVivid, 0.75));
    grad.addColorStop(1, rgba(seriesTone === 'down' ? PALETTE.down : PALETTE.up, 0.28));
    ctx.fillStyle = grad;
    roundRect(ctx, bx, baseY - bh, bw2, bh, 10);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.8);
    ctx.lineWidth = 1.5;
    roundRect(ctx, bx, baseY - bh, bw2, bh, 10);
    ctx.stroke();
    // the value on top
    setFont(ctx, 54, 800, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(`${b.pct}%`, bx + bw2 / 2 - 52, baseY - bh - 24);
    // the year under
    setFont(ctx, 28, 700, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.fillText(b.year, bx + 28, baseY + 44);
    if (b.note) {
      setFont(ctx, 26, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.9);
      ctx.fillText(b.note, bx + 2, baseY + 78);
    }
    ctx.restore();
    registerRect(`trend-${i}`, bx, baseY - bh - 40, bw2, bh + 80);
  });
  registerHeroObject(String(s.sceneKey ?? 'trend'), 'trend-bars', chartW + 120, baseY - H * 0.24, W, H);
  // the falling trendline between the columns
  if (bars.length >= 2) {
    const tl = clamp01((g.sceneT - 900) / 700);
    if (tl > 0) {
      ctx.save();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 4;
      ctx.setLineDash([2, 10]);
      const x0 = chartX + 60 + 60;
      const x1 = chartX + 60 + 260 + 60;
      const y0 = baseY - (bars[0].pct / maxV) * (baseY - H * 0.24);
      const y1 = baseY - (bars[1].pct / maxV) * (baseY - H * 0.24);
      ctx.beginPath();
      ctx.moveTo(x0, y0 - 30);
      ctx.lineTo(x0 + (x1 - x0) * tl, y0 - 30 + ((y1 - 30) - (y0 - 30)) * tl);
      ctx.stroke();
      ctx.restore();
    }
  }
  // the side verdict
  // B-01 (Market-Standard Visual Audit — THE FILM'S WORST OCCLUSION): the
  // verdict card sat at 1126-1548 with the host clamped to 1424 — the
  // Counsellor's head and arm RENDERED ON THE CARD, covering the words of
  // the survey caveat ("Survey findings, not a census..."). The card moves
  // left one slot (nx 104) and the host takes the card-free flank at 1600:
  // figure and verdict card keep >= 40px of air at every camera state.
  // F21 (visual audit — THE POINT NEVER TOUCHES THE COPY IT PRESENTS): at
  // the B-01 seat the pointL hand still landed ON the card's right margin
  // (measured fingertip ink at 1487-1512 against the card edge 1503 — the
  // finger touched "provider can be"). The card gains another slot of air
  // (nx 104 → 28): card right edge 1427, fingertip band 1487-1512, cleared
  // air >= 60px — the hand presents the copy from inside its 40-60px band
  // instead of resting on it.
  const note = s.note as string | undefined;
  if (note) {
    const a = easeOutCubic(clamp01((g.sceneT - 1500) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      const nx = chartX + chartW + 28;
      card(ctx, nx, H * 0.28, W * 0.22, 210, { r: 16, glow: rgba(PALETTE.gold, 0.1) });
      setFont(ctx, 26, 600, FONT_UI);
      ctx.fillStyle = PALETTE.inkSoft;
      wrapText(ctx, note, W * 0.22 - 56, 26, 600).slice(0, 5).forEach((ln, li) => {
        ctx.fillText(ln, nx + 28, H * 0.28 + 56 + li * 34);
      });
      ctx.restore();
      registerRect('trend-note', nx, H * 0.28, W * 0.22, 210);
    }
  }
  // S9: the key light lands on the trend panel — the halo carries the rect
  // U1d: the anchor derives from the panel + note card, never from W−165 —
  // the raised gesture holds ≥90px of frame margin at every camera state.
  // B-01: the seat 1424 -> 1600 — the figure clears the verdict card
  // completely (the occlusion dies) and keeps 140px of frame margin.
  // Gesture 'present' -> 'pointL' (panel residual pass): the shipped present
  // extends the near arm to SCREEN RIGHT — at this right-flank seat the
  // presenting hand crossed the frame edge at the drift peak. pointL aims
  // the far arm INTO the chart (the contact verb the scene means anyway).
  const trendRect = { x: chartX, y: H * 0.24, w: chartW + 120, h: baseY - H * 0.24 };
  auditHost(g, 1600, 'pointL', SUITE_STAGE, FIGURE_SCALE.cameo, { look: -0.85, dataRect: trendRect });
}

// ═════════════════════════════════════════════════════════════════════════════
// 18 · THE CONSTRAINT MAP — what must not happen (constraintMap)
// ═════════════════════════════════════════════════════════════════════════════
export function constraintMap(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.88 });
  titleRow(g, (s.title as string) ?? 'The constraint map', { kicker: 'replace the risk score with this', source: s.source as string });

  const constraints = (s.constraints as Array<{ label: string; sub?: string }>) ?? [];
  const cols = 3;
  // U-11: the multi-object stage takes the ladder's WIDE rig, and the grid
  // narrows so the cameo's stage stays clear at the right edge.
  const cw = (W * 0.78 - 220 - 24 * (cols - 1)) / cols;
  const chh = 168;
  constraints.forEach((c, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 320 - i * 220) / 500));
    if (a <= 0) return;
    const cx = 110 + (i % cols) * (cw + 24);
    // U2: rows lift so the band note below clears the caption band's
    // 40px clearance law at the camera worst case.
    const cy = H * 0.24 + Math.floor(i / cols) * (chh + 24);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 20);
    card(ctx, cx, cy, cw, chh, { r: 16 });
    // the seal-number
    setFont(ctx, 40, 700, FONT_DISPLAY);
    ctx.fillStyle = rgba(PALETTE.gold, 0.85);
    ctx.fillText(String(i + 1).padStart(2, '0'), cx + 24, cy + 58);
    setFont(ctx, 29, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, c.label, cw - 52, 29, 700).slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, cx + 24, cy + 100 + li * 34);
    });
    if (c.sub) {
      // U4 (visual review 2026-12 — FEED-SAFETY PASS, flaw MG-2): the card
      // sub-lines requested 26px — grey mush at the 320px twin. 28px, the
      // floor the engine's other data sub-copies already ride.
      setFont(ctx, 28, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      wrapText(ctx, c.sub, cw - 52, 28, 500).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, cx + 24, cy + 138 + li * 30);
      });
    }
    ctx.restore();
    registerRect(`constraint-${i}`, cx, cy, cw, chh);
  });
  registerHeroObject(String(s.sceneKey ?? 'cm'), 'constraint-map', W - 220, Math.ceil(constraints.length / cols) * (chh + 24), W, H);
  // U-03: the constraint map — "instead of a generic risk score" — gets its
  // guide at the WIDE rung (the map owns the frame; he walks its edge)
  presenterCameo(g, 110 + cols * cw + 24 * (cols - 1) + 190, SUITE_STAGE, FIGURE_SCALE.wide, { x: 110, y: H * 0.24, w: cols * cw + 24 * (cols - 1), h: Math.ceil(constraints.length / cols) * (chh + 24) });
  const note = s.note as string | undefined;
  if (note) {
    // U2: was H*0.80 — deep inside the pill band; the shared band instead.
    bandNote(g, note, { at: 2000, size: 31, display: true, fill: PALETTE.ink, weight: 600, maxW: W * 0.7 });
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 19 · THE CONTINUITY MAP — who can act when markets fall (continuityMap)
// ═════════════════════════════════════════════════════════════════════════════
export function continuityMap(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? 'The continuity map', { kicker: 'test it before you need it', source: s.source as string });

  // the hub — "THE RELATIONSHIP" in the center, five spokes
  // U2 (Counsellor fix pack): the bottom spoke shipped at H*0.72 — its card
  // crossed into the caption band and the pill hid it. The map now sits on
  // a symmetric ring whose lowest card bottom is 744 — every spoke above
  // the band, below the title, at every camera state.
  const hubX = W * 0.5;
  const hubY = H * 0.426; // 460
  const hubA = easeOutCubic(clamp01((g.sceneT - 340) / 560));
  ctx.save();
  ctx.globalAlpha = hubA;
  // S-11 (panel pass 4): the 260px hub card fit the 30px label edge-to-edge —
  // 'THE RELATIONSHIP' bled past the rim. The card widens to 280 and the
  // label drops to 28px: the headline sits fully inside the plate.
  // U3 follow-up (visual review 2026-12 — THE HIDDEN TRUNCATION): the
  // truncation-prevention gate caught 'mandate · documents · authority'
  // ellipsizing at the old 224px budget — a live ellipsis the shipped film
  // had been rendering unnoticed. The hub card widens one step (280 → 304)
  // and the sub-line's budget follows (224 → 248): the full words render,
  // measured untruncated by the gate.
  card(ctx, hubX - 152, hubY - 56, 304, 112, { r: 16, glow: rgba(PALETTE.gold, 0.16) });
  setFont(ctx, 28, 700, FONT_UI);
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.fillText('THE RELATIONSHIP', hubX, hubY + 2);
  setFont(ctx, 26, 500, FONT_UI);
  ctx.fillStyle = rgba(PALETTE.inkFaint, 0.9);
  // U3 follow-up (visual review 2026-12): the measured string exceeds even
  // the widened budget — the sub-line WRAPS to two lines inside the card
  // instead of ever ellipsizing (the gate's law: no string ships clipped).
  wrapText(ctx, 'mandate · documents · authority', 248, 26, 500).slice(0, 2).forEach((ln, li) => {
    ctx.fillText(ln, hubX, hubY + 32 + li * 28);
  });
  ctx.textAlign = 'left';
  ctx.restore();
  registerRect('cm-hub', hubX - 152, hubY - 56, 304, 112);
  registerHeroObject(String(s.sceneKey ?? 'cont'), 'continuity-hub', 304, 112, W, H);
  // U-03: the continuity map keeps its symmetric ring; the guide stages at
  // the ring's free left flank and points INTO the hub
  presenterCameo(g, 190, SUITE_STAGE, FIGURE_SCALE.wide, { x: hubX - 152, y: hubY - 56, w: 304, h: 112 });

  const spokes = (s.spokes as Array<{ label: string; sub?: string }>) ?? [];
  const positions: Array<[number, number]> = [
    [W * 0.29, H * 0.287], [W * 0.71, H * 0.287],   // 310 — the top pair
    // B-08 (Market-Standard Visual Audit): the mid pair sat on the guide's
    // sight line to the hub — the pointing arm RENDERED ON the INVESTMENT
    // AUTHORITY node label. The pair drops below the sight line (H 0.50 ->
    // 0.545) and clears the arm by ~28px at every camera state.
    [W * 0.26, H * 0.545], [W * 0.74, H * 0.545],   // 589 — the mid pair, off the sight line
    // QA-sweep fix (visual review 2026-12): the bottom spoke's wrapped
    // sub-line grazed the 2-row caption's 40px clearance band (14px
    // depth at 663.8s). The spoke lifts 16px — card floor 712, the
    // sub rects clear the zone at every caption height.
    [W * 0.5, H * 0.596],                           // 644 — the bottom spoke (card floor 712, sub clear of the caption band)
  ];
  spokes.forEach((sp, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 700 - i * 260) / 480));
    if (a <= 0) return;
    const [px, py] = positions[i % positions.length];
    // the spoke line — champagne, drawing toward the node
    ctx.save();
    ctx.globalAlpha = a * 0.7;
    ctx.strokeStyle = rgba(PALETTE.gold, 0.8);
    ctx.lineWidth = 2.5;
    const mx = hubX + (px + 110 - hubX) * 0.5;
    ctx.beginPath();
    ctx.moveTo(hubX, hubY);
    ctx.lineTo(hubX + (px - hubX) * a, hubY + (py - hubY) * a);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 18);
    ctx.fillStyle = rgba(PALETTE.card, 0.85);
    // S-11 (panel pass 3): the 88px card could not hold a 2-line label plus
    // the sub-line at the 26px floor — descenders touched the sub. The card
    // grows to 96px: label baselines py-16/py+14, sub py+38, descenders 4px
    // inside the card at every wrap.
    // U3 follow-up (visual review 2026-12): the sub-line WRAPS to two lines
    // inside the card (116px tall) instead of ever ellipsizing — the gate's
    // law: no string ships clipped. Floor 728 stays clear of the 772 band.
    roundRect(ctx, px - 110, py - 48, 220, 116, 12);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.8);
    ctx.lineWidth = 1.2;
    roundRect(ctx, px - 110, py - 48, 220, 116, 12);
    ctx.stroke();
    setFont(ctx, 26, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, sp.label, 196, 26, 700).slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, px - 92, py - 16 + li * 30);
    });
    if (sp.sub) {
      setFont(ctx, 26, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.92);
      wrapText(ctx, sp.sub, 196, 26, 500).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, px - 92, py + 34 + li * 28);
        // UPG-6(b): the node sub-lines join the squint sweep's registry.
        registerText(`cm-sub-${i}-${li}`, px - 92, py + 34 + li * 28 - 22, 196, 28);
      });
    }
    ctx.restore();
    registerRect(`spoke-${i}`, px - 110, py - 48, 220, 96);
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// 20 · THE RED FLAGS — investigate further (redFlags)
// ═════════════════════════════════════════════════════════════════════════════
export function redFlags(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? 'Patterns worth a question', { kicker: s.kicker as string | undefined, source: s.source as string });

  const flags = (s.flags as string[]) ?? [];
  const x = 160;
  const w = W * 0.56;
  // U2: the rows clamp higher so the band note below stays clear of the
  // caption band at every flag count.
  // F8 (visual audit — THE NOTE BAND OWNS ITS OWN AIR): at six flags the
  // rows ran to y≈704 and the 2-line band note (top ≈ 632) drew ON the
  // last row plates. The row cap drops 72 → 64 — six rows end at ≈ 626,
  // and the note (size 30, one line at the wider band) keeps >= 40px of
  // vertical air under the rows and clear of the caption zone.
  const y0 = H * 0.215;
  const rowH = Math.min(64, (H * 0.46) / Math.max(1, flags.length));
  // FP3-F4 (premium visual review 2026-12 — BEHIND THE ROWS): the body drew
  // AFTER the flag plates and stood ON them; moved ahead of the rows loop so
  // the pennants overlay him and the left edge reads clean.
  // R5 (report Part 4 · ONE ADVERSARIAL BODY, flaw CD-01): the banker the
  // flags indict steps into the frame at the wide rung, at the frame's
  // LEFT edge — out of the Counsellor's walk-in transit — mirrored to face
  // him ACROSS the rows. The adversarial body the format reference names
  // (Two Cents: two-character staging). Zero new rigs: the shipped 'prof'
  // variant.
  if (String((s as { secondBody?: string }).secondBody ?? '') === 'banker') {
    // SB-1 (visual review 2026-12 — NO GHOSTS IN A PREMIUM FRAME): the
    // banker shipped at the 0.95 MARKER rig — sub-scarf, sub-costume,
    // 'idle'-limp — and read as a pale unfinished mannequin half-clipped
    // at the frame edge ("the client contradicts the Counsellor's own
    // standard"). The adversarial body now stages at the WIDE rung with
    // the prof costume reading (pinstripe vest + garnet tie + flat cap),
    // a COMMITTED pose (crossed arms — the defensive banker) and his
    // envelope fully inside the frame; the name chip below keeps him
    // introduced.
    const bx2 = 96; // clear the flag band (rows start at x=160) + the wide envelope
    subjectHalo(ctx, bx2, SUITE_STAGE - 170 * 1.2 / 2.6, 260, 0.6);
    drawStickmanV2(ctx, bx2, SUITE_STAGE, FIGURE_SCALE.wide, g.t, {
      // SB-1 (review round 2 — THE AUTHORED POSE PASSES THROUGH):
      // poseAt() replaces the authored 'crossed' arms with its generic
      // idle vocabulary (the probe measured lAU -11/rAU 15 instead of
      // the key's -55/+55) — the banker shipped one hanging arm. The
      // key pose object rides directly; the rig's verlet boil keeps it
      // alive.
      pose: POSES.crossed,
      look: 0.85,   // faces screen-right, toward the Counsellor across the flags
      variant: 'prof',
      scarf: false,
    }, 31);
    registerFigure(String(s.sceneKey ?? 'flags') + '-banker', 'banker', 'participant', FIGURE_SCALE.wide, g.H, true);
    // CD-2 / U-5 (fix-run 2026-12 — THE INTRODUCED BODY): the second figure
    // stood at the frame edge with no name and no narration cue — at feed
    // scale it read as a rendering ghost ("an unintroduced body is worse
    // than no body"). The VO names him on his entrance sentence, and the
    // scene now does the same: a champagne name chip — THE BANKER — above
    // his shoulder for the visit's first 1.9s (Suite chip language: dark
    // glass, gold hairline, gold-diamond mark). Kept LEFT of the flag band
    // (x < 160) so the name never plates the rows it indicts.
    {
      const chipA = easeOutCubic(clamp01((g.sceneT - 350) / 420))
        * (1 - easeOutCubic(clamp01((g.sceneT - 1550) / 350)));
      if (chipA > 0.01) {
        const cw2 = 128, ch2 = 66, cx2 = 26, cy2 = 388;
        ctx.save();
        ctx.globalAlpha = chipA;
        ctx.fillStyle = rgba(PALETTE.card, 0.82);
        roundRect(ctx, cx2, cy2, cw2, ch2, 14);
        ctx.fill();
        ctx.strokeStyle = rgba(PALETTE.gold, 0.55);
        ctx.lineWidth = 1.5;
        roundRect(ctx, cx2, cy2, cw2, ch2, 14);
        ctx.stroke();
        ctx.save();
        ctx.translate(cx2 + 18, cy2 + ch2 / 2);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = PALETTE.goldDisplay;
        ctx.fillRect(-4.5, -4.5, 9, 9);
        ctx.restore();
        ctx.textBaseline = 'middle';
        // U4 / AR-2 (visual review 2026-12 — THE TYPE FLOOR IS THE LAW): the
        // name chip rode 22px — the exact sub-floor set the novelty log
        // printed as a warning that rendered anyway. The chip's label lifts
        // to the 26px tertiary floor (the chip grows to fit).
        setFont(ctx, 26, 700, FONT_UI);
        ctx.fillStyle = PALETTE.goldDisplay;
        ctx.fillText('THE', cx2 + 34, cy2 + 24);
        ctx.fillText('BANKER', cx2 + 34, cy2 + 48);
        ctx.textBaseline = 'alphabetic';
        ctx.restore();
        registerRect('banker-intro-chip', cx2, cy2, cw2, ch2 + 4);
      }
    }
  }
  flags.forEach((f, i) => {
    // CM-2: the flags arrive on the SNAP personality — the alarm lands
    // almost immediately, the warning reads at a glance (the ledger's
    // settle curve blunted the flag's urgency).
    const a = easeSnap(clamp01((g.sceneT - 320 - i * 260) / 480));
    if (a <= 0) return;
    const y = y0 + i * (rowH + 8);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 16);
    // the flag marker — a garnet pennant
    ctx.fillStyle = rgba(PALETTE.down, 0.28);
    roundRect(ctx, x, y, w, rowH, 10);
    ctx.fill();
    ctx.fillStyle = rgba(PALETTE.downVivid, 0.9);
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 14);
    ctx.lineTo(x + 44, y + 22);
    ctx.lineTo(x + 22, y + 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.downVivid, 0.7);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 22, y + 14);
    ctx.lineTo(x + 22, y + rowH - 14);
    ctx.stroke();
    setFont(ctx, 28, 600, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(f, x + 62, y + rowH / 2 + 9, w - 80);
    ctx.restore();
    registerRect(`flag-${i}`, x, y, w, rowH);
  });
  registerHeroObject(String(s.sceneKey ?? 'flags'), 'red-flags', w, flags.length * (rowH + 8), W, H);
  // U-03: the red-flag pattern gets its guide — cameo beside the rows
  // R-9: the stakes beat's reaction window blends the shipped shock key on
  // the cameo's face (the pack's A-5/B-8 coverage), carried by the scene's
  // own reactionAt() clock.
  presenterCameo(g, x + w + 195, SUITE_STAGE, FIGURE_SCALE.cameo, { x, y: y0, w, h: flags.length * (rowH + 8) });
  // AN-1 (Premium Visual Review 2026-12 — THE COMPLETE-PANEL TAIL): the
  // flags' build completes early on the scene clock; the tail pulse keeps
  // one champagne sweep through the panel across the beat's last 2.6s.
  buildTailPulse(g, x, y0, w, rowH, flags.length, 8, g.sceneT > 320 + (flags.length - 1) * 260 + 480);
  // R-4 (market-standard visual audit — THE HOLD-EVENT SCHEDULER): the
  // pennant re-glint (a 3px underline) is retired; one scheduler fires a
  // REAL row-level event every 5.2s — a garnet-to-gold row wash or a rule
  // sweep the eye parses on the conviction hold.
  {
    const ev = holdEventSent(String(s.sceneKey ?? 'flags'), g.sentenceId, g.sentenceT, flags.length, g.sceneT); // R1: the sentence-keyed helper replaces the wall clock at the redFlags site
    if (ev && ev.kind === 'rowHighlight') {
      const fy2 = y0 + ev.row * (rowH + 8);
      ctx.save();
      ctx.globalAlpha = ev.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.42);   // champagne row wash (the eye parses gold on navy)
      roundRect(ctx, x - 10, fy2 - 5, w + 20, rowH + 10, 10);
      ctx.fill();
      ctx.restore();
    } else if (ev && ev.kind === 'ruleSweep') {
      const fy2 = y0 + ev.row * (rowH + 8);
      ctx.save();
      ctx.globalAlpha = ev.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.42);
      roundRect(ctx, x - 10, fy2 - 5, w + 20, rowH + 10, 10);
      ctx.fill();
      ctx.restore();
      goldRule(ctx, x + 52, fy2 + rowH + 1, Math.min(240, w - 80) * easeOutCubic(ev.p), ev.p, { h: 3 });
    } else if (ev && ev.kind === 'numeralGlint') {
      const fy2 = y0 + ev.row * (rowH + 8);
      ctx.save();
      ctx.globalAlpha = ev.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.42);
      roundRect(ctx, x - 10, fy2 - 5, w + 20, rowH + 10, 10);
      ctx.fill();
      ctx.restore();
    }
  }
  const note = s.note as string | undefined;
  if (note) {
    // U2: was H*0.83 — deep inside the pill band.
    // S16 (Market-Standard Visual Audit — PULL-LINE CLEARANCE): the note's
    // default band ran under the guide's legs ("the figure's leg + hanging
    // mitten sit directly above 'review'"). The band now bounds short of
    // the cameo's registered left extent (>= 40px of air).
    // P9 (visual audit — FEED LEGIBILITY FLOOR): the band note rides the
    // 30px data-scene floor, and the wider maxW keeps the caveat on ONE
    // line so the vertical air under the rows survives.
    bandNote(g, note, { at: 2100, size: 30, maxW: W * 0.62 });
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 21 · THE TWO-COLUMN VERDICT — investigate vs good practice (greenFlags)
// ═════════════════════════════════════════════════════════════════════════════
export function greenFlags(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.88 });
  titleRow(g, (s.title as string) ?? 'The pattern test', { kicker: 'two columns, one verdict', source: s.source as string });

  const cols = (s.cols as Array<{ title: string; items: string[]; tone: Tone }>) ?? [];
  const cw = W * 0.335;
  cols.forEach((c, i) => {
    // CM-2: the verdict columns arrive on the SNAP personality — the
    // green-flag contrast lands immediately (the alarm curve's positive
    // twin), not the shared easeOutCubic.
    const a = easeSnap(clamp01((g.sceneT - 340 - i * 420) / 540));
    if (a <= 0) return;
    const cx = 150 + i * (cw + W * 0.06);
    const cy = H * 0.225;
    const chh = Math.min(380, 90 + c.items.length * 52);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 24);
    card(ctx, cx, cy, cw, chh, { r: 18, glow: c.tone === 'up' ? rgba(PALETTE.up, 0.14) : undefined });
    const tn = TONE(c.tone);
    ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.9);
    roundRect(ctx, cx, cy, cw, 7, 3);
    ctx.fill();
    kickText(ctx, c.title.toUpperCase(), cx + 30, cy + 52, { size: 26, fill: tn.vivid ?? tn.main, spacing: 4 });
    c.items.slice(0, 6).forEach((it, ii) => {
      const ia = easeOutCubic(clamp01((g.sceneT - 560 - i * 420 - ii * 160) / 420));
      if (ia <= 0) return;
      ctx.save();
      ctx.globalAlpha = ia;
      // the marker — jade diamond / garnet flag
      ctx.save();
      ctx.translate(cx + 40, cy + 100 + ii * 52);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.9);
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
      setFont(ctx, 26, 600, FONT_UI);
      ctx.fillStyle = PALETTE.ink;
      const lines = wrapText(ctx, it, cw - 92, 26, 600);
      lines.slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, cx + 62, cy + 108 + ii * 52 + li * 26);
      });
      ctx.restore();
    });
    ctx.restore();
    registerRect(`gf-${i}`, cx, cy, cw, chh);
  });
  registerHeroObject(String(s.sceneKey ?? 'gf'), 'green-flags', cw * 2 + W * 0.06, 420, W, H);
  // U-03: the paired verdict cards keep their guide — cameo beside them
  presenterCameo(g, 150 + cw * 2 + W * 0.06 + 199, SUITE_STAGE, FIGURE_SCALE.cameo, { x: 150 + cw + W * 0.06, y: H * 0.225, w: cw, h: 420 });
  // U3d: the column's verdict marker re-glints once per ~6s.
  if (cols.length && g.t > 2400) {
    const p = microPulse(String(s.sceneKey ?? 'gf'), g.t);
    if (p > 0) {
      const it = pulseItem(String(s.sceneKey ?? 'gf'), g.t, 6000, cols.length);
      const cx = 150 + it * (cw + W * 0.06);
      goldRule(ctx, cx, H * 0.225, cw, p, { h: 5 });
    }
  }
  const verdict = s.verdict as string | undefined;
  if (verdict) {
    // U2: was H*0.80 — deep inside the pill band.
    bandNote(g, verdict, { at: 2000, size: 31, display: true, fill: PALETTE.goldDisplay, weight: 600, maxW: W * 0.72 });
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 22 · THE RENEWAL BRIEF — six things on one page (renewalBrief)
// ═════════════════════════════════════════════════════════════════════════════
export function renewalBrief(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.88, bokeh: 0.45 });
  titleRow(g, (s.title as string) ?? 'The one-page renewal brief', { kicker: 'ask for it, build it live' });

  const items = (s.items as Array<{ label: string; sub?: string }>) ?? [];
  const cols = 2;
  const cw = (W * 0.56 - 24) / cols;
  // U2: rows clamp so the brief's third row clears the caption band's
  // clearance law at the camera worst case.
  const chh = Math.min(140, (H * 0.42) / Math.ceil(Math.max(1, items.length) / cols));
  items.forEach((it, i) => {
    // CM-2: the brief's cards arrive on the DRIFT personality (a long slow
    // rise — the page turns), not the shared easeOutCubic.
    const a = easeDrift(clamp01((g.sceneT - 340 - i * 260) / 500));
    if (a <= 0) return;
    const cx = 130 + (i % cols) * (cw + 24);
    const cy = H * 0.215 + Math.floor(i / cols) * (chh + 20);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 20);
    ctx.fillStyle = rgba(PALETTE.card, 0.8);
    roundRect(ctx, cx, cy, cw, chh, 14);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.8);
    ctx.lineWidth = 1.2;
    roundRect(ctx, cx, cy, cw, chh, 14);
    ctx.stroke();
    // the brief's ordinal — a champagne diamond
    ctx.save();
    ctx.translate(cx + 34, cy + 40);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = rgba(PALETTE.gold, 0.9);
    ctx.fillRect(-9, -9, 18, 18);
    ctx.restore();
    setFont(ctx, 27, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, it.label, cw - 96, 27, 700).slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, cx + 62, cy + 44 + li * 32);
    });
    if (it.sub) {
      setFont(ctx, 26, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.92);
      ctx.fillText(it.sub, cx + 62, cy + chh - 24, cw - 90);
    }
    ctx.restore();
    registerRect(`brief-${i}`, cx, cy, cw, chh);
  });
  // U3d: one brief row re-underline per ~6s (the six-card page held still).
  // R-4 (market-standard visual audit): the underline retires for the
  // hold-event scheduler — a REAL card-level event every 5.2s.
  {
    const ev = holdEventSent(String(s.sceneKey ?? 'brief'), g.sentenceId, g.sentenceT, items.length, g.sceneT); // R1: the sentence-keyed helper replaces the wall clock at the brief site
    if (ev && ev.kind === 'rowHighlight') {
      const bx = 130 + (ev.row % cols) * (cw + 24);
      const by = H * 0.215 + Math.floor(ev.row / cols) * (chh + 20);
      ctx.save();
      ctx.globalAlpha = ev.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.42);   // champagne row wash (the eye parses gold on navy)
      roundRect(ctx, bx - 10, by - 8, cw + 20, chh + 16, 14);
      ctx.fill();
      ctx.restore();
    } else if (ev && ev.kind === 'ruleSweep') {
      const bx = 130 + (ev.row % cols) * (cw + 24);
      const by = H * 0.215 + Math.floor(ev.row / cols) * (chh + 20);
      ctx.save();
      ctx.globalAlpha = ev.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.42);
      roundRect(ctx, bx - 10, by - 8, cw + 20, chh + 16, 14);
      ctx.fill();
      ctx.restore();
      goldRule(ctx, bx, by + chh + 2, cw * easeOutCubic(ev.p), ev.p, { h: 3 });
    } else if (ev && ev.kind === 'numeralGlint') {
      const bx = 130 + (ev.row % cols) * (cw + 24);
      const by = H * 0.215 + Math.floor(ev.row / cols) * (chh + 20);
      ctx.save();
      ctx.globalAlpha = ev.p * 0.5;
      ctx.fillStyle = rgba(PALETTE.gold, 0.42);
      roundRect(ctx, bx - 10, by - 8, cw + 20, chh + 16, 14);
      ctx.fill();
      ctx.restore();
    }
  }
  registerHeroObject(String(s.sceneKey ?? 'brief'), 'renewal-brief', W * 0.56, Math.ceil(items.length / cols) * (chh + 20), W, H);
  // S9: the halo carries the brief panel — the light lands on the data
  const briefRect = { x: 130, y: H * 0.245, w: W * 0.56, h: Math.ceil(items.length / cols) * (chh + 20) };
  // U1d: the anchor derives from the brief panel's edge — never W−175 (the
  // shipped staging parked him half into the frame's right margin).
  auditHost(g, briefRect.x + briefRect.w + 205, 'present', SUITE_STAGE, FIGURE_SCALE.cameo, { look: -0.8, dataRect: briefRect });
}

// ═════════════════════════════════════════════════════════════════════════════
// 23 · THE FOUR DOORS — renew / renegotiate / restructure / replace
// ═════════════════════════════════════════════════════════════════════════════
export function fourDoors(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  titleRow(g, (s.title as string) ?? 'One of four decisions', { kicker: 'the renewal meeting' });

  // S7 (Market-Standard Visual Audit): the four doors lay out CENTERED in
  // the camera-safe band — the old full-width row (110..1810) put REPLACE
  // under the entry whip and the tripod push, clipped at the frame edge on
  // the film's payoff beat. Centered at 350px doors, the row holds ≥90px of
  // edge margin at every certified camera state, and the chapter pullback
  // now reveals breathing room instead of a crop.
  const doors = (s.doors as Array<{ label: string; because: string; tone: Tone }>) ?? [];
  const dw = 350;
  const dgap = 18;
  const rowW = doors.length * dw + Math.max(0, doors.length - 1) * dgap;
  const dx0 = (W - rowW) / 2;
  // U3b (Counsellor fix pack — THE NARRATED DOOR STANDS UP): the decision
  // climax held ONE framing for ~27s while the narration walked
  // RENEW→RENEGOTIATE→RESTRUCTURE→REPLACE — a slide, not a sequence. The
  // sentence now PICKS its door (deterministic hash, per the audit's
  // prescription): the picked door lifts 10px with a gold rule sweep, the
  // other three dim to 0.55 — four acts, one per sentence.
  // U3b + U-03: the door the narration NAMES stands up — sentence-keyed
  // (0 = the enumeration lead-in: all four doors lit; 1..4 = RENEW /
  // RENEGOTIATE / RESTRUCTURE / REPLACE), so the lift, the gold rule and
  // the presenter's pointing hand all agree with the VO (the report's
  // "point at RENEGOTIATE when the VO names it"; the old hash pick ignored
  // which door the sentence actually names).
  const sentIdx0 = g.sentenceId ? Number(g.sentenceId.split('-')[2]) || 0 : 0;
  const activeIdx = sentIdx0 === 0 ? -1 : Math.min(doors.length - 1, sentIdx0 - 1);
  doors.forEach((d, i) => {
    const a = easeOutCubic(clamp01((g.sceneT - 360 - i * 340) / 540));
    if (a <= 0) return;
    const dx = dx0 + i * (dw + dgap);
    const dy = H * 0.27;
    const dh = 330;
    const active = i === activeIdx;
    const lift = active ? -10 * easeOutCubic(clamp01(g.beatT / 700)) : 0;
    const dim = activeIdx === -1 ? 1 : active ? 1 : 0.55;
    // R-5 (market-standard visual audit — ENTRANCE-FILL DISCIPLINE, fixes
    // B-2): the payoff's door panels were visible as EMPTY navy cards for
    // ~1.2s before their labels read — the 'loading' tell on the film's
    // most screenshot-able beat. The label/rule/because text now lands on
    // the fillLeadAlpha law — textAlpha ≥ cardAlpha + 0.18 from 120ms — so
    // a door panel is never visible without its content (C3's
    // content-leads-container guarantee; the text still renders above the
    // card body so the z-order is unchanged).
    const ta = fillLeadAlpha(g.t, a);
    // U-5 (fix-run 2026-12 — THE DOOR PULL): the narrated door OPENS under
    // the hand — during the cameo's touch window the panel shears about its
    // bottom hinge (the drawn door's own pull), the handle leads the move.
    // The enumerated door row becomes the decision ritual: hand grips
    // handle, door answers. Pure function of (g, i) — scrub-safe.
    const pullP = active ? touchWindowP(g) : 0;
    ctx.save();
    ctx.globalAlpha = a * dim;
    ctx.translate(0, (1 - a) * 28 + lift);
    if (pullP > 0.01) {
      ctx.translate(dx, dy + dh);            // the hinge — bottom-left
      ctx.transform(1, 0, -0.045 * pullP, 1, 0, 0);
      ctx.translate(-dx, -(dy + dh));
    }
    // the door — a tall glass panel with the word set large
    card(ctx, dx, dy, dw, dh, { r: 16, glow: d.tone === 'gold' ? rgba(PALETTE.gold, 0.16) : undefined });
    const tn = TONE(d.tone);
    // the lintel — a champagne top bar
    ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.85);
    roundRect(ctx, dx, dy, dw, 7, 3);
    ctx.fill();
    ctx.globalAlpha = ta * dim;
    setFont(ctx, 44, 800, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    wrapText(ctx, d.label, dw - 40, 44, 800).slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, dx + dw / 2, dy + 96 + li * 48);
    });
    goldRule(ctx, dx + dw / 2 - 60, dy + 152, 120, ta, { h: 3 });
    if (active) {
      // the narrated door's rule sweeps in the door's own tone
      goldRule(ctx, dx, dy + dh + 12, dw, clamp01(g.beatT / 900), { h: 4, color: tn.vivid ?? tn.main });
    }
    // U4 (visual review 2026-12 — FEED-SAFETY PASS, flaw MG-2): the doors'
    // because-line rode 26px — below the engine's own data sub-copy floor.
    // 28px so the payoff beat's reasoning survives the 320px twin.
    setFont(ctx, 28, 500, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.textAlign = 'left';
    wrapText(ctx, d.because, dw - 52, 28, 500).slice(0, 4).forEach((ln, li) => {
      ctx.fillText(ln, dx + 26, dy + 206 + li * 32);
      // U4/AR-2: the reasoning lines join the squint sweep's registry —
      // the gate now MEASURES the payoff beat's sub-copy instead of it
      // living outside the law (the panel's ungated-text catch).
      registerText(`door-${i}-${li}`, dx + 26, dy + 206 + li * 32 - 22, dw - 52, 28);
    });
    // the handle — a champagne grip at the door's mid-right edge (the
    // pull height a hand actually uses; U-5's contact targets it)
    ctx.fillStyle = rgba(PALETTE.goldDisplay, 0.9);
    ctx.beginPath();
    ctx.arc(dx + dw - 26, dy + dh * 0.52, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.restore();
    registerRect(`door-${i}`, dx, dy + lift, dw, dh);
  });
  registerHeroObject(String(s.sceneKey ?? 'doors'), 'four-doors', rowW, 330, W, H);
  if (g.t > 1900) microShake(g.t, 1900, 7);
  // ── U-03 / F-03: THE PAYOFF GETS ITS PRESENTER ────────────────────────
  // The audit's single most expensive absence: "the film's most important
  // beat, the four-door decision, is a camera push over four cards with no
  // hand pointing at the chosen door." The Counsellor draws at the HERO
  // rung beside the door row, counts the doors on the enumeration lead-in
  // (count1 → the keyed count family) and POINTS AT THE DOOR THE
  // NARRATION IS ON — the same hash-picked active door the card state
  // already rides, so hand and card agree.
  {
    const sentIdx = sentIdx0;
    const px = W * 0.95;
    const groundY = SUITE_STAGE;
    // sentence 0 counts the doors (the keyed count family); each named
    // sentence aims at its own door
    const countGesture = ['present', 'count1', 'count2', 'count3'][Math.min(3, sentIdx)];
    const active = Math.min(doors.length - 1, Math.max(0, activeIdx));
    const doorRect = { x: dx0 + active * (dw + dgap), y: H * 0.27, w: dw, h: 330 };
    const target = { x: doorRect.x + doorRect.w / 2, y: doorRect.y + doorRect.h / 2 };
    const gesture = sentIdx === 0 ? countGesture : pickPointPose(px, groundY, FIGURE_SCALE.hero, target);
    const pose = Stickman.poseAt(g.t, {
      gesture,
      speaking: g.speaking, seed: 7, sentenceId: g.sentenceId,
      prevSentenceId: g.prevSentenceId, sentenceT: g.sentenceT,
      wordTimes: g.wordTimes, words: g.wordTexts,
    });
    const rP = reactionAt(String(s.sceneKey ?? ''), g.t, g.d);
    // U-5 (fix-run 2026-12 — THE DOOR ANSWERS): the pull verb renders as
    // the DOOR'S OWN response — the narrated panel shears about its hinge
    // and the handle leads (the block above), on the same touch window.
    // The hand itself keeps the film's certified point verb at the 40-60px
    // clearance band: the hero-rung contact pull rendered the arm ACROSS
    // the door's face (convicted on the rendered frame at 756.9s — the
    // grip + contact shadow sat ON the REPLACE label), so the physical
    // read lives in the door, not in a hero-scale reach across it.
    subjectHalo(ctx, px, groundY - 250, 440, 0.8);
    drawStickmanV2(ctx, px, groundY, FIGURE_SCALE.hero, g.t, {
      pose,
      // the doors sit to the figure's LEFT: the rig MIRRORS (flip) so the
      // near arm aims left naturally — the unflipped solve swept the right
      // arm over the head and off-frame (caught on the first AFTER render).
      flip: true,
      look: 0.85,
      // R4: the decision close-up's face rides the same reaction window
      // (faceScale travel 1.45, reaction-only).
      faceScale: 1 + rP * 0.45,
      talk: g.speaking ? talkAt(g.beatT, g.wordTimes) : 0,
    // U-3 (fix-run 2026-12 — THE FACE ACTS): the beat's voStyle clock drives
    // the brow band + mouth register (reveal/urgent lift + arch, quote
    // presses the line) — the same direction the TTS rate/pitch ride.
    voStyle: g.beat.voStyle,
      wordTexts: g.wordTexts,
      wordTimes: g.wordTimes,
      beatT: g.beatT,
      subject: true,
      hostBody: true,
      // P2 (the render sweep — THE MIRRORED LEFT-POINTING ELBOW): the rig
      // MIRRORS (flip), so this screen-left aim is a rig-space RIGHT-point —
      // and the F-07 doctrine (bend -1 = elbow down on a solved point) must
      // flip WITH the rig. The shipped bend: 1 folded the elbow UP here (the
      // upper arm rode high, the forearm dropped onto the door — the wing
      // the BEFORE_P2 render convicts); bend -1 seats the elbow below the
      // shoulder→hand line. The UNFLIPPED audit sites are the mirror case:
      // there the solver default (+1) is already the natural sign (the
      // controlled bend matrix, tools/probe-p2-bend.mjs — bend -1 wings an
      // unflipped left point at every target height), so they stay default.
      pointAt: { ...doorRect, hand: 'point', strength: 1, bend: -1 },
      jaw2x: rP > 0.4 ? 1.4 : 1,
      jawBoost: rP > 0.4,
    }, 7);
    registerFigure(String(s.sceneKey ?? 'doors'), 'doors-host', 'subject', FIGURE_SCALE.hero, g.H, true);
    declareHostContact(`doors-host@${Math.round(px)}`);
    // P-1 (Market-Standard Visual Audit — THE FOURDOORS ENVELOPE): the hero
    // figure points ACROSS the door row — its certified body envelope
    // grazes the row's last door and the row's own card plate. The pointed
    // door IS the designed contact (hand + door agree with the VO), so the
    // guard models it as one: the door rect and the card plate it sits on.
    if (doors.length) {
      const adx = dx0 + active * (dw + dgap);
      const ady = H * 0.27;
      declareHostContact(`door-${active}`, `card@${Math.round(adx)},${Math.round(ady)}`);
    }
  }
  const note = s.note as string | undefined;
  if (note) {
    // U2: was H*0.78 — inside the pill band.
    bandNote(g, note, { at: 2100, size: 27 });
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// 24 · THE JOURNEY CHART (Suite edition of chartJourney — reused by ch4)
// ═════════════════════════════════════════════════════════════════════════════
export function suiteJourney(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  auditBg(g, { strength: 0.9 });
  const points = (s.points as Array<[number, number]>) ?? [];
  const title = (s.title as string) ?? 'The benchmark';
  const bottom = titleRow(g, title, { kicker: s.kicker as string | undefined, source: s.source as string });

  const px = 150;
  const pw = W * 0.60;
  const py = bottom + 30;
  const ph = H * 0.52;
  const glow = rgba(PALETTE.upVivid, 0.28);
  lineChart(ctx, {
    x: px, y: py, w: pw, h: ph,
    series: [{ name: 'benchmark', points, tone: 'up' }],
    p: clamp01(g.t / 2400),
    t: g.t,
    band: s.band as { from: number; to: number; label: string } | undefined,
  });
  registerRect('suite-journey', px, py, pw, ph);
  registerHeroObject(String(s.sceneKey ?? 'journey'), 'journey', pw, ph, W, H);
  // the reveal glow — one soft bloom when the pen finishes
  if (g.t > 2400 && g.t < 3200) {
    impactRing(ctx, px + pw - 40, py + 80, g.t, 2400, 150, 1, PALETTE.gold);
  }
  void glow;
}

// silence the unused-import lint while keeping the kit available
void landPulse;
void easeInOutSine;
void registerPill;
void drawK3D;
void sparkles;
void depthShift;
void toneRoom;
void deskRule;
