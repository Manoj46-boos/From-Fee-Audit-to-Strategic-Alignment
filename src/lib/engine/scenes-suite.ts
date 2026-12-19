/**
 * THE SUITE SCENES — presenter & statement layer.
 *
 * The Counsellor: the suited presenter at his three stage blocks, staged
 * editorially (figure left, type column right), with the Suite's glass
 * and champagne materials. Statement scenes slam Playfair ivory type on
 * the dark rooms. Every drawer takes only SceneCtx and reads its props
 * from g.s — the same contract the whole engine shares.
 */

import { clamp01, easeInOutSine, easeOutCubic, easeOutQuad, fmtCountUp, hashStr, landPulse } from './easing';
import { PALETTE, TONE, card, chip, chipWidth, rgba, roundRect, setFont, glowBlob, paintBg, scenePlate, chapterFamily, FONT_DISPLAY, FONT_UI, CAPTION_ZONE_TOP, TYPE_FLOOR, goldRule, kicker as kickText, mixHex, ellipsize } from './theme';
import { bokehField, drawK3D, softBloom, kMotifs, lightRays, slideUp, subjectHalo, microShake, impactRing, depthShift, camState } from './effects';
import { Stickman, POSES, blendPose, walkIn, nodPulse, accentPulse, launchPulse, walkSmear, take, heroTake, gestureForSentence, stanceVariance, Pose } from './stickman';
import { drawStickmanV2, talkAt, armIk, LEG_GEOMETRY } from './stickman-v2';
import { SceneCtx, declareOnScreenHeadline, reactionAt } from './scene-context';
import { pivotTakeStart, stageMoves, stageRestIdx, stageStartIdx } from './pivots';
import { wrapText } from './charts';
import { registerRect, registerText, declareHostContact, declareSourceBound } from './collision';
import { registerFigure, hostScaleRig, FIGURE_SCALE } from './scale-law';
import { registerHeroObject } from './composition';
import { resolveProp } from './scene-props';
import { microPulse } from './micropulse';
import { statCard } from './charts';
import { presenterCameo } from './scenes-audit';
// U3 + U9 (visual review 2026-12): the window dressing, the chapter-matched
// window tone and the scene-wide face mood — the review's delivered helpers.
import { windowLightDressing, windowToneFor } from './upgrade-v2';
import { faceMoodFor, FACE_MOOD_REGISTER } from './scene-context';

/** R-3 iteration — the split blend: `armKeys` ride `armT` (the beat's gesture
 *  still owns them); everything that defines the SILHOUETTE's weight (legs,
 *  pelvis, lean, shoulders, head) rides `stanceT`. */
const STANCE_ARM_KEYS = new Set(['lAU', 'lAL', 'rAU', 'rAL', 'lHand', 'rHand']);
function twoBandBlend(base: Pose, stance: Pose, armT: number, stanceT: number): Pose {
  const o = {} as Pose;
  (Object.keys(base) as (keyof Pose)[]).forEach((k) => {
    const av = base[k], bv = stance[k];
    if (typeof av === 'string' || typeof bv === 'string') {
      (o as unknown as Record<string, unknown>)[k] = stanceT < 0.5 ? (av ?? bv) : (bv ?? av);
      return;
    }
    const t = STANCE_ARM_KEYS.has(String(k)) ? armT : stanceT;
    (o as unknown as Record<string, unknown>)[k] = (av ?? 0) + ((bv ?? 0) - (av ?? 0)) * t;
  });
  return o;
}

// ── THE COUNSELLOR'S STAGE ───────────────────────────────────────────────────
export const HOST_GROUND = 1080 * 0.655;
// U-11: the host rig IS the ladder's hero rung — no per-scene floats.
export const HOST_SCALE = FIGURE_SCALE.hero;
const HOST_BLOCKS = [1920 * 0.245, 1920 * 0.31, 1920 * 0.375];
const D2R = Math.PI / 180; // the rig's degree convention (A-4 perch thigh solve)

type Tone = 'up' | 'down' | 'gold' | 'neutral';

/** The Suite room painter every scene in this file shares. */
function suiteBg(
  g: SceneCtx,
  opts: { strength?: number; bokeh?: number; rays?: boolean; furniture?: boolean; windowSide?: 'left' | 'right'; windowAlpha?: number } = {}
): void {
  const { strength = 0.8, bokeh = 0.8, rays = false } = opts;
  paintBg(g.ctx, g.W, g.H, g.t, g.chapterTone);
  // R-7: the tone passes through uncast — 'steel' must reach the room plate
  // BP-1/AR-1 (visual review 2026-12): the host suite asks for furniture too
  // — the family's desk/console/rail re-declares for every scene that opts in.
  scenePlate(g.ctx, g.W, g.H, g.chapterTone ?? 'neutral', strength, chapterFamily(g.chapterIdx), { furniture: opts.furniture ?? true });
  // U3 (visual review 2026-12 — THE WINDOW): the host suite's LEFT upper
  // band (x 40-420, y 120-430) is the empty wall the review measured — the
  // mullioned window band fills it, tone-matched per chapter.
  windowLightDressing(g.ctx, g.W, g.H, g.sceneT, {
    side: opts.windowSide ?? 'left',
    alpha: opts.windowAlpha ?? 0.20,
    tone: windowToneFor(g.chapterTone),
  });
  if (bokeh > 0) {
    bokehField(g.ctx, g.W, g.H, g.t, { intensity: bokeh, seed: 5 });
  }
  if (rays) {
    lightRays(g.ctx, g.W, g.H, g.t, { alpha: 0.5 });
  }
}

/** The Suite's serif headline block: kicker + Playfair headline + rule. */
function headlineBlock(
  g: SceneCtx,
  x: number,
  y: number,
  maxW: number,
  headline: string,
  sub?: string,
  kick?: string
): { bottomY: number; headlineH: number } {
  const ctx = g.ctx;
  let cy = y;
  if (kick) {
    kickText(ctx, kick.toUpperCase(), x, cy, { size: 30, fill: PALETTE.goldInk, spacing: 5 });
    cy += 52;
  }
  // the Playfair headline — auto-shrink to the column, ≤3 wrapped lines
  const words = headline.split('\n');
  const lines: string[] = [];
  const measure = (sz: number): string[] => {
    setFont(ctx, sz, 700, FONT_DISPLAY);
    const ls: string[] = [];
    for (const wLine of words) {
      let cur = '';
      for (const w of wLine.split(' ')) {
        const cand = cur ? `${cur} ${w}` : w;
        if (ctx.measureText(cand).width > maxW && cur) {
          ls.push(cur);
          cur = w;
        } else cur = cand;
      }
      if (cur) ls.push(cur);
    }
    return ls;
  };
  let size = 84;
  const lines0 = measure(size);
  lines.push(...lines0);
  while (lines.length > 3 && size > 56) {
    size -= 4;
    lines.length = 0;
    lines.push(...measure(size));
  }
  const slide = slideUp(g.t, 620, 40);
  ctx.save();
  ctx.translate(0, slide.dy);
  ctx.globalAlpha = slide.a;
  lines.forEach((ln, i) => {
    setFont(ctx, size, 700, FONT_DISPLAY);
    // the Suite headline: ivory with the key words riding champagne
    ctx.fillStyle = i === 1 && lines.length > 1 ? PALETTE.goldDisplay : PALETTE.ink;
    ctx.fillText(ln, x, cy + size + i * (size + 14));
  });
  ctx.restore();
  registerText('headline', x, cy - 10, maxW, lines.length * (size + 14) + 20);
  declareOnScreenHeadline(lines.join(' '));
  cy += lines.length * (size + 14) + 8;
  // the gold rule — the Suite's engraved divider
  goldRule(ctx, x, cy + 14, 210, clamp01(g.t / 700), { h: 5 });
  cy += 44;
  if (sub) {
    setFont(ctx, 34, 500, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    const subLines = wrapText(ctx, sub, maxW, 34, 500);
    subLines.slice(0, 3).forEach((ln, i) => {
      ctx.fillText(ln, x, cy + 40 + i * 46);
    });
    cy += 40 + Math.min(3, subLines.length) * 46;
  }
  return { bottomY: cy, headlineH: lines.length * (size + 14) };
}

/** The side-host staging helper — the smaller figure beside data scenes.
 *  S1+S2+S9 (Market-Standard Visual Audit): the helper carries the contact
 *  verb (the fingertip/palm lands on the presented panel's clearance band),
 *  the key-light target (the halo's pool falls ON the panel's face), and
 *  the S1 law — call sites stage the figure INSIDE the frame with air
 *  around the gesture, never off the W*0.855 edge anchor. */
function suiteHostSmall(
  g: SceneCtx,
  x: number,
  gesture: string,
  groundY: number,
  rigScale: number,
  opts: {
    look?: number;
    contact?: { x: number; y: number; hand?: 'palm' | 'point' | 'fist'; easeAt?: number };
    pointAt?: { x: number; y: number; w: number; h: number; hand?: 'point' | 'palm' | 'fist'; strength?: number; anchor?: { x: number; y: number } };
    dataRect?: { x: number; y: number; w: number; h: number };
    alpha?: number;
    /** F15 (Counsellor fix pack — THE FACE ACTS): blend the figure's pose
     *  toward a keyed emotion ("shock" / "wry" — the shipped keys the audit
     *  found idle) by a 0..1 amplitude, so the reaction close-ups read on
     *  the face, not just the arms.
     *  U12 (Market-Standard Visual Audit): keepArms — the emotion blend
     *  re-asserts the gesture's own arm angles at 0.7 after the blend, so
     *  a two-armed emotion key (shock's flung pair) can never override a
     *  one-arm presenting silhouette back into the mirrored double-point
     *  the audit convicted on statPlate. The face keeps the full emotion. */
    emotion?: { key: string; amp: number; keepArms?: boolean };
    /** U12 (Market-Standard Visual Audit — ONE-ARM PRESENTING): force the
     *  far arm to the trouser-seam rest (80% toward idle) — poseAt's sentence
     *  spring may lift the far arm while pointAt solves the near arm, and
     *  the pair reads as the mirrored double-point the audit convicted on
     *  statPlate. The far hand glyph drops to the resting language. */
    farArmRest?: boolean;
  } = {}
): void {
  const ctx = g.ctx;
  const tier: 'subject' | 'participant' | 'marker' = rigScale >= 2.0 ? 'subject' : rigScale >= 1.4 ? 'participant' : 'marker';
  const rig = rigScale;
  const seed = hashStr(String(g.s.sceneKey ?? 'suite')) % 97;
  let pose = Stickman.poseAt(g.t, {
    gesture,
    speaking: g.speaking,
    seed,
    sentenceId: g.sentenceId,
    prevSentenceId: g.prevSentenceId,
    sentenceT: g.sentenceT,
    wordTimes: g.wordTimes,
    words: g.wordTexts,
  });
  if (opts.emotion && POSES[opts.emotion.key]) {
    const gestureArms = { rAU: pose.rAU, rAL: pose.rAL, lAU: pose.lAU, lAL: pose.lAL, rHand: pose.rHand, lHand: pose.lHand };
    pose = blendPose(pose, POSES[opts.emotion.key], clamp01(opts.emotion.amp));
    if (opts.emotion.keepArms) {
      pose = blendPose(pose, { ...pose, ...gestureArms } as Pose, 0.85);
    }
  }
  if (opts.farArmRest) {
    pose = {
      ...pose,
      lAU: pose.lAU * 0.2 - 8 * 0.8,
      lAL: pose.lAL * 0.2 - 10 * 0.8,
      lHand: undefined,
    } as Pose;
  }
  subjectHalo(ctx, x, groundY - 250 * rigScale, 430, 0.85, opts.dataRect ? { ...opts.dataRect, groundY } : undefined);
  drawStickmanV2(ctx, x, groundY, rig, g.t, {
    pose,
    alpha: opts.alpha ?? 1,
    look: opts.look ?? 0.2,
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
    contact: opts.contact,
    pointAt: opts.pointAt,
    subject: tier === 'subject',
    // VFX-U1 (signature consistency — report Part 5 proof): every suite
    // cameo at the scarf register wears the brand accent — same law as
    // scenes-audit's hosts (one accent, one cast, every register).
    scarf: rig >= 1.4,
  }, seed % 13);
  if (tier === 'subject') {
    registerFigure(String(g.s.sceneKey ?? 'suite'), 'side-host', tier, rig, g.H, true);
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// THE PRESENTER — the editorial host beat
// ═════════════════════════════════════════════════════════════════════════════
export function hostScene(g: SceneCtx): void {
  const ctx = g.ctx;
  const s = g.s;
  suiteBg(g, { strength: 0.8, bokeh: 0.9 });

  const hxTarget = HOST_BLOCKS[Math.max(0, Math.min(2, stageStartIdx(g.sentenceId)))];
  const hxRest = HOST_BLOCKS[Math.max(0, Math.min(2, stageRestIdx(g.sentenceId)))];
  const hy = HOST_GROUND;
  const entrance = (s.entrance as string) ?? 'walk';
  const gesture = (s.gesture as string) ?? 'present';
  // S8 (Market-Standard Visual Audit — TWO STAGING STATES FOR A FEATURE
  // FILM): the rig ships sitBack/sitRise, the chart satchel, holdCard and
  // coinStack — the Suite script starved them all, and 25 host beats read
  // as a presenter parked at a mark for 21 minutes. The perch staging
  // routes the sit-pair in: the Counsellor settles onto a Suite plinth and
  // rises into the point when the beat turns. Props resolve through the
  // ledger (the sanctioned mechanism — a prop that fires where the ledger
  // denies it fails the harness gate, so every staging decision is
  // inspectable).
  const stageStyle = (s.stageStyle as string) ?? 'stand';
  const perch = stageStyle === 'perch';
  const perchX = HOST_BLOCKS[1];
  const propReq = (s.prop as 'coffee' | 'thumb' | 'holdCard' | 'coinStack') ?? undefined;
  const prop = propReq
    ? (resolveProp(String(s.sceneKey ?? 'host'), propReq, true) ? propReq : undefined)
    : undefined;
  const satchel = resolveProp(String(s.sceneKey ?? 'host'), 'satchel', s.satchel === true);

  // the spotlight pool — the key light finds the presenter
  // U2b / AN-1 / AD-2 (visual review 2026-12 — THE MID-BEAT LAYOUT EVENT):
  // 28 of 67 beats sit on one two-column staging and the sentence clock
  // produced only a few pixels of screen change — sound-off viewers got no
  // new information for whole sentences. Every host beat longer than 8s now
  // earns ONE mid-sentence layout event on the SENTENCE clock: the key
  // light SWINGS to the opposite column (±70px halo travel on a 700ms
  // ease) and the face register pushes 1.12× — the composition visibly
  // re-keys at the sentence's midpoint and releases before it ends.
  // Pure function of (sentenceT, sentenceDurMs, sentenceId) — scrub-safe.
  const siMid = g.sentenceId ? Number(g.sentenceId.split('-')[2]) || 0 : 0;
  const midDur = g.sentenceDurMs ?? 0;
  const midT = g.sentenceT ?? Number.POSITIVE_INFINITY;
  const midEvent = midDur > 1800 && midT !== Number.POSITIVE_INFINITY
    ? clamp01((midT - midDur * 0.5) / 700)
      * (1 - clamp01((midT - midDur * 0.82) / (midDur * 0.18)))
    : 0;
  const midDir = siMid % 2 === 0 ? 1 : -1;
  subjectHalo(ctx, (perch ? perchX : hxTarget) + midDir * 70 * midEvent, hy - 260, 500, 0.95);

  // walk-in + blocking: the trapezoid walk the engine certifies.
  // S4 (Market-Standard Visual Audit): the walk-in keys on the RUN clock —
  // a host group of two beats (hook-value, c4-open) used to teleport the
  // presenter off-frame and re-walk him at every beat seam; a character
  // arrives ONCE per scene.
  let x = perch ? perchX : hxTarget;
  let walkPhase: number | undefined;
  // AD-2 + AD-3 (Premium Visual Review 2026-12 — THE GRAMMAR'S SECOND AXIS
  // + THE 21.4s HOLD): computed once here — long multi-sentence holds
  // re-seat the host at EVERY sentence boundary, for BOTH entrances (the
  // shipped 'none' entrance beats stage the host pre-placed; they re-seat
  // the same way without an opening walk).
  const siHost = g.sentenceId ? Number(g.sentenceId.split('-')[2]) || 0 : 0;
  const reseatGoverns = siHost >= 1 && g.beatDurMs >= 12_000;
  let arrivePose = Stickman.poseAt(g.t, {
    gesture,
    speaking: g.speaking,
    seed: 7,
    sentenceId: g.sentenceId,
    prevSentenceId: g.prevSentenceId,
    sentenceT: g.sentenceT,
    wordTimes: g.wordTimes,
    words: g.wordTexts,
    // AN-03 (report flaw register · THE GESTURE AIMS AT ITS OWN HEADLINE):
    // the host's sentence-gesture list carries the content direction — the
    // rig ships pointBias for exactly this (AUDIT-3 §1.5): a host LEFT of
    // the content column gestures 'right' (pointR slots join the cycle,
    // the right-arm talkB leads), so the body points INTO the object being
    // named instead of raising the far arm up-and-left away from it
    // (benchmark: Kurzgesagt — character-as-gesture, bodies lean INTO the
    // named object). The type column anchors at 1920*0.5; every host block
    // sits left of it, so the bias reads 'right' for the standing host —
    // deterministic, scrub-safe.
    pointBias: (perch ? perchX : hxTarget) < 1920 * 0.5 ? 'right' : 'left',
  });
  let walking = false;
  // CO-1 / RG-3 (visual review 2026-12 — ONE TRANSITION AT A TIME): the
  // ceremony used to overlap three half-states — the chapter shutter still
  // sweeping, the figure half-clipped at the frame edge, and the next
  // plate already parsing. The walk now WAITS for the shutter (550ms
  // entry delay) and starts deeper off-stage (-170: the 2.8-rig figure is
  // fully off-frame, so the half-head state lasts ≤3 frames and reads as
  // motion, not a rendering accident).
  const WALK_DELAY = 550;
  // RG-3 companion: a brisk 1000ms stride from -190 — the frame-edge
  // crossing compresses to ~4 frames (the U-1 Patch A walk-in doctrine:
  // the crossing itself is correct animation; it must read as MOTION,
  // not a parked half-state).
  if (!perch && entrance === 'walk' && g.sceneT < WALK_DELAY + 850) {
    const lt = g.sceneT - WALK_DELAY;
    if (lt < 0) {
      x = -190;                       // held off-stage while the shutter lands
    } else {
      // RG-3 (review round): 850ms — the edge crossing compresses under 4 frames.
      const w = walkIn(lt, -190, hxTarget, 850, arrivePose, HOST_SCALE, 7);
      x = w.x;
      arrivePose = w.pose;
      walking = w.walking;
      if (w.walking) walkPhase = w.phase;
    }
  } else if (!perch && entrance === 'walk') {
    // post-entrance blocking: mid-sentence repositions from the pivot plan
    const moves = stageMoves(g.sentenceId);
    let from = hxTarget;
    let to = hxRest;
    for (const mv of moves) {
      if (g.sentenceT !== undefined && g.sentenceT >= mv.at) from = HOST_BLOCKS[Math.max(0, Math.min(2, mv.idx))];
      if (g.sentenceT !== undefined && g.sentenceT < mv.at) to = HOST_BLOCKS[Math.max(0, Math.min(2, mv.idx))];
    }
    if (to !== from && g.sentenceT !== undefined) {
      const mvDur = 1100;
      const mvT = g.sentenceT - (moves.find((m) => HOST_BLOCKS[Math.max(0, Math.min(2, m.idx))] === to)?.at ?? 0);
      if (mvT >= 0 && mvT < mvDur) {
        const wp = walkIn(mvT, from, to, mvDur, arrivePose, HOST_SCALE, 7);
        x = wp.x;
        walking = wp.walking;
        if (wp.walking) walkPhase = wp.phase;
      } else if (mvT >= mvDur) {
        x = to;
      } else {
        x = from;
      }
    } else {
      x = to;
    }
    // AD-2 + AD-3 (Premium Visual Review 2026-12 — THE GRAMMAR'S SECOND
    // AXIS + THE 21.4s HOLD): the re-seat EXECUTES below the entrance
    // branches — it governs both 'walk' and 'none' entrances.
    // S10 + U-4 Patch A (Market-Standard Visual Audit — THE RUN-CLOCK BODY
    // BUDGET): one body event per 12 seconds of static staging — a restage
    // keyed on RUN time, not only on quiet 8s+ beats. Any static hold past
    // the 12s budget earns the certified two-step reposition (stride
    // squash, contact dust, smear); a quiet 8s+ beat keeps its 52% seam.
    // Pure functions of (sceneKey, sceneT, beatT) — scrub-safe.
    const arrivedMs = entrance === 'walk' ? WALK_DELAY + 850 : 0;
    const staticHoldMs = walking ? 0 : g.sceneT - arrivedMs;
    const BUDGET_MS = 12_000;
    const runDue = staticHoldMs > BUDGET_MS;
    // U6 (visual review 2026-12 — THE 14-SECOND LAW): beats longer than 14s
    // ALWAYS earn the mid-beat reposition at the 52% seam — one visible
    // state change per 14s minimum, even when a stage move is planned for
    // the current sentence (the stage move owns its own seam; the 14s take
    // is the machine-enforced floor).
    const beatDue = (stageMoves(g.sentenceId).length === 0 && g.beatDurMs >= 8000) || g.beatDurMs > 14_000;
    if (!reseatGoverns && !walking && (runDue || beatDue)
        && stageStartIdx(g.sentenceId) === stageRestIdx(g.sentenceId)) {
      const seam = runDue
        ? arrivedMs + BUDGET_MS                      // fire ON the 12s budget line
        : g.beatDurMs * 0.52;
      const curIdx = HOST_BLOCKS.reduce((best, bx, i) => (Math.abs(bx - x) < Math.abs(HOST_BLOCKS[best] - x) ? i : best), 0);
      const dir = hashStr(String(s.sceneKey) + ':step') < 0.5 ? -1 : 1;
      const toIdx = Math.max(0, Math.min(2, curIdx + dir));
      if (toIdx !== curIdx) {
        const from = HOST_BLOCKS[curIdx];
        const to = HOST_BLOCKS[toIdx];
        const mvT = runDue ? g.sceneT - seam : g.beatT - seam;
        if (mvT >= 0 && mvT < 1100) {
          const wp = walkIn(mvT, from, to, 1100, arrivePose, HOST_SCALE, 7);
          x = wp.x;
          walking = wp.walking;
          if (wp.walking) walkPhase = wp.phase;
        } else if (mvT >= 1100) {
          x = to;
        }
      }
    }
  }
  // AD-2 + AD-3 (Premium Visual Review 2026-12 — THE RE-SEAT EXECUTES): each
  // new sentence (si >= 1) on a beat >= 12s walks the host to its
  // alternating block during the sentence's first 1.1s — from = the previous
  // sentence's block (a pure function of (si, sentenceT), scrub-safe; the
  // certified walk machinery carries stride squash, dust and smear). The
  // staging now changes every 5-9s on the long holds. Walks between the
  // blocks stay right of x≈360 — the pre-placed banker (x=105, envelope
  // ±149) is never crossed, so the R5 guard arbitration holds.
  if (!perch && reseatGoverns && !walking
      && g.sceneT >= (entrance === 'walk' ? 1500 : 0)
      && g.sentenceT !== undefined) {
    const toB = HOST_BLOCKS[siHost % 2 === 0 ? 0 : 2];
    const fromB = siHost === 1
      ? (entrance === 'walk' ? hxRest : hxTarget)
      : HOST_BLOCKS[(siHost - 1) % 2 === 0 ? 0 : 2];
    const mvT = g.sentenceT;
    if (Math.abs(toB - fromB) > 40) {
      if (mvT >= 0 && mvT < 1100) {
        const wp = walkIn(mvT, fromB, toB, 1100, arrivePose, HOST_SCALE, 7);
        x = wp.x;
        walking = wp.walking;
        if (wp.walking) walkPhase = wp.phase;
      } else {
        x = toB;
      }
    }
  }
  const finalX = x;

  // THE RIGHT TYPE COLUMN — the Suite's editorial stack
  const colX = 1920 * 0.5;
  const colW = 1920 * 0.42;
  const headline = (s.headline as string) ?? '';
  const sub = s.sub as string | undefined;
  const kick = s.kicker as string | undefined;
  let colBottom = 300;
  if (headline) {
    colBottom = headlineBlock(g, colX, 190, colW, headline, sub, kick).bottomY;
  } else if (sub) {
    setFont(ctx, 44, 600, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    const lines = wrapText(ctx, sub, colW, 44, 600);
    const slide = slideUp(g.t, 620, 40);
    ctx.save();
    ctx.globalAlpha = slide.a;
    ctx.translate(0, slide.dy);
    lines.slice(0, 3).forEach((ln, i) => ctx.fillText(ln, colX, 250 + i * 60));
    ctx.restore();
    declareOnScreenHeadline(lines.join(' '));
    colBottom = 250 + Math.min(3, lines.length) * 60;
  }
  // optional chip row under the column
  const chips = (s.chip as string[] | undefined) ?? (s.ribbon ? [s.ribbon as string] : undefined);
  if (chips && chips.length) {
    let cx = colX;
    const chipY = Math.min(colBottom + 40, CAPTION_ZONE_TOP - 70);
    chips.slice(0, 3).forEach((c, i) => {
      cx += chip(ctx, c, cx, chipY, {
        bg: 'rgba(19, 38, 56, 0.85)',
        fg: PALETTE.goldInk,
        border: rgba(PALETTE.cardBorder, 0.9),
        settle: { t: g.t, landT: 260 + i * 130 },
        size: 28,
      }) + 16;
    });
  }

  // U-4 Patch B (THE SECOND VISUAL LAYER): pure-quote beats flash the
  // beat's own data as a small glass plate at the beat's midpoint — the
  // viewer gets a new object to parse every ~10 seconds without a scene
  // cut. Deterministic in (sceneKey, beatT); rides the statCard primitive,
  // guard-registered like every plate.
  {
    const cutaway = (s.cutaway as { value: string; label: string } | undefined);
    if (cutaway && !perch) {
      const a = easeOutCubic(clamp01((g.beatT - g.beatDurMs * 0.45) / 500))
        * (1 - easeOutCubic(clamp01((g.beatT - g.beatDurMs * 0.9) / 400)));
      if (a > 0.01) {
        // the report's slot (right of the figure, under the headline) fits
        // when the column is short; a deep column leaves no room between
        // its sub text and the caption band, so the plate falls back to the
        // figure-opposite slot at the frame's left — empty in every host
        // staging (the figure blocks sit at x >= 355), above the caption
        // zone, compact. Same object, same clock, never plating text.
        const fitsRight = colBottom + 40 + 220 < CAPTION_ZONE_TOP - 44;
        if (fitsRight) {
          const cw3 = 560, ch3 = 220;
          const cx3 = 1180, cy3 = Math.max(colBottom + 40, 470);
          statCard(ctx, {
            x: cx3, y: cy3, w: cw3, h: ch3,
            big: cutaway.value, label: cutaway.label,
            tone: 'gold', p: a, t: g.t,
          });
          registerRect('quote-cutaway', cx3, cy3 - 26, cw3, ch3 + 26);
        } else {
          // the deep-column fallback sits TOP-LEFT (y 200): the hero figure's
          // registered envelope reaches x 241 at the 2.6 rung and y 408 at its
          // hip band — the top-left quadrant is the one zone clear of the
          // figure, the type column (x >= 960) and the caption band, at every
          // host block.
          // EDGE FIX (guard, 392.7s): at the certified camera swing the
          // card's left border crossed the frame edge by 18-24px (the gold
          // border clipped on screen). cx3 64 -> 96 clears the edge at the
          // camera worst case and stays clear of the figure envelope.
          const cw3 = 276, ch3 = 190;
          const cx3 = 96, cy3 = 120;
          statCard(ctx, {
            x: cx3, y: cy3, w: cw3, h: ch3,
            big: cutaway.value, label: cutaway.label,
            tone: 'gold', p: a, t: g.t, compact: true,
          });
          registerRect('quote-cutaway', cx3, cy3 - 26, cw3, ch3 + 26);
        }
      }
    }
  }

  // THE COUNSELLOR — pose selection: explicit gesture prop wins; otherwise
  // U-06's semantic scheduler reads the beat's actual narration — questions
  // lean in, numbers count, rules go serious, reveals present — instead of
  // the voStyle-only fallback the audit convicted (F-09: the body's answer
  // to everything was the same frozen family; report Part 3 U-06).
  const voStyleGesture = gestureForSentence(String(g.beat.vo ?? ''), g.beat.voStyle);
  const basePose = Stickman.poseAt(g.t, {
    gesture: gesture !== 'present' || g.speaking ? gesture : voStyleGesture,
    speaking: g.speaking,
    seed: 7,
    sentenceId: g.sentenceId,
    prevSentenceId: g.prevSentenceId,
    sentenceT: g.sentenceT,
    wordTimes: g.wordTimes,
    words: g.wordTexts,
    // AN-03: the same content-direction bias rides the composed pose
    // (see the arrivePose note above).
    pointBias: (perch ? perchX : hxTarget) < 1920 * 0.5 ? 'right' : 'left',
  });
  // U7 (Market-Standard Visual Audit — LIFE DURING SPEECH, THE THREE-POSE
  // MICRO-CYCLE): the shipped host composed ONE pose per sentence and froze
  // in it — an 8-frame strip over 0.56s of active narration showed an
  // identical body (the audit's S-07: "a paper doll with a talking mouth").
  // The composed pose now runs a slow 1.6s triangle across three variants of
  // itself (base -> emphasis -> rest) plus a word-accent weight pulse: the
  // body always TRAVELS, and emphasis arrives on stressed words instead of a
  // frozen stance. The cycle composes AFTER the stance variance (it must act
  // on the pose that actually draws, not a pre-dilution) and BEFORE the
  // take()/emotion blends. Pure functions of (g.t, g.wordTimes) — scrub-safe.
  const cycle = (g.t % 1600) / 1600;
  const cyclePhase = cycle < 0.4 ? 1 : cycle < 0.7 ? 2 : 0;   // emphasis / rest / base
  // the emphasis/rest keys ride ON TOP of the composed pose (deltas, not
  // overrides — the report's three variants of the BASE pose)
  const EMB = (p: Pose): Pose => ({ ...p, lean: p.lean + 3, headTilt: p.headTilt - 3, rAL: p.rAL + 14, rAU: p.rAU + 6, browRaise: (p.browRaise ?? 0) + 0.25 });
  const RST = (p: Pose): Pose => ({ ...p, lean: p.lean - 2, headTilt: p.headTilt + 2, rAL: p.rAL - 10, rAU: p.rAU - 5 });
  // R-3 (market-standard visual audit — STANCE VARIANCE, fixes A-3): a
  // deterministic hash picks one of the three asymmetric rest stances per
  // beat (sceneKey + sentence id — consecutive beats of one run rotate too)
  // and blends it 45% under the beat's gesture pose. Consecutive host beats
  // never ship one silhouette; takes, lean-ins and the perch blend ON TOP,
  // so gestures and the sit still own the body where they fire.
  // The blend waits out the first 4.5s of a run — the chapter-card ceremony
  // owns that window (the composition floors assert the shipped staging on
  // the transition frame), and the build owns the opening.
  // RUBRIC ITERATION (panel pass 1): a flat 45% blend moved only the arms —
  // the panel read three beats as "one stance, swapped arms". The stance
  // split-blends: the STANCE keys (legs / pelvis / lean / shoulders — the
  // silhouette's weight) blend at 0.8, the ARMS stay with the gesture at
  // 0.45 — stances read at 160px while gestures still own the arms.
  // The chapter-card ceremony exemption narrows to the card's first second.
  const cardWindow = g.sceneT < 1200;
  const stance = POSES[stanceVariance(String(s.sceneKey ?? 'host') + '|' + String(g.sentenceId ?? ''))];
  const groundedRaw = cardWindow ? basePose : twoBandBlend(basePose, stance, 0.45, 0.8);
  // U7: the micro-cycle + the word-accent pulse — applied to the pose that
  // draws, only while the narration is live (a listener holds his rest).
  let grounded = groundedRaw;
  if (g.speaking && cyclePhase === 1) grounded = blendPose(groundedRaw, EMB(groundedRaw), 0.55);
  if (g.speaking && cyclePhase === 2) grounded = blendPose(groundedRaw, RST(groundedRaw), 0.45);
  // U9 (visual review 2026-12 — THE EXPRESSION PACK): the host's face rides
  // the beat's scene-wide mood (skeptical on conflict chapters, reassured on
  // the green-flag beats, attentive elsewhere) — applied AFTER the talk
  // cycle so every register carries it; the reaction keys below still win
  // on their windows (they blend after this).
  {
    const r = FACE_MOOD_REGISTER[faceMoodFor(String(g.beat.scene?.type ?? ''), g.chapterTone)];
    // panel phone-scale pass: 0.7 -> 0.85 (see scenes-audit.withFaceMood)
    const k = 0.85;
    grounded = {
      ...grounded,
      browRaise: grounded.browRaise * (1 - k) + r.browRaise * k,
      browAngle: grounded.browAngle * (1 - k) + r.browAngle * k,
      smile: grounded.smile * (1 - k) + r.smile * k,
      headTilt: (grounded.headTilt ?? 0) * (1 - k) + r.headTilt * k,
    };
  }
  // the word-accent weight pulse: a 180ms hip settle on each stressed word
  // (wordTimes are beat-local — convert to the group clock the cycle runs on)
  let accent = 0;
  for (const wt of g.wordTimes) {
    const d = g.t - (wt - g.beatT);
    if (d >= 0 && d < 180) accent = Math.max(accent, 1 - d / 180);
  }
  if (accent > 0) grounded = blendPose(grounded, { ...grounded, pelvisTilt: (grounded.pelvisTilt ?? 0) + 4 * accent } as Pose, 0.6);
  // the pivot take — chapter openers and turn sentences
  const pt = pivotTakeStart(s.sceneKey as string, g.sentenceId, g.sentenceT, g.t, g.sceneT, 150, g.chapterIdx, g.sentenceDurMs);
  let pose = grounded;
  if (pt >= 0) pose = take(grounded, g.t, pt);
  // U-4 Patch A (the leanIn take): on the 55% seam of any 10s+ quote beat
  // the presenter TAKES a held lean — the body re-parses without a cut, no
  // snap (the take() cascade carries it). Standing hosts only; the perch
  // already owns its rise.
  if (!perch && g.beatDurMs > 10_000 && g.beatT > g.beatDurMs * 0.55) {
    pose = take(pose, g.t, g.t - (g.beatT - g.beatDurMs * 0.55));
  }
  // S8: the perch — the sit pair the rig ships, keyed to the beat: the
  // settle (idle → sitBack) runs on the beat's first 700ms when the beat
  // follows a standing beat of the same run; the rise (sitBack → sitRise,
  // the push-up off the edge) lands at the beat's 55% turn and HOLDS.
  let sitP = 0;
  if (perch) {
    sitP = entrance === 'none' ? 1 : easeOutCubic(clamp01(g.beatT / 700));
    const riseP = easeInOutSine(clamp01((g.beatT - g.beatDurMs * 0.55) / 900));
    pose = blendPose(POSES.idle, blendPose(POSES.sitBack, POSES.sitRise, riseP), sitP);
  }
  // the reaction window — the held close-up read
  const rP = reactionAt(s.sceneKey as string, g.t, g.d);
  // R-9 (market-standard visual audit — REACTION COVERAGE, fixes A-5/B-8):
  // the stakes beats whose REACTIONS windows fire (c7-transition among
  // them) blend the shipped emotion keys at the window — the mechanism F15
  // built, pointed at three more beats. The perch/sit keys still win where
  // the sit is live (the emotion blends UNDER the take/perch order below).
  if (rP > 0.05 && !perch) {
    const ek = String((s as { emotion?: string }).emotion ?? 'wry');
    if (POSES[ek]) pose = blendPose(pose, POSES[ek], clamp01(rP * 0.85));
  }
  // U-07 (RAISE THE REACTION REGISTER ABOVE PERCEPTION): faceScale rode
  // 1 + rP*0.10 — a few pixels of head; the film's most emotional beats
  // were dead systems (F-12). The window now pushes to the report's 1.32
  // band and the jaw ceiling lifts for the window; the general HEAD_LOCK
  // cap stays untouched outside reaction beats.
  // R4 (report Part 4 · THE EMOTIONAL CEILING, flaw AN-04): the seven
  // payoff close-ups ran a 0.16-0.22 push with the face at 1.32× — one
  // register quieter than the premium peers' payoff grammar. The face
  // travel now reaches 1.45 (reaction-only — the general HEAD_LOCK cap is
  // untouched elsewhere), with brow travel 18px (perception.AMP) and the
  // push floors in scene-context.REACTIONS. Guard-arbitrated: amplitudes
  // re-run the title-edge gate (benchmark: Kurzgesagt payoff grammar —
  // the stakes moments act).
  // U2b companion — the face register joins the mid-beat event: the push
  // rides the same sentence-midpoint bell (≤1.12×, reaction windows still
  // own their larger 1.32-1.45 band via rP below).
  const faceScale = 1 + rP * 0.45 + midEvent * 0.12;

  // the walk smear + accent pulses ride the draw
  const smear = walkSmear(walkPhase);
  // S8: the Suite plinth — the perch's furniture, drawn under the sitter
  // (the sitter's hips land at groundY − 38·scale; the block's top sits just
  // above that line). The Suite's raised glass (the card material — the
  // flat card tone vanishes against the room) with its gold hairline.
  if (perch) {
    const plinthA = entrance === 'none' ? 1 : sitP;
    if (plinthA > 0.01) {
      const top = hy + 8 - 46 * HOST_SCALE;
      ctx.save();
      ctx.globalAlpha = plinthA;
      // U-05 / F-08: the block draws one value step LIGHTER than the floor
      // (mixHex(card, '#2A4763', 0.35) — the report's own fill) so the navy
      // trouser mass separates from the navy furniture: the audit's "the
      // navy jacket and navy block fuse into one mass" dies here. The gold
      // hairline on the top edge stays.
      // B-04 (Market-Standard Visual Audit — THE SLAB GAINS THICKNESS): the
      // sit read as "a flat slab with no thickness or material — floating
      // above a shadow". A front lip (a darker band under the face) and a
      // seated contact shadow now give the slab depth and material at every
      // scale — furniture, not a decal.
      ctx.fillStyle = rgba(PALETTE.shadow, 0.38);
      roundRect(ctx, perchX - 177, top + 13, 340, hy + 18 - top, 12);
      ctx.fill();
      ctx.fillStyle = mixHex(PALETTE.card, '#2A4763', 0.35);
      roundRect(ctx, perchX - 170, top, 340, hy + 18 - top, 12);
      ctx.fill();
      // CR-1 (visual review 2026-12 — THE NAVY BLOB, flaw CR-1): the sitter's
      // jacket still fused into the slab's face. The plinth lifts one more
      // value step (the glass read the perch grammar wants) and its face
      // gains a faint vertical sheen so the furniture reads as an OBJECT
      // under the sitter, not a second navy mass.
      ctx.fillStyle = rgba('#8FB3D9', 0.10);
      roundRect(ctx, perchX - 170, top, 340, (hy + 18 - top) * 0.5, 12);
      ctx.fill();
      // the front lip — the slab's thickness, one value step deeper
      ctx.fillStyle = mixHex(PALETTE.card, '#101B28', 0.55);
      roundRect(ctx, perchX - 170, hy + 2, 340, 14, 6);
      ctx.fill();
      // the seated contact shadow — the sitter's weight ON the slab
      ctx.fillStyle = rgba(PALETTE.shadow, 0.45);
      ctx.beginPath();
      ctx.ellipse(perchX, top + 6, 150, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.8);
      ctx.lineWidth = 1.5;
      roundRect(ctx, perchX - 170, top, 340, hy + 18 - top, 12);
      ctx.stroke();
      ctx.fillStyle = rgba(PALETTE.gold, 0.55);
      roundRect(ctx, perchX - 150, top + 8, 300, 4, 2);
      ctx.fill();
      ctx.restore();
      // the plinth registers under the SAME id the host contact declares —
      // the sitter's hips ON the plinth face is the designed contact the
      // guard exempts (the renamed id re-flagged it at the chunk-14 gate)
      registerRect(`card@${Math.round(perchX - 170)},${Math.round(top)}`, perchX - 170, top, 340, hy + 18 - top);
      // the sit IS the designed contact — the sitter's hips rest ON the
      // plinth's face by construction (sitBack.rootY = 50 = the plinth's
      // 46-rig height + the 4-unit draw offset — F-08's hover dies here);
      // without the declaration the guard reads the perch as a defect.
      declareHostContact(`card@${Math.round(perchX - 170)},${Math.round(top)}`);
    }
  }
  // R5 (report Part 4 · ONE ADVERSARIAL BODY, flaw CD-01): on the
  // securities-based lending beat the BANKER joins the frame — the shipped
  // 'prof' cast variant (round glasses, wide torso, ink arms — a different
  // person, never the brand) at the WIDE rung at the frame's left edge,
  // facing the Counsellor across the FLEXIBLE LIQUIDITY pitch. Two bodies
  // carry the relational tension the cards cannot (benchmark: Two Cents —
  // two-character staging for advisory scenarios). Zero new rigs. The
  // wide rung + x=105 clear the standing host's hip band (the per-frame
  // gate measured 23→3→0 hard frames across the arbitration).
  if (String(s.secondBody ?? '') === 'banker') {
    subjectHalo(ctx, 105, HOST_GROUND - 170 * (FIGURE_SCALE.wide / 2.6), 260, 0.5);
    drawStickmanV2(ctx, 105, HOST_GROUND, FIGURE_SCALE.wide, g.t, {
      pose: Stickman.poseAt(g.t, { gesture: 'idle', speaking: false, seed: 31 }),
      look: 0.85,
      variant: 'prof',
    }, 31);
    registerFigure(String(s.sceneKey ?? 'host') + '-banker', 'banker', 'participant', FIGURE_SCALE.wide, g.H, true);
  }
  // F-05 (THE DOUBLE EXPOSURE): the exit walker used to draw ON TOP of the
  // mark still standing at finalX — two overlapping bodies with two heads
  // for 4-6 frames, the audit's "video is broken" tell. The mark HANDS OFF
  // to the walker: once the exit grammar fires, ONLY the walking figure
  // draws (it starts exactly at finalX, so the handoff is a continuous
  // walk-out — one body on screen at every frame).
  const exitP = camState.exitCharP;
  if (exitP <= 0) {
    // U-3 Patch B (Market-Standard Visual Audit — THE THIGH MASSES): angle-
    // keyed stick limbs cannot read as a seated thigh; premium rigs fake
    // the mass. Two tapered suit-cloth wedges (far + near, the split-draw
    // system's own passes) bridge hip to knee: seat top at the hip line,
    // knee over the seat edge, shins forward — the 'levitating behind a
    // box' read dies.
    const drawOpts = {
      pose,
      look: (s.lookRight ? 0.85 : s.lookLeft ? -0.85 : 0.1),
      talk: g.speaking ? talkAt(g.beatT, g.wordTimes) : 0,
    // U-3 (fix-run 2026-12 — THE FACE ACTS): the beat's voStyle clock drives
    // the brow band + mouth register (reveal/urgent lift + arch, quote
    // presses the line) — the same direction the TTS rate/pitch ride.
    voStyle: g.beat.voStyle,
      wordTexts: g.wordTexts,
      wordTimes: g.wordTimes,
      beatT: g.beatT,
      faceScale,
      walkPhase,
      smear,
      // AD-1 (visual review 2026-12): the sentence clock rides the host rig
      // too — the rig's pointAt re-cock consumes it when the perch's
      // contact hands the arm back to the gesture cycle.
      sentenceT: g.sentenceT,
      subject: true,
      hostBody: true,
      prop,
      satchel,
      scarf: true,
      // VFX-U1 (signature consistency): the hero Counsellor wears the brand
      // scarf at every hero-rig staging, exactly like the data-scene cameos
      // (auditHost/presenterCameo already pass scarf at rig >= 1.4) — one
      // accent, one cast, every register.
      contact: perch && sitP > 0.5
        ? { x: perchX + 62, y: hy + 8 - 46 * HOST_SCALE + 8, hand: 'palm' as const, easeAt: 420 }
        : undefined,
      // U-07: the reaction window lifts the jaw ceiling — the held expression
      // reads at feed scale (the report's "jaw multiplier 1.4 during the
      // window"); normal speech keeps the C1 1.25 cap.
      jaw2x: rP > 0.4 ? 1.4 : 1,
      jawBoost: rP > 0.4,
      holdCardData: s.cardValue ? { value: String(s.cardValue), label: String(s.cardLabel ?? '') } : undefined,
      // F4 (visual audit — THE LAYOUT-AWARE HELD CARD): the reading column
      // starts at colX (960 design) — the held card's right edge keeps 40px
      // of air before it, so the card can never cover its own headline's
      // sub copy again.
      holdCardBound: colX - 40,
      // UPGRADE P4 (visual audit — THE CLASSICAL PAIR BECOMES VISIBLE on
      // the host too): stretch rides the voice's ballistic launch pulse,
      // armSmear draws the speedlines only on full-amplitude content-word
      // strikes; the walk plant squash derives from walkPhase in the rig
      // (draw defaults) and the exit plant below rides the same channel.
      stretch: g.speaking ? launchPulse(g.beatT, g.wordTimes) * 0.9 : 0,
      armSmear: g.speaking
        ? Math.max(0, accentPulse(g.beatT, g.wordTimes, g.wordTexts) - 0.55) * 2.2
        : 0,
    };
    if (perch && sitP > 0.5) {
      // pass 1: the far limbs (behind the thigh mass)
      drawStickmanV2(ctx, finalX, hy + 8, HOST_SCALE, g.t, { ...drawOpts, phase: 'far' }, 7);
      // pass 2: THE THIGH MASS — suit cloth, hip to knee, volume-preserving
      // A-4 (market-standard visual audit — THE UNIFIED SIT): the shipped
      // wedges ran hip → a FIXED kneeX 20px forward, but the pose's own
      // knees solve at hip + sin(lLU)·U_LEG (≈+42/+48·scale) — the wedges
      // ended ~40px short of the joint, so the two drawn thigh masses read
      // as a separate dark shape from the shin bones (Sheet D perch crop),
      // and their tops sat below the torso capsule's hip line leaving an
      // empty room gap. Each thigh now runs FROM THE DRAWN HIP LINE (root
      // tucked UNDER the torso so no gap survives) TO THE POSE'S OWN KNEE
      // (the same LEG_GEOMETRY the rig solves) — one continuous silhouette:
      // torso → thigh → shin.
      const drawThigh = (hipDX: number, aUdeg: number, cloth: string): void => {
        const hx2 = finalX + hipDX * HOST_SCALE;
        const hy2 = (hy + 8) - POSES.sitBack.rootY * HOST_SCALE;
        const kx2 = hx2 + Math.sin(aUdeg * D2R) * LEG_GEOMETRY.u * HOST_SCALE;
        const ky2 = hy2 + Math.cos(aUdeg * D2R) * LEG_GEOMETRY.u * HOST_SCALE;
        const dx2 = kx2 - hx2, dy2 = ky2 - hy2;
        const L2 = Math.hypot(dx2, dy2) || 1;
        const nx2 = -dy2 / L2, ny2 = dx2 / L2; // the thigh's normal
        const wHip = 15 * HOST_SCALE, wKnee = 11.5 * HOST_SCALE;
        ctx.fillStyle = cloth;
        ctx.beginPath();
        ctx.moveTo(hx2 + nx2 * wHip, hy2 + ny2 * wHip);
        ctx.lineTo(kx2 + nx2 * wKnee, ky2 + ny2 * wKnee);
        ctx.arc(kx2, ky2, wKnee, Math.atan2(ny2, nx2), Math.atan2(-ny2, -nx2));
        ctx.lineTo(hx2 - nx2 * wHip, hy2 - ny2 * wHip);
        ctx.arc(hx2, hy2, wHip, Math.atan2(-ny2, -nx2), Math.atan2(ny2, nx2));
        ctx.closePath();
        ctx.fill();
      };
      drawThigh(-7, POSES.sitBack.lLU, '#111B2A');   // the far thigh (deeper cloth)
      drawThigh(7, POSES.sitBack.rLU, '#16273C');   // the near thigh
      // pass 3: everything else (torso, near limbs) with the re-keyed pose
      drawStickmanV2(ctx, finalX, hy + 8, HOST_SCALE, g.t, { ...drawOpts, phase: 'rest' }, 7);
    } else {
      drawStickmanV2(ctx, finalX, hy + 8, HOST_SCALE, g.t, drawOpts, 7);
    }
  } else {
    const exitX = finalX + exitP * 320;
    const wp = walkIn(exitP * 900, finalX, exitX, 900, pose, HOST_SCALE, 7);
    drawStickmanV2(ctx, wp.x, hy + 8, HOST_SCALE, g.t, {
      // F17 residual (the P10 per-frame catch): at the right-column blocks
      // the exit walker's head crossed the reading column for the beat's
      // last 3-4 frames. The exit now FADES as it crosses (the classic
      // walk-out-and-dissolve), so the headline reads at every frame and
      // the transit reads as a natural exit, not a collision.
      alpha: 1 - exitP * 0.85,
      pose: { ...wp.pose, headTilt: Math.min(wp.pose.headTilt ?? 0, 5) },
      look: (s.lookRight ? 0.85 : s.lookLeft ? -0.85 : 0.1),
      talk: g.speaking ? talkAt(g.beatT, g.wordTimes) : 0,
    // U-3 (fix-run 2026-12 — THE FACE ACTS): the beat's voStyle clock drives
    // the brow band + mouth register (reveal/urgent lift + arch, quote
    // presses the line) — the same direction the TTS rate/pitch ride.
    voStyle: g.beat.voStyle,
      wordTexts: g.wordTexts,
      wordTimes: g.wordTimes,
      beatT: g.beatT,
      faceScale,
      walkPhase: wp.phase,
      hostBody: true,
      subject: true,
      prop,
      satchel,
      scarf: true,   // VFX-U1: the exit walker keeps the brand accent
      // P4: the exit walk keeps the classical pair — the rig derives the
      // plant squash from walkPhase; the launch stretch rides the voice.
      stretch: g.speaking ? launchPulse(g.beatT, g.wordTimes) * 0.9 : 0,
      armSmear: g.speaking
        ? Math.max(0, accentPulse(g.beatT, g.wordTimes, g.wordTexts) - 0.55) * 2.2
        : 0,
    }, 7);
  }
  registerFigure(String(s.sceneKey ?? 'host'), 'host', 'subject', HOST_SCALE, g.H, true);
  declareHostContact(`host@${Math.round(finalX)}`);
}

// ═════════════════════════════════════════════════════════════════════════════
// THE COLD OPEN — the invoice you may never see
// ═════════════════════════════════════════════════════════════════════════════
export function invoiceHook(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  suiteBg(g, { strength: 0.85, bokeh: 0.7, rays: true });

  // THE LEDGER — the relationship P&L builds its five columns, one per
  // beat of the opening VO (opening:true — the choreography never resets)
  const cols = ['DIRECT FEES', 'PRODUCT COSTS', 'EXECUTION ECONOMICS', 'THIRD-PARTY PAYMENTS', 'FINANCING & CASH'];
  // MG-2 (fix-run 2026-12 — THE FEED MUSH): the five columns rode 26-32px
  // type in 215px columns — at the 320 twin the film's core physical
  // evidence resolved to a grey smear (convicted on
  // scene-invoiceHook-feed320: kickers 4.3px, items 4.7px at 0.9 alpha).
  // The feed-first hierarchy: the plate widens 0.56W -> 0.63W (columns
  // 215 -> 242px), the kickers ride 32/700 (the longest single word,
  // THIRD-PARTY, measures 210px < the 218px column interior), the status
  // verbs ride 34/700 at full ink, and each column carries TWO item rows
  // at 30/600 full ink instead of three at 0.9 — fewer, larger ink
  // masses. The $50,000 — the number that already survived — steps to the
  // 46px display tier. Benchmark: the film's own U-04 type-floor doctrine
  // ("readable on the 320 twin") + MG-2's conviction evidence.
  const ledgerW = W * 0.63;
  const ledgerX = W * 0.27;
  const ledgerY = H * 0.30;
  const colW2 = ledgerW / cols.length;
  // S4 (Market-Standard Visual Audit): the cold open's build keys on the RUN
  // clock — the five columns land once, in the opening choreography, and
  // NEVER replay at the beat seams (the old beat-local clock re-faded the
  // whole plate at every boundary of the three-beat run).
  // R-6 (market-standard visual audit — THE RUN-CLOCK FIX, fixes B-3): the
  // build keys on g.runT — absolute time inside the sceneKey RUN — so the
  // interrupted re-entry (the hook-promise host beat between the two
  // hook-invoice visits) no longer resets the P&L: the five columns land
  // ONCE for the whole run and the plate never empties (the S4 contract
  // becomes true on screen).
  // S13 + U12 (Market-Standard Visual Audit — EARLY CONTENT): the cold
  // open's plate held near-empty for the film's most watched seconds — the
  // first column only completed at ~0.9s and the fifth at ~2.8s (the
  // audit's dead-plate finding). The build tightens: the first column
  // lands fully by ~0.65s and all five by ~2.1s, so the plate carries
  // content from the first beat of the promise.
  const appear = (i: number) => easeOutCubic(clamp01((g.runT - 260 - i * 360) / 420));
  // the fee example the film already wrote for the $50,000 card — routed
  // into the plate it belongs to (S3): the direct-fee column carries the
  // worked arithmetic, the other four carry their line items as mini
  // ledger rows, and every column carries its own weight bar.
  const colItems = [
    // SB-01 (report flaw register · THE HOOK'S STRUCTURE EVIDENCE): the
    // columns' line items rode 26px inside ~180px columns — at feed scale
    // the plate read as five bars plus one gold $50,000. The items ride
    // 28px with ≤2-word copy (the R8 device): the five families' evidence
    // survives the 320px twin (benchmark: How Money Works — text forward,
    // one read per card).
    ['advisory fees', 'custody'],
    ['fund expenses', 'performance fees', 'feeder layers'],
    ['commissions', 'bond markups', 'FX spreads'],
    ['distribution', 'trailing', 'placement'],
    ['cash spread', 'credit margin', 'conditions'],
];
  // MG-2: the feed carries TWO items per column — the two the VO names
  // first. The third item stays in the script (the spoken list), off the
  // plate the phone has to parse.
  const FEED_ITEMS = 2;
  // the glass plate — its rise keys on the run clock too: the plate itself
  // re-fading at the re-entry seam was the other half of the B-3 vanish.
  {
    const rise = slideUp(g.runT, 620, 44);
    ctx.save();
    ctx.translate(0, rise.dy);
    ctx.globalAlpha = rise.a;
    card(ctx, ledgerX - 30, ledgerY - 86, ledgerW + 60, 420, { r: 20, glow: rgba(PALETTE.gold, 0.14) });
    // the plate's title row
    kickText(ctx, 'THE RELATIONSHIP P&L', ledgerX + 6, ledgerY - 44, { size: 30, fill: PALETTE.goldInk, spacing: 6 });
    // the five columns build left to right
    cols.forEach((c, i) => {
      const a = appear(i);
      if (a <= 0) return;
      const cx = ledgerX + i * colW2;
      ctx.save();
      ctx.globalAlpha = a;
      // the column shaft — a tone wash rising
      const colTone: Tone = i === 4 ? 'gold' : i % 2 === 0 ? 'up' : 'neutral';
      const tn = TONE(colTone);
      const shaftH = 240 * a;
      const grad = ctx.createLinearGradient(0, ledgerY + 30, 0, ledgerY + 30 + shaftH);
      grad.addColorStop(0, rgba(tn.main, 0.34));
      grad.addColorStop(1, rgba(tn.main, 0.06));
      ctx.fillStyle = grad;
      roundRect(ctx, cx + 10, ledgerY + 30, colW2 - 20, shaftH, 10);
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.8);
      ctx.lineWidth = 1.5;
      roundRect(ctx, cx + 10, ledgerY + 30, colW2 - 20, shaftH, 10);
      ctx.stroke();
      // the column label — two wrapped lines (MG-2: 32/700, feed mass)
      setFont(ctx, 32, 700, FONT_UI);
      ctx.fillStyle = PALETTE.ink;
      const words = c.split(' ');
      let ly = ledgerY + 64;
      let line = '';
      for (const w of words) {
        const cand = line ? `${line} ${w}` : w;
        if (ctx.measureText(cand).width > colW2 - 24 && line) {
          ctx.fillText(line, cx + 20, ly);
          ly += 40;
          line = w;
        } else line = cand;
      }
      ctx.fillText(line, cx + 20, ly);
      registerText(`pnl-kicker-${i}`, cx + 20, ly - 62, colW2 - 24, 62);
      // the weight line — "what you paid" style sub-copy per column
      // U-04: every reading line rides the 26px floor (the 23px weight line
      // and 19-20px ledger items were the audit's fine-print conviction).
      // P9/F13b (visual audit — THE COLUMN SUB-LINES SURVIVE THE FEED): the
      // weight line is the column's semantic key — 26 → 28 with the alpha
      // lifted, readable on the 320 twin.
      // the independent panel's re-review: 28px still resolved to mush at
      // the 320 twin — 32/700 condensed to the column's own width.
      // MG-2: 34/700 at FULL ink — the status verb is the feed's read.
      setFont(ctx, 34, 700, FONT_UI);
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(['debited', 'deducted', 'embedded', 'received', 'cash & lending'][i], cx + 20, ledgerY + 272, colW2 - 30);
      registerText(`pnl-status-${i}`, cx + 20, ledgerY + 244, colW2 - 30, 36);
      // S3: the interior carries the evidence — the direct-fee column holds
      // the film's own worked example ($10,000,000 × 0.5% = $50,000/yr, the
      // hook-50k arithmetic), the other four hold their line items as mini
      // ledger rows, and every column's weight bar anchors its base.
      const iy = ledgerY + 112;
      if (i === 0) {
        // MG-2: the worked example rides the display tier it earns — the
        // one number the feed must read is the biggest ink mass on the
        // plate (46px, +38px leading so the arithmetic never crowds the
        // numeral's descender band at the twin).
        setFont(ctx, 46, 700, FONT_DISPLAY);
        ctx.fillStyle = PALETTE.goldDisplay;
        ctx.fillText('$50,000', cx + 20, iy + 34);
        setFont(ctx, 30, 600, FONT_UI);
        ctx.fillStyle = rgba(PALETTE.inkSoft, 1);
        ctx.fillText('a year — at 0.5%', cx + 20, iy + 74);
        setFont(ctx, 28, 500, FONT_UI);
        ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
        ctx.fillText('on $10,000,000', cx + 20, iy + 108);
      } else {
        (colItems[i] ?? []).slice(0, FEED_ITEMS).forEach((it, li) => {
          const ly = iy + 20 + li * 40;
          // U-04: the 20px ledger rows were the F-02 conviction — 26px floor.
          // maxWidth condenses the item to its own column (panel nit:
          // "performance fees abutting bond markups").
          // SB-01: the items ride the feed-density step (26 -> 28px).
          // MG-2: 30/600 at full ink, two rows, 40px leading.
          setFont(ctx, 30, 600, FONT_UI);
          ctx.fillStyle = PALETTE.ink;
          ctx.fillText(it, cx + 20, ly, colW2 - 40);
          // UPG-6(b) (Premium Visual Review 2026-12): the P&L's own item
          // lines join the 320px squint sweep's registry — the gate measures
          // the drawn ink, not just the plate rect.
          registerText(`pnl-item-${i}-${li}`, cx + 20, ly - 24, colW2 - 40, 30);
          ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.55);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(cx + 20, ly + 12);
          ctx.lineTo(cx + colW2 - 30, ly + 12);
          ctx.stroke();
        });
      }
      // the weight bar — the column's own mass line
      ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.75);
      roundRect(ctx, cx + 20, ledgerY + 244, colW2 - 54, 5, 2.5);
      ctx.fill();
      ctx.restore();
    });
    ctx.restore();
    registerRect('ledger', ledgerX - 30, ledgerY - 86, ledgerW + 60, 420);
    registerHeroObject('hook-invoice', 'ledger', ledgerW + 60, 420, W, H);
  }

  // THE COUNSELLOR — left, presenting the ledger as it builds
  const hy = H * 0.72;
  const hx = W * 0.16;
  const pose = Stickman.poseAt(g.t, {
    gesture: g.t > 2600 ? 'present' : 'talkA',
    speaking: g.speaking,
    seed: 11,
    sentenceId: g.sentenceId,
    prevSentenceId: g.prevSentenceId,
    sentenceT: g.sentenceT,
    wordTimes: g.wordTimes,
    words: g.wordTexts,
  });
  const pt = pivotTakeStart('hook-invoice', g.sentenceId, g.sentenceT, g.t, g.sceneT, 150, g.chapterIdx, g.sentenceDurMs);
  const drawn = pt >= 0 ? take(pose, g.t, pt) : pose;
  // S2: the cold open's presenter POINTS ONTO the relationship P&L — the
  // declared conviction point holds his presenting arm on the plate's
  // clearance band while the ledger builds (the machinery shipped and idle;
  // the frames showed him gesturing beside his panels, never onto them).
  const plateRect = { x: ledgerX - 30, y: ledgerY - 86, w: ledgerW + 60, h: 420 };
  subjectHalo(ctx, hx, hy - 250, 460, 0.9, { ...plateRect, groundY: hy });
  drawStickmanV2(ctx, hx, hy, HOST_SCALE, g.t, {
    pose: drawn,
    look: 0.75,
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
    // F-07 (THE COLD-OPEN GESTURE MIS-AIMS): the raise-class pose bent the
    // presenting elbow UP — the mitten saluted the sky above the plate's
    // top edge ("the arm grows from the head"). The point verb now bends
    // the elbow DOWN (bend: -1): the presenting arm reads as a level,
    // shoulder-rooted point ONTO the ledger, the niche's contact-verb
    // doctrine on the film's most-watched scene (report F-07 + U-03's
    // pickPointPose bucket: a plate at/below shoulder height → pointR).
    pointAt: { ...plateRect, hand: 'point', strength: 1, bend: -1 },
  }, 11);
  registerFigure('hook-invoice', 'hook-host', 'subject', HOST_SCALE, g.H, true);
  declareHostContact('invoice-host');

  // THE CLOSING LINE of the open — "the invoice" phrase rides a champagne underline
  // (R-6: keyed on the run clock with the build — the underline belongs to
  // the ledger's own choreography, not to the re-entry seam)
  if (g.runT > 5200) {
    const a = easeOutCubic(clamp01((g.runT - 5200) / 600));
    ctx.save();
    ctx.globalAlpha = a;
    // P9/F13b (visual audit — THE CAPTION CARRIES AT THE FEED): the plate
    // line rode 40px dim gold — at 320 it read as a smear under the
    // columns. 44px full goldDisplay with the weight up one step: the
    // film's own invoice caption parses on the phone.
    setFont(ctx, 44, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.goldDisplay;
    ctx.textAlign = 'center';
    const line = 'THE ECONOMIC INVOICE FOR THE RELATIONSHIP';
    ctx.fillText(line, W * 0.56, ledgerY + 424);
    goldRule(ctx, W * 0.56 - 300, ledgerY + 446, 600, a, { h: 4 });
    ctx.restore();
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// THE HERO STAT PLATE — one number, staged like a vault artifact
// ═════════════════════════════════════════════════════════════════════════════
export function statPlate(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  suiteBg(g, { strength: 0.85, bokeh: 0.55 });

  const big = (s.big as string) ?? '';
  const label = (s.label as string) ?? '';
  const tag = s.tag as string | undefined;
  const note = s.note as string | undefined;
  const tone: Tone = (s.tone as Tone) ?? 'gold';
  // F15: the reaction clock (hook-50k is a REACTIONS scene) — the same
  // envelope the camera push consumes drives the face's emotion blend.
  const rP = reactionAt(String(s.sceneKey ?? ''), g.t, g.d);

  // the vault card
  const cw = W * 0.52;
  const ch = 400;
  const cx = W * 0.06;
  const cy = H * 0.24;
  const pop = slideUp(g.t + 150, 300, 48); // AN-2 (visual review 2026-12): 640 → 440 — the chapter-entry room band shortens; the plate owns the frame sooner // AR-3: 440 → 300 with a 150ms head start — the plate is half-landed at frame 0, so the film opens on a staged room, not a dark rectangle
  ctx.save();
  ctx.translate(0, pop.dy);
  ctx.globalAlpha = pop.a;
  card(ctx, cx, cy, cw, ch, { r: 22, glow: rgba(PALETTE.gold, 0.12) });
  // the tone's corner wash inside the card
  const tn = TONE(tone);
  const wash = ctx.createRadialGradient(cx + cw - 140, cy + 120, 0, cx + cw - 140, cy + 120, 360);
  wash.addColorStop(0, rgba(tn.main, 0.16));
  wash.addColorStop(1, rgba(tn.main, 0));
  ctx.fillStyle = wash;
  ctx.save();
  roundRect(ctx, cx, cy, cw, ch, 22);
  ctx.clip();
  ctx.fillRect(cx, cy, cw, ch);
  ctx.restore();
  if (tag) {
    chip(ctx, tag.toUpperCase(), cx + 34, cy + 30, {
      bg: rgba(tn.soft, 0.9),
      fg: tn.main === PALETTE.goldDisplay ? PALETTE.goldInk : '#F1ECE1',
      border: rgba(tn.main, 0.6),
      size: 26,
      weight: 700,
    });
  }
  // THE NUMBER — Playfair display numeral, counting in with the pop
  // U3a (Counsellor fix pack — THE MONEY SHOT COUNTS): the film's biggest
  // number held one static plate for ~11.5s while the engine's own
  // fmtCountUp sat unused in easing.ts. The numeral now counts up on the
  // beat ($0 → $50,000 over 0.7–2.2s), the engraved rule sweeps under it,
  // and a microPulse glint re-strikes the plate every ~6s of the hold.
  setFont(ctx, 170, 800, FONT_DISPLAY);
  ctx.fillStyle = tn.main === PALETTE.goldDisplay ? PALETTE.goldDisplay : '#F8F4E9';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  // U-5 (Market-Standard Visual Audit — ENTRANCE FILL DISCIPLINE): the hero
  // value lands within 300ms of the cut (was 900ms) — the film's first
  // frame is the share-card; a near-black plate wastes the cheapest
  // impression the film gets. The count-up still runs (0.7-2.2s window
  // below); only the FIRST reveal moves earlier.
  const numA = easeOutCubic(clamp01((g.t + 150) / 220)); // AR-3: the same 150ms head start the pop rides — the number is on the first frame
  // U3a: count up with the film's own thousands separator; the settled
  // frame draws the script's own string ($50,000) — the count never
  // de-formats the payoff numeral (the panel's comma note).
  const countP = clamp01((g.sceneT - 560) / 1500); // AN-2: count joins the earlier plate
  const easedV = easeOutCubic(countP);
  // B-9 (market-standard visual audit — THE SHARE-CARD COUNT, fixes B-9):
  // the count-up passed through plausible-looking wrong numbers ($0 at
  // 0.3s; $17,452 → $47,198 mid-window) — arithmetic the film never
  // states, one screenshot away from being shared AS the claim. The count
  // now runs as a LEFT-TO-RIGHT DIGIT REVEAL over the script's own string:
  // every intermediate frame is a true prefix of $50,000 behind champagne
  // slot masks — the count's life survives, and no frame ever shows a
  // number the film does not state.
  const shown = countP >= 1
    ? big
    : big.split('').map((ch, i) => {
        const revealN = Math.ceil(easedV * big.length);
        return i < revealN ? ch : (/[0-9]/.test(ch) ? '·' : ch);
      }).join('');
  ctx.save();
  ctx.translate(cx + 34, cy + 240);
  ctx.scale(0.92 + 0.08 * numA, 0.92 + 0.08 * numA);
  ctx.globalAlpha = pop.a * numA;
  ctx.fillText(shown, 0, 0);
  ctx.restore();
  // U-2 Patch B: the numeral's drawn width — the anchor's x rides it
  const statBigW = ctx.measureText(shown).width * (0.92 + 0.08 * numA);
  registerRect('stat-big', cx + 34, cy + 90, cw - 68, 190);
  // the engraved rule under the number — sweeping in on the count's settle
  goldRule(ctx, cx + 36, cy + 268, 140 + 260 * clamp01((g.sceneT - 1200) / 900), clamp01((g.sceneT - 560) / 800), { h: 4 });
  // U3a: the hold's micro-event — one champagne glint sweep across the
  // numeral per ~6s (deterministic; scrub-safe).
  {
    const p = microPulse(String(s.sceneKey ?? 'stat'), g.t);
    if (p > 0) {
      ctx.save();
      ctx.globalAlpha = p * 0.5;
      const glintX = cx + 34 + (cw - 68) * (1 - p);
      const gl = ctx.createLinearGradient(glintX - 90, cy + 120, glintX + 90, cy + 240);
      gl.addColorStop(0, 'rgba(255, 244, 214, 0)');
      gl.addColorStop(0.5, 'rgba(255, 244, 214, 0.9)');
      gl.addColorStop(1, 'rgba(255, 244, 214, 0)');
      ctx.strokeStyle = gl;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(glintX - 60, cy + 130);
      ctx.lineTo(glintX + 60, cy + 230);
      ctx.stroke();
      ctx.restore();
    }
  }
  // the label
  setFont(ctx, 36, 600, FONT_UI);
  ctx.fillStyle = PALETTE.inkSoft;
  wrapText(ctx, label, cw - 80, 36, 600).slice(0, 2).forEach((ln, i) => {
    ctx.fillText(ln, cx + 36, cy + 300 + i * 44);
  });
  // the engraved rule under the number
  // (retired — the sweeping rule above carries it)
  ctx.restore();
  registerRect('stat-card', cx, cy, cw, ch);
  registerHeroObject(String(s.sceneKey ?? 'stat'), 'stat-card', cw, ch, W, H);
  // the impact grammar — ring + sparkles when the number lands
  if (g.t > 850 && g.t < 1800) {
    impactRing(ctx, cx + 200, cy + 200, g.t, 850, 190, 1.2, PALETTE.gold);
  }
  // S5 (Market-Standard Visual Audit): the arithmetic caveat — the film's
  // own discipline beat — moves UNDER the vault card, into its own clear
  // band above the caption zone. The old slot (cx+cw+60) ran the note into
  // the figure's head zone at exactly the moment the film was being most
  // careful about arithmetic.
  if (note) {
    const a = easeOutCubic(clamp01((g.sceneT - 900) / 600)); // AN-2: the trust line joins the earlier plate
    if (a > 0) {
      // U-2 Patch A (Market-Standard Visual Audit — THE DISCLOSURE BELONGS
      // TO THE PLATE): the note wrapped up to 1240px — its tail ran under
      // the Counsellor's legs in the film's first scene, occluding exactly
      // the trust signal the film advertises. The note now wraps INSIDE the
      // plate's own width (max two lines), ending 48px short of the
      // figure's standing zone; the disclosure reads in full, every frame.
      const noteMaxW = cw - 84;
      // P9/F13a (visual audit — THE TRUST LINE SURVIVES THE FEED): the
      // arithmetic disclosure rode 27px — ~4.5px at the 320 twin, dust.
      // 34px/600 with the line clock re-keyed (the independent panel's
      // re-review: 30px still resolved only under zoom) — the trust signal
      // reads on the phone where the audience actually is.
      setFont(ctx, 34, 600, FONT_UI);
      const noteLines = wrapText(ctx, note, noteMaxW, 34, 600).slice(0, 2);
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 34, 600, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      noteLines.forEach((ln, li) => {
        ctx.fillText(ln, cx + 36, cy + ch + 26 + li * 46, noteMaxW);
      });
      ctx.restore();
      // registered as plain content, NOT registerText: the cardPad assert
      // models reading text that lives INSIDE a card() plate (min 14px
      // bottom padding) — this caveat is a standalone band BELOW the vault
      // card, so the in-plate rule does not model it. The rect still joins
      // every pill/fixed/edge/caption-clearance check.
      setFont(ctx, 34, 600, FONT_UI);
      const nw = Math.min(Math.max(...noteLines.map((ln) => ctx.measureText(ln).width)), noteMaxW);
      registerRect('stat-note', cx + 36, cy + ch + 2, nw, 52 + (noteLines.length - 1) * 46);
    }
  }
  // S1+S2 (Market-Standard Visual Audit): the Counsellor steps INSIDE the
  // frame beside the vault card and his palm RESTS ON the card's edge — the
  // held-object verb the prop ledger sanctions (the statCards perch
  // pattern). U-11: the cameo rig rides the LADDER (cameo 1.7) — the
  // postage-stamp register the audit convicted (F-16) dies.
  // F15: during the reaction window the FACE engages the shipped shock key
  // (brow + jaw + eye read) instead of holding near-neutral — the acting
  // layer rides the same reactionAt() clock the camera push consumes.
  // U-2 Patch B: the gesture reads 'presenting the number' — the near arm
  // solves to the numeral's ANCHOR (its box center), the clearance band
  // expanding around the content, not the card corner.
  suiteHostSmall(g, cx + cw + 130, 'present', H * 0.665, FIGURE_SCALE.cameo, {
    look: -0.75,
    pointAt: {
      x: cx, y: cy, w: cw, h: ch,
      anchor: { x: cx + 34 + statBigW * 0.5, y: cy + 175 },   // the numeral
      hand: 'point', strength: 1,
    },
    dataRect: { x: cx, y: cy, w: cw, h: ch },
    // U12: keepArms + farArmRest — the $50,000 presenting silhouette stays
    // ONE ARM (the pointAt-solved near arm); the shock key's flung pair may
    // not re-mirror the double-point the audit convicted on exactly this
    // beat (the face still takes the gasp), and poseAt's far-arm lift is
    // rested to the trouser seam.
    emotion: { key: 'shock', amp: rP * 0.85, keepArms: true },
    farArmRest: true,
  });
  // U-2 Patch A (Market-Standard Visual Audit — THE DISCLOSURE BELONGS TO
  // THE PLATE): the source line right-aligns INTO the plate's zone — the
  // figure's standing zone is RESERVED, so the trust signal ('every stat
  // carries its source') is legible in the film's first scene. The bound
  // is the figure's left extent minus the 48px air gap; the screen-space
  // drawScreenSource honours it for this frame only.
  declareSourceBound(cx + cw + 130 - 90 - 48);
}

// ═════════════════════════════════════════════════════════════════════════════
// THE STATEMENT SLAM — Playfair ivory on the dark room, the Suite's loudest
// ═════════════════════════════════════════════════════════════════════════════
export function bigLine(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  suiteBg(g, { strength: 0.9, bokeh: 0 });

  // U-09 (STATEMENT PLATES GET A MOTIF, NOT A VOID): the slam shipped as
  // serif type over an empty room — a dark desk slab anchoring nothing, the
  // audit's "a slide". The statement backdrop patch (report Part 3 U-09):
  //   1) the Meridian Seal as a 12%-alpha watermark at the right third
  //   2) the desk slab one value step lighter — the caption band gets a
  //      partner instead of a void
  //   3) a top gold rule framing the serif line (with the existing
  //      underline: the line sits BETWEEN two gold rules)
  {
    ctx.save();
    ctx.globalAlpha = 0.12;
    drawK3D(ctx, W * 0.82, H * 0.30, 150, 1, 0, true);
    ctx.restore();
    ctx.save();
    ctx.fillStyle = rgba(mixHex(PALETTE.shadow, PALETTE.bgSoft, 0.45), 0.30);
    ctx.beginPath();
    ctx.moveTo(W * 0.03, H * 0.80);
    ctx.lineTo(W * 0.115, H * 0.645);
    ctx.lineTo(W * 0.885, H * 0.645);
    ctx.lineTo(W * 0.97, H * 0.80);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    goldRule(ctx, W * 0.30, H * 0.28, W * 0.40, clamp01(g.t / 900), { h: 4 });
  }

  const lines = ((g.s.lines as string[]) ?? []).slice(0, 2);
  const slam = g.t;
  // U-6 (Market-Standard Visual Audit — THE PUNCH LINE KEEPS ITS FACE):
  // the film's three biggest argument moments ran figure-free. bigLine
  // gains the silhouette-only cameo at the frame edge (present, no
  // contact) — the face stays in frame while the slam composition stays
  // clean. The side ALTERNATES by chapter parity so consecutive punch
  // lines never stack the same composition twice (the film already
  // rotates exits this way). The cameo draws BEFORE the type so the slam
  // paints OVER the edge silhouette — the designed read; the slam's text
  // registers are declared as the designed contact.
  {
    const SUITE_STAGE = 1080 * 0.64 + 8;
    const side = g.chapterIdx % 2 === 0 ? 1 : -1;
    // CP-2 (Premium Visual Review 2026-12 — THE SILHOUETTE CLEARS THE SERIF):
    // on the film's most quotable frames the edge silhouette's head poked
    // between the serif lines and the composite read as accidental (text
    // drew over the figure). The seat now clamps clear of the MEASURED
    // headline ink — the silhouette's body edge keeps ≥150px of air from
    // the serif's widest line, so no camera state walks the figure through
    // the statement (the drift moves figure and text together; the air is
    // camera-invariant).
    let inkHalf = 0;
    lines.forEach((ln, i) => {
      setFont(ctx, i === 0 ? 118 : 64, i === 0 ? 800 : 600, FONT_DISPLAY);
      inkHalf = Math.max(inkHalf, ctx.measureText(ln).width / 2);
    });
    const inkR = W / 2 + inkHalf, inkL = W / 2 - inkHalf;
    // U12 (Market-Standard Visual Audit — FIGURE PLACEMENT PASS): the left
    // seat at W*0.115 clipped the figure at the frame edge on the odd-
    // chapter slams (c4-big's "WHICH CONSTRAINTS EXIST" rendered him
    // half-out of frame — S-12). The left seat moves to W*0.155, keeping
    // the registered envelope inside the frame at the camera worst case.
    // UPGRADE P1c: the left seat gains another 0.02W of edge margin — with
    // the P1 mirror the gestures swing INWARD, so the seat can sit deeper
    // in the safe zone without costing composition.
    const cxEdge = side === 1
      ? Math.min(W - 210, Math.max(W * 0.885, inkR + 150))
      : Math.max(W * 0.115, Math.min(W * 0.175, inkL - 150));
    presenterCameo(g, cxEdge, SUITE_STAGE, FIGURE_SCALE.cameo, null, { present: true });
    declareHostContact('bigline-0', 'bigline-1');
  }
  // dead-still 500ms, then the dolly releases (the camera grammar handles
  // the move; here the TYPE lands as one block with a two-frame ghost)
  const blockA = clamp01(slam / 300);
  const slide = slideUp(g.t, 640, 52);

  lines.forEach((ln, i) => {
    const size = i === 0 ? 118 : 64;
    setFont(ctx, size, i === 0 ? 800 : 600, FONT_DISPLAY);
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(W / 2, H * (i === 0 ? 0.40 : 0.535) + slide.dy);
    // the motion-blur ghost — the two-frame smear the slam earns
    if (slam < 160) {
      ctx.globalAlpha = 0.3 * blockA;
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.fillText(ln, 14, 0);
    }
    ctx.globalAlpha = blockA * slide.a;
    ctx.fillStyle = i === 0 ? PALETTE.ink : PALETTE.goldDisplay;
    ctx.fillText(ln, 0, 0);
    ctx.restore();
    registerText(`bigline-${i}`, W / 2 - 830, H * (i === 0 ? 0.30 : 0.48), 1660, size * 1.3);
  });
  declareOnScreenHeadline(lines.join(' '));
  // U5 (visual review 2026-12 — THE STATEMENT'S SECOND READ, flaw AN-3):
  // bigLine held one composition for its whole 14s run — the novelty
  // audit's quietest window. The dead-still arrival stays (the statement
  // grammar is right) and the sentence itself becomes the event: each
  // statement word re-strokes in champagne for 320ms as its caption word
  // time passes (caption tokens map onto the statement's own words by a
  // normalized walk; unmatched tokens skip). Deterministic per frame.
  {
    const normTok = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const capWords = (g.wordTexts ?? []).map(normTok);
    const capT = g.wordTimes ?? [];
    const stmtToks = lines.flatMap((ln) => ln.split(/\s+/).filter(Boolean));
    const stmtRects: { x: number; y: number; w: number; h: number }[] = [];
    lines.forEach((ln, i) => {
      const size = i === 0 ? 118 : 64;
      setFont(ctx, size, i === 0 ? 800 : 600, FONT_DISPLAY);
      const toks = ln.split(/\s+/).filter(Boolean);
      const spaceW = ctx.measureText(' ').width;
      const widths = toks.map((tk) => ctx.measureText(tk).width);
      const total = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, toks.length - 1);
      let x = W / 2 - total / 2;
      const yBase = H * (i === 0 ? 0.40 : 0.535) + slide.dy;
      toks.forEach((tk, ti) => {
        stmtRects.push({ x, y: yBase - size * 0.86, w: widths[ti], h: size * 1.04 });
        x += widths[ti] + spaceW;
      });
    });
    let sCursor = 0;
    capWords.forEach((cw, i) => {
      const t0 = capT[i];
      if (t0 === undefined || !cw) return;
      while (sCursor < stmtRects.length && sCursor < stmtToks.length && normTok(stmtToks[sCursor]) !== cw) sCursor++;
      if (sCursor >= stmtRects.length || sCursor >= stmtToks.length) return;
      const rect = stmtRects[sCursor];
      sCursor++;
      const p = clamp01((g.beatT - t0) / 320);
      if (p <= 0 || p >= 1 || !rect) return;
      ctx.save();
      ctx.globalAlpha = 0.5 * Math.sin(Math.PI * p); // in-and-out glow
      ctx.strokeStyle = rgba(PALETTE.gold, 0.55);
      ctx.lineWidth = 3;
      ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
    });
  }
  // the underline wipes on + the impact grammar
  const ua = clamp01((g.sceneT - 420) / 480);
  if (ua > 0) {
    goldRule(ctx, W / 2 - 240 * easeOutCubic(ua), H * 0.615, 480 * easeOutCubic(ua), 1, { h: 7 });
  }
  if (g.t > 380) {
    microShake(g.t, 380, 10);
    impactRing(ctx, W / 2, H * 0.42, g.t, 380, 240, 1.6, PALETTE.gold);
    softBloom(ctx, W, H, g.t - 380, 200);
  }
  // the optional payoff field — dots behind the type (the suite's ledger grid)
  const payoff = g.s.dotPayoff as { gold: number; total: number; label?: string } | undefined;
  if (payoff) {
    const a = easeOutCubic(clamp01((g.sceneT - 700) / 900)) * 0.5;
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      const n = payoff.total;
      const cols = Math.ceil(Math.sqrt(n * (W / H)));
      const rows = Math.ceil(n / cols);
      const gx = W * 0.16;
      const gy = H * 0.68;
      const gw = W * 0.68;
      const step = gw / cols;
      for (let i = 0; i < n; i++) {
        const px = gx + (i % cols) * step;
        const py = gy + Math.floor(i / cols) * (step * 0.7);
        ctx.fillStyle = i < payoff.gold ? PALETTE.goldDisplay : rgba(PALETTE.inkFaint, 0.6);
        ctx.beginPath();
        ctx.arc(px, py, i < payoff.gold ? 7 : 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// THE WRITTEN QUESTION — the premium letter card
// ═════════════════════════════════════════════════════════════════════════════
export function questionPlate(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  suiteBg(g, { strength: 0.85, bokeh: 0.5 });

  const q = (s.q as string) ?? '';
  const note = s.note as string | undefined;
  const kick = (s.kicker as string) ?? 'PUT IT IN WRITING';

  // the letter — a tall glass card, a wax-seal corner
  const cw = W * 0.55;
  const cx = W * 0.065;
  const cy = H * 0.20;
  const ch = 470;
  const rise = slideUp(g.t, 660, 52);
  ctx.save();
  ctx.translate(0, rise.dy);
  ctx.globalAlpha = rise.a;
  card(ctx, cx, cy, cw, ch, { r: 20, glow: rgba(PALETTE.gold, 0.16) });
  // the seal — small meridian mark embossed top-right of the letter
  ctx.save();
  ctx.globalAlpha = rise.a * 0.9;
  drawK3D(ctx, cx + cw - 74, cy + 74, 34, easeOutCubic(clamp01(g.t / 700)), g.t, false, Math.min(1, g.t / 2000));
  ctx.restore();
  kickText(ctx, kick, cx + 36, cy + 64, { size: 28, fill: PALETTE.goldInk, spacing: 5 });
  // the question — Playfair italic-feel (Playfair has no italic here; use 600)
  setFont(ctx, 46, 600, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  wrapText(ctx, `“${q}”`, cw - 110, 46, 600).slice(0, 6).forEach((ln, i) => {
    ctx.fillText(ln, cx + 42, cy + 140 + i * 60);
  });
  // the signature rule — the letter's foot
  goldRule(ctx, cx + 42, cy + ch - 90, 180, clamp01((g.sceneT - 700) / 500), { h: 3 });
  // U11 (Market-Standard Visual Audit — SMALL-TYPE FLOORS): the footnote
  // was the frame's whisper line — inkFaint at 0.9 on the glass card, the
  // audit's "unreadable at 1080p, invisible at feed". The size holds the
  // 26px floor; the ink rises to the readable soft register.
  setFont(ctx, 26, 500, FONT_UI);
  ctx.fillStyle = rgba(PALETTE.inkSoft, 0.95);
  if (note) wrapText(ctx, note, cw - 90, 26, 500).slice(0, 2).forEach((ln, i) => {
    ctx.fillText(ln, cx + 42, cy + ch - 52 + i * 34);
  });
  ctx.restore();
  registerRect('question-card', cx, cy, cw, ch);
  registerHeroObject(String(s.sceneKey ?? 'question'), 'question-card', cw, ch, W, H);
  // the Counsellor, right, hands the question over
  // U1d: the anchor clamps to the camera-measured bound (1424) — the shipped
  // W*0.83 staging put his feet band past the frame edge at the reframe
  // camera's swing peak (the full-film sweep measured it).
  suiteHostSmall(g, Math.min(W * 0.83, 1424), 'present', H * 0.66, 1.6, { look: -0.7 });
}

// ═════════════════════════════════════════════════════════════════════════════
// THE QUOTE PLATE — pull-quote / disclaimer card
// ═════════════════════════════════════════════════════════════════════════════
export function quotePlate(g: SceneCtx): void {
  const ctx = ctxOf(g);
  const W = g.W;
  const H = g.H;
  const s = g.s;
  suiteBg(g, { strength: 0.88, bokeh: 0.4 });

  const kick = (s.kicker as string) ?? '';
  const lines = (s.lines as string[]) ?? [];
  const soft = s.soft as boolean | undefined;

  const py = H * 0.18;
  const pw = W * 0.66;
  const px = W * 0.5 - pw / 2;
  const ph = 120 + lines.length * 66 + 90;
  const rise = slideUp(g.t, 660, 52);
  ctx.save();
  ctx.translate(0, rise.dy);
  ctx.globalAlpha = rise.a;
  card(ctx, px, py, pw, Math.min(ph, H * 0.58), { r: 20, glow: soft ? undefined : rgba(PALETTE.gold, 0.14) });
  // the giant ghost quotation mark — breathing
  ctx.save();
  ctx.globalAlpha = rise.a * 0.14;
  setFont(ctx, 360, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.goldDisplay;
  ctx.textAlign = 'left';
  const breathe = 1 + Math.sin(g.t / 2400) * 0.02;
  ctx.save();
  ctx.translate(px + 30, py + 300);
  ctx.scale(breathe, breathe);
  ctx.fillText('“', 0, 0);
  ctx.restore();
  ctx.restore();
  if (kick) kickText(ctx, kick.toUpperCase(), px + 48, py + 66, { size: 28, fill: PALETTE.goldInk, spacing: 5 });
  setFont(ctx, 42, 600, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  lines.forEach((ln, i) => {
    ctx.fillText(ln, px + 52, py + 140 + i * 62, pw - 110);
  });
  ctx.restore();
  registerRect('quote-card', px, py, pw, Math.min(ph, H * 0.58));
  registerHeroObject(String(s.sceneKey ?? 'quote'), 'quote-card', pw, Math.min(ph, H * 0.58), W, H);
  // R-8 (market-standard visual audit — TOTAL FIGURE COVERAGE, fixes B-4):
  // the quote cards shipped figure-free — 16s text plates with no presenter,
  // no aiming, no reaction (the 'slide' where secondary audiences leave).
  // The certified cameo rung joins the card: the Counsellor parks on the
  // clearance band at the card's right edge and declares the contact (the
  // same pattern as gapBars), so the source-quote rooms keep the
  // 'person at the whiteboard' contract.
  presenterCameo(
    // B-07 (Market-Standard Visual Audit): the shipped seat (0.865 of W)
    // stood the figure ON the quote card's right edge — his silhouette
    // competed with the quote text's last column. The seat moves to 0.90:
    // the torso clears the card by ~80px, and the U8 touch beat still
    // lands the hand ON the card's near edge (the designed contact).
    g, W * 0.90, 1080 * 0.64 + 8, 1.7,
    { x: px, y: py, w: pw, h: Math.min(ph, H * 0.58) },   // the letter card
  );
  declareHostContact('quote-card');   // the cameo arm parks on the card's
                                      // clearance band; the card rect is the
                                      // declared contact (same pattern as gapBars)
}

function ctxOf(g: SceneCtx): CanvasRenderingContext2D {
  return g.ctx;
}

// ═════════════════════════════════════════════════════════════════════════════
// THE CLOSING PLATE — "Make the premium a decision — not a default."
// ═════════════════════════════════════════════════════════════════════════════
export function closingPlate(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  suiteBg(g, { strength: 0.9, bokeh: 0.35, rays: true, furniture: false });

  // U-09 (the closing plate shares the statement motif): the seal already
  // anchors the center-top; the desk slab lifts one value step and a top
  // gold rule frames the serif line — the lower third stops reading as an
  // empty dark band (report Part 3 U-09).
  {
    ctx.save();
    ctx.fillStyle = rgba(mixHex(PALETTE.shadow, PALETTE.bgSoft, 0.45), 0.30);
    ctx.beginPath();
    ctx.moveTo(W * 0.03, H * 0.80);
    ctx.lineTo(W * 0.115, H * 0.645);
    ctx.lineTo(W * 0.885, H * 0.645);
    ctx.lineTo(W * 0.97, H * 0.80);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    goldRule(ctx, W * 0.30, H * 0.40, W * 0.40, clamp01(g.t / 900), { h: 4 });
  }

  // SB-3 (visual review 2026-12 — THE BRAND IS FURNITURE, NOT THE SUBJECT):
  // the Meridian Seal shipped enlarged into a bare gold ring as the frame's
  // main object — the closing thought got a logo, not an image. The seal
  // retires to its brand-mark register (64, top-right, where every other
  // statement plate puts it); the desk slab + the serif line stay the
  // scene's hero. The ring pulse stands down with it.
  drawK3D(ctx, W * 0.885, H * 0.135, 64, easeOutCubic(clamp01(g.t / 700)), g.t, false, Math.min(1, g.t / 2000));
  void sealRingPulse;

  const lines = ((g.s.lines as string[]) ?? ['MAKE THE PREMIUM A DECISION —', 'NOT A DEFAULT.']).slice(0, 2);
  lines.forEach((ln, i) => {
    const size = i === 0 ? 96 : 72;
    setFont(ctx, size, 700, FONT_DISPLAY);
    ctx.textAlign = 'center';
    // R-5 (market-standard visual audit — ENTRANCE-FILL DISCIPLINE, fixes
    // B-2): the serif line landed at 500ms — the desk slab + the seal sat
    // EMPTY for ~0.8s on the film's closing thesis beat. Line one moves
    // 500 → 180ms: text lands with (never after) its container.
    const a = easeOutCubic(clamp01((g.sceneT - (i === 0 ? 180 : 500) - (i === 0 ? 0 : 350)) / (i === 0 ? 420 : 600)));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = i === 0 ? PALETTE.ink : PALETTE.goldDisplay;
    // U2: the statement's second line shipped at 0.72H — its descenders rode
    // into the caption pill's band. The block lifts one step.
    ctx.fillText(ln, W / 2, H * 0.55 + i * 96);
    ctx.restore();
    // the band height fits the glyph box (0.95·size) — the two lines sit 96px
    // apart and their registered bands must not overlap at the camera peak
    // (the chunk-15 text-vs-text flag was band-vs-band, not glyph-vs-glyph)
    registerText(`close-${i}`, W / 2 - 850, H * (0.475 + i * 0.088), 1700, size * 0.95);
  });
  declareOnScreenHeadline(lines.join(' '));
  if (g.t > 1200) {
    microShake(g.t, 1200, 9);
    impactRing(ctx, W / 2, H * 0.58, g.t, 1200, 260, 1.5, PALETTE.gold);
  }
  const kick = g.s.kicker as string | undefined;
  if (kick) {
    const a = easeOutCubic(clamp01((g.sceneT - 1900) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      kickText(ctx, kick.toUpperCase(), W / 2, H * 0.66, { size: 30, fill: PALETTE.inkSoft, spacing: 6, align: 'center' });
      ctx.restore();
    }
  }
}

/** The seal's ring pulse — one expanding champagne ring behind the mark. */
function sealRingPulse(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, p: number): void {
  if (p <= 0 || p >= 1) return;
  ctx.save();
  ctx.globalAlpha = (1 - p) * 0.5;
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r * (0.7 + 0.5 * easeOutCubic(p)), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// ═════════════════════════════════════════════════════════════════════════════
// THE COMMENT PROMPT — the seal + the question chip
// ═════════════════════════════════════════════════════════════════════════════
export function commentPrompt(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  const s = g.s;
  suiteBg(g, { strength: 0.82, bokeh: 0.7, furniture: false });

  const question = (s.question as string) ?? 'Which test comes first for you?';
  const sub = (s.sub as string) ?? '';
  // SB-3: the seal retires to its brand-mark register beside the card —
  // the QUESTION CARD is the scene's subject (with the cameo + chips),
  // not the logo.
  drawK3D(ctx, W * 0.885, H * 0.135, 64, easeOutCubic(clamp01(g.t / 700)), g.t, false, Math.min(1, g.t / 2000));
  // the question card right
  const qx = W * 0.42;
  const qy = H * 0.27;
  card(ctx, qx, qy, W * 0.5, 300, { r: 20, glow: rgba(PALETTE.gold, 0.12) });
  kickText(ctx, 'THE COMMENT AGENDA', qx + 36, qy + 62, { size: 28, fill: PALETTE.goldInk, spacing: 5 });
  setFont(ctx, 46, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  wrapText(ctx, question, W * 0.5 - 90, 46, 700).slice(0, 3).forEach((ln, i) => {
    ctx.fillText(ln, qx + 40, qy + 130 + i * 58);
  });
  if (sub) {
    setFont(ctx, 28, 500, FONT_UI);
    ctx.fillStyle = rgba(PALETTE.inkSoft, 0.9);
    wrapText(ctx, sub, W * 0.5 - 90, 28, 500).slice(0, 2).forEach((ln, i) => {
      ctx.fillText(ln, qx + 40, qy + 240 + i * 36);
    });
  }
  registerRect('comment-card', qx, qy, W * 0.5, 300);
  registerHeroObject(String(s.sceneKey ?? 'comment'), 'comment-card', W * 0.5, 300, W, H);
  declareOnScreenHeadline(question);
  // the five agenda chips — the audit's own options
  // U1a (Counsellor fix pack — THE CHIPS WRAP): five chips of ~260–320px
  // need ~1,450px but the row had ~1,070 — two chips shipped off-frame
  // ("the personalization" clipped mid-word, "the continuity" entirely
  // outside). The row now WRAPS at the card's hard right bound, per the
  // audit's own snippet, and each row clears the caption band.
  const chips = (s.chips as string[] | undefined) ?? [];
  if (chips.length) {
    // U1a (Counsellor fix pack — THE CHIPS WRAP): five chips of ~260–320px
    // need ~1,450px but the row under the card had ~1,070 — two chips
    // shipped off-frame ("the personalization" clipped mid-word, "the
    // continuity" entirely outside). The row now runs the FULL frame width
    // below the card (the seal's zone ends at ~576) and WRAPS at the
    // camera-safe bound — all five chips land on one row, fully inside at
    // the certified camera worst case (the probe measured reframe 1.12 +
    // drift: design content must end ≤ ~1700).
    // U12 (Market-Standard Visual Audit — FIGURE PLACEMENT PASS): the
    // figure's seat sat at W*0.115 with the chip row starting at x=120 —
    // the cameo stood ON the first agenda chip ('the real cost' partially
    // behind his leg) and clipped at the left frame edge at the camera
    // worst case (S-12). The seat moves right to W*0.155 and the chip row
    // starts BEYOND the figure's registered envelope (seat + half-rig + air).
    const cameoSeat = W * 0.155;
    const rowStartX = Math.round(cameoSeat + 132);
    const rowMaxW = 1700 - rowStartX;
    let cx2 = rowStartX;
    let cy2 = qy + 320;
    chips.slice(0, 3).forEach((c, i) => {
      const w2 = chipWidth(ctx, c, { size: 30 });
      if (cx2 + w2 > rowStartX + rowMaxW) { cx2 = rowStartX; cy2 += 56; }   // wrap to next row
      cx2 += chip(ctx, c, cx2, cy2, {
        bg: 'rgba(19, 38, 56, 0.85)',
        fg: PALETTE.ink,
        border: rgba(PALETTE.cardBorder, 0.9),
        size: 30,
        settle: { t: g.t, landT: 700 + i * 150 },
      }) + 16;
    });
    registerRect('comment-chips', rowStartX, cy2 + 22, Math.min(cx2 - rowStartX, rowMaxW), 58);
  }
  // R-4 (Market-Standard Visual Audit §4.3 — THE BINGE BRIDGE): the
  // fourDoors + commentPrompt sequence is the natural bridge to the next
  // video. P9/F10 (visual audit — THE BOTTOM ZONE BREATHES): the NEXT ON
  // serif line retires from this frame — the end screen's teaser card
  // already carries the next title and the WATCH NEXT button carries the
  // job, and the comment frame keeps question card + three chips + caption
  // without stacking a fifth element into the caption-adjacent band.
  // R-8 (market-standard visual audit — TOTAL FIGURE COVERAGE, fixes B-4):
  // the final engagement beat shipped figure-free with a static ~12s tail
  // (B-10). The Counsellor joins at the silhouette register (U-6) — the
  // seal owns the left third, the presenter stands beside it presenting the
  // question card without crossing it — and his talk-cycle motion carries
  // the tail while the chips' settle stagger lands.
  // U12: the seat moves 0.115 -> 0.155 of W — the shipped seat clipped the
  // figure at the left frame edge at the camera worst case and parked him
  // on the first agenda chip (S-12).
  presenterCameo(
    g, W * 0.155, 1080 * 0.64 + 8, 1.7, null, { present: true },
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// THE END SCREEN — next-week card + WATCH NEXT
// ═════════════════════════════════════════════════════════════════════════════
export function endScreen(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  suiteBg(g, { strength: 0.9, bokeh: 0.55, rays: true });

  // the teaser card left — the Suite's glass, the seal watermark
  const cardX = W * 0.075;
  const cardY = H * 0.22;
  const cardW = W * 0.36;
  const cardH = H * 0.44;
  const pop = slideUp(g.t, 700, 50);
  ctx.save();
  ctx.translate(0, pop.dy);
  ctx.globalAlpha = pop.a;
  card(ctx, cardX, cardY, cardW, cardH, { r: 22, glow: rgba(PALETTE.gold, 0.18) });
  // S6 (Market-Standard Visual Audit): the seal is the brand — parking it on
  // the card's own text was the one place it should never sit (the gold ring
  // rode directly behind the teaser title's words). It re-homes to the
  // card's lower-right as the banknote seal: the brand mark, clear of every
  // text line by construction (the title block clamps to three lines and
  // auto-shrinks to keep the seal zone text-free).
  drawK3D(ctx, cardX + cardW - 86, cardY + cardH - 96, 48, easeOutCubic(clamp01(g.t / 800)), g.t, false, Math.min(1, g.t / 2200));
  kickText(ctx, 'NEXT WEEK', cardX + 36, cardY + 74, { size: 30, fill: PALETTE.goldInk, spacing: 6 });
  // the teaser title — auto-shrink to three wrapped lines (the seal's zone
  // below stays text-free at every title length)
  {
    let size = 40;
    let lines = wrapText(ctx, g.nextVideoTitle, cardW - 80, size, 700);
    while (lines.length > 3 && size > 30) {
      size -= 2;
      lines = wrapText(ctx, g.nextVideoTitle, cardW - 80, size, 700);
    }
    setFont(ctx, size, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    lines.slice(0, 3).forEach((ln, i) => {
      ctx.fillText(ln, cardX + 38, cardY + 150 + i * (size + 12));
    });
  }
  ctx.restore();
  registerRect('end-card', cardX, cardY, cardW, cardH);
  registerHeroObject('end-card', 'end-card', cardW, cardH, W, H);

  // the WATCH NEXT chip — jade, clamped above the caption zone
  {
    // U2: the chip's TOP clamp still let its 78px body reach 838 — deep in
    // the caption pill's band. The clamp now bounds the chip's BOTTOM edge
    // (644 + 78 = 722, inside the 40px clearance law at the camera worst).
    const cy = Math.min(cardY + cardH + 44, 644);
    const cw2 = 480;
    const ch2 = 78;
    const cx2 = cardX + 40;
    const a = easeOutCubic(clamp01((g.sceneT - 700) / 500));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.up;
    roundRect(ctx, cx2, cy, cw2, ch2, 39);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.upVivid, 0.9);
    ctx.lineWidth = 2;
    roundRect(ctx, cx2, cy, cw2, ch2, 39);
    ctx.stroke();
    setFont(ctx, 32, 800, FONT_UI);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('WATCH NEXT', cx2 + 44, cy + ch2 / 2 + 2);
    // the champagne chevron — AD-3 (visual review 2026-12): the end plate's
    // only motion was the karaoke highlight; the end screen is where
    // sessions either chain or die. The chevron NUDGES right on a 2.2s
    // loop — the click affordance performs for the whole tail.
    const nudge = Math.sin((g.t / 2200) * Math.PI * 2) * 6;
    ctx.save();
    ctx.translate(nudge, 0);
    ctx.strokeStyle = PALETTE.goldDisplay;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx2 + cw2 - 74, cy + ch2 / 2 - 12);
    ctx.lineTo(cx2 + cw2 - 52, cy + ch2 / 2);
    ctx.lineTo(cx2 + cw2 - 74, cy + ch2 / 2 + 12);
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    registerRect('watch-next', cx2, cy, cw2, ch2);
  }

  // AD-3 — THE SUBSCRIBE AFFORDANCE: a champagne pill pops at 2.2s beside
  // WATCH NEXT (the critique: "no subscribe affordance... doesn't earn the
  // next click"), its diamond mark breathing with the same clock family.
  {
    const cy3 = Math.min(H * 0.22 + H * 0.44 + 44, 644);
    const cx3 = W * 0.075 + 560;
    const a3 = easeOutCubic(clamp01((g.sceneT - 2200) / 500));
    if (a3 > 0.01) {
      const cw3 = 300, ch3 = 78;
      ctx.save();
      ctx.globalAlpha = a3;
      ctx.fillStyle = rgba(PALETTE.card, 0.85);
      roundRect(ctx, cx3, cy3, cw3, ch3, 39);
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.gold, 0.75);
      ctx.lineWidth = 2;
      roundRect(ctx, cx3, cy3, cw3, ch3, 39);
      ctx.stroke();
      ctx.save();
      ctx.translate(cx3 + 42, cy3 + ch3 / 2);
      ctx.rotate(Math.PI / 4);
      const diaP = 1 + 0.14 * Math.sin((g.t / 1300) * Math.PI * 2);
      ctx.scale(diaP, diaP);
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
      setFont(ctx, 30, 800, FONT_UI);
      ctx.fillStyle = PALETTE.goldInk;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('SUBSCRIBE', cx3 + 74, cy3 + ch3 / 2 + 2);
      ctx.restore();
      registerRect('subscribe-chip', cx3, cy3, cw3, ch3);
    }
  }

  // the Counsellor — right, farewell (U-11: hero rung)
  // B-10 (market-standard visual audit): the farewell gesture aims at the
  // WATCH NEXT card — the last 40 seconds decide the session's next video,
  // and the un-aimed ending left the click path to chance. Choreography:
  // while the chip lands (first half of the beat) the hero POINTS AT the
  // WATCH NEXT chip; on the farewell hold the arm releases into A-7's
  // dedicated thumbs-up glyph — the send-off confirms the relationship.
  {
    const hy = H * 0.66;
    const hx = W * 0.80;
    subjectHalo(ctx, hx, hy - 250, 430, 0.9);
    const pose = Stickman.poseAt(g.t, { gesture: 'thumbsUp', speaking: g.speaking, seed: 21 });
    // the WATCH NEXT chip's rect — the aim target (mirror the block above)
    const wnx = W * 0.075 + 40;
    const wny = Math.min(H * 0.22 + H * 0.44 + 44, 644);
    drawStickmanV2(ctx, hx, hy, FIGURE_SCALE.hero, g.t, {
      pose,
      talk: g.speaking ? talkAt(g.beatT, g.wordTimes) : 0,
    // U-3 (fix-run 2026-12 — THE FACE ACTS): the beat's voStyle clock drives
    // the brow band + mouth register (reveal/urgent lift + arch, quote
    // presses the line) — the same direction the TTS rate/pitch ride.
    voStyle: g.beat.voStyle,
      wordTexts: g.wordTexts,
      wordTimes: g.wordTimes,
      beatT: g.beatT,
      look: -0.5,
      subject: true,
      hostBody: true,
      scarf: true,   // VFX-U1: the farewell hero wears the brand accent
      pointAt: g.t < 8000 ? { x: wnx, y: wny, w: 480, h: 78, hand: 'point', strength: 1, bend: 1 } : undefined,
    }, 21);
    registerFigure('end-host', 'end-host', 'subject', FIGURE_SCALE.hero, g.H, true);
    declareHostContact('end-host');
  }
}
