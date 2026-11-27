/**
 * THE SUITE SCENES — presenter & statement layer.
 *
 * The Counsellor: the suited presenter at his three stage blocks, staged
 * editorially (figure left, type column right), with the Suite's glass
 * and champagne materials. Statement scenes slam Playfair ivory type on
 * the dark rooms. Every drawer takes only SceneCtx and reads its props
 * from g.s — the same contract the whole engine shares.
 */

import { clamp01, easeInOutSine, easeOutCubic, easeOutQuad, hashStr, landPulse } from './easing';
import { PALETTE, TONE, card, chip, rgba, roundRect, setFont, glowBlob, paintBg, scenePlate, chapterFamily, FONT_DISPLAY, FONT_UI, CAPTION_ZONE_TOP, TYPE_FLOOR, goldRule, kicker as kickText } from './theme';
import { bokehField, drawK3D, softBloom, kMotifs, lightRays, slideUp, subjectHalo, microShake, impactRing, depthShift, camState } from './effects';
import { Stickman, POSES, blendPose, walkIn, nodPulse, accentPulse, launchPulse, walkSmear, take, heroTake } from './stickman';
import { drawStickmanV2, talkAt } from './stickman-v2';
import { SceneCtx, declareOnScreenHeadline, reactionAt } from './scene-context';
import { pivotTakeStart, stageMoves, stageRestIdx, stageStartIdx } from './pivots';
import { wrapText } from './charts';
import { registerRect, registerText, declareHostContact } from './collision';
import { registerFigure, hostScaleRig } from './scale-law';
import { registerHeroObject } from './composition';

// ── THE COUNSELLOR'S STAGE ───────────────────────────────────────────────────
export const HOST_GROUND = 1080 * 0.655;
export const HOST_SCALE = 2.6;
const HOST_BLOCKS = [1920 * 0.245, 1920 * 0.31, 1920 * 0.375];

type Tone = 'up' | 'down' | 'gold' | 'neutral';

/** The Suite room painter every scene in this file shares. */
function suiteBg(
  g: SceneCtx,
  opts: { strength?: number; bokeh?: number; rays?: boolean } = {}
): void {
  const { strength = 0.8, bokeh = 0.8, rays = false } = opts;
  paintBg(g.ctx, g.W, g.H, g.t, g.chapterTone);
  scenePlate(g.ctx, g.W, g.H, (g.chapterTone ?? 'neutral') as Tone, strength, chapterFamily(g.chapterIdx));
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

/** The side-host staging helper — the smaller figure beside data scenes. */
function suiteHostSmall(
  g: SceneCtx,
  x: number,
  gesture: string,
  groundY: number,
  rigScale: number,
  opts: { look?: number; contact?: { x: number; y: number; hand?: 'palm' | 'point' | 'fist'; easeAt?: number }; alpha?: number } = {}
): void {
  const ctx = g.ctx;
  const tier: 'subject' | 'participant' | 'marker' = rigScale >= 2.0 ? 'subject' : rigScale >= 1.4 ? 'participant' : 'marker';
  const rig = rigScale;
  const seed = hashStr(String(g.s.sceneKey ?? 'suite')) % 97;
  const pose = Stickman.poseAt(g.t, {
    gesture,
    speaking: g.speaking,
    seed,
    sentenceId: g.sentenceId,
    prevSentenceId: g.prevSentenceId,
    sentenceT: g.sentenceT,
    wordTimes: g.wordTimes,
    words: g.wordTexts,
  });
  subjectHalo(ctx, x, groundY - 250 * rigScale, 430, 0.85);
  drawStickmanV2(ctx, x, groundY, rig, g.t, {
    pose,
    alpha: opts.alpha ?? 1,
    look: opts.look ?? 0.2,
    talk: g.speaking ? talkAt(g.beatT, g.wordTimes) : 0,
    wordTexts: g.wordTexts,
    wordTimes: g.wordTimes,
    beatT: g.beatT,
    contact: opts.contact,
    subject: tier === 'subject',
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

  // the spotlight pool — the key light finds the presenter
  subjectHalo(ctx, hxTarget, hy - 260, 500, 0.95);

  // walk-in + blocking: the trapezoid walk the engine certifies
  let x = hxTarget;
  let walkPhase: number | undefined;
  let arrivePose = Stickman.poseAt(g.t, {
    gesture,
    speaking: g.speaking,
    seed: 7,
    sentenceId: g.sentenceId,
    prevSentenceId: g.prevSentenceId,
    sentenceT: g.sentenceT,
    wordTimes: g.wordTimes,
    words: g.wordTexts,
  });
  let walking = false;
  if (entrance === 'walk' && g.t < 1500) {
    const w = walkIn(g.t, -110, hxTarget, 1500, arrivePose, HOST_SCALE, 7);
    x = w.x;
    arrivePose = w.pose;
    walking = w.walking;
    if (w.walking) walkPhase = w.phase;
  } else if (entrance === 'none') {
    // stay put
  } else if (entrance === 'walk') {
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

  // THE COUNSELLOR — pose selection: explicit gesture prop wins; otherwise
  // the voStyle keys the family (urgent → point, calm → present, quote → wry)
  const voStyleGesture =
    g.beat.voStyle === 'urgent' ? 'pointR'
    : g.beat.voStyle === 'quote' ? 'wry'
    : g.beat.voStyle === 'reveal' ? 'heroPresent'
    : g.beat.voStyle === 'calm' ? 'present'
    : 'talkA';
  const basePose = Stickman.poseAt(g.t, {
    gesture: gesture !== 'present' || g.speaking ? gesture : voStyleGesture,
    speaking: g.speaking,
    seed: 7,
    sentenceId: g.sentenceId,
    prevSentenceId: g.prevSentenceId,
    sentenceT: g.sentenceT,
    wordTimes: g.wordTimes,
    words: g.wordTexts,
  });
  // the pivot take — chapter openers and turn sentences
  const pt = pivotTakeStart(s.sceneKey as string, g.sentenceId, g.sentenceT, g.t, g.sceneT, 150, g.chapterIdx, g.sentenceDurMs);
  let pose = basePose;
  if (pt >= 0) pose = take(basePose, g.t, pt);
  // the reaction window — the held close-up read
  const rP = reactionAt(s.sceneKey as string, g.t, g.d);
  // C3 (Market-Standard Visual Audit — THE LOCKED RATIO): the reaction
  // window's faceScale rode 1.45 — a third of the frame's figure height
  // was head (the bobblehead read). The window now pushes to the HEAD_LOCK
  // staging cap (1.10) — the close-up read survives, the ratio stays in
  // the caricature band at every camera.
  const faceScale = 1 + rP * 0.10;

  // the walk smear + accent pulses ride the draw
  const smear = walkSmear(walkPhase);
  drawStickmanV2(ctx, finalX, hy + 8, HOST_SCALE, g.t, {
    pose,
    look: (s.lookRight ? 0.85 : s.lookLeft ? -0.85 : 0.1),
    talk: g.speaking ? talkAt(g.beatT, g.wordTimes) : 0,
    wordTexts: g.wordTexts,
    wordTimes: g.wordTimes,
    beatT: g.beatT,
    faceScale,
    walkPhase,
    smear,
    subject: true,
    hostBody: true,
    prop: (s.prop as 'coffee' | 'thumb' | 'holdCard' | 'coinStack') ?? undefined,
  }, 7);
  registerFigure(String(s.sceneKey ?? 'host'), 'host', 'subject', HOST_SCALE, g.H, true);
  declareHostContact(`host@${Math.round(finalX)}`);
  // the character exit — the host walks the scene out (exit style 3)
  if (camState.exitCharP > 0) {
    const exitX = finalX + camState.exitCharP * 320;
    ctx.save();
    ctx.globalAlpha = 1 - camState.exitCharP * 0.9;
    const wp = walkIn(camState.exitCharP * 900, finalX, exitX, 900, pose, HOST_SCALE, 7);
    drawStickmanV2(ctx, wp.x, hy + 8, HOST_SCALE, g.t, { pose: wp.pose, alpha: 1 - camState.exitCharP * 0.85, walkPhase: wp.phase, hostBody: true }, 7);
    ctx.restore();
  }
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
  const ledgerW = W * 0.56;
  const ledgerX = W * 0.30;
  const ledgerY = H * 0.30;
  const colW2 = ledgerW / cols.length;
  const appear = (i: number) => easeOutCubic(clamp01((g.t - 400 - i * 480) / 520));
  // the glass plate
  {
    const rise = slideUp(g.t, 620, 44);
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
      // the column label — two wrapped lines
      setFont(ctx, 26, 700, FONT_UI);
      ctx.fillStyle = PALETTE.ink;
      const words = c.split(' ');
      let ly = ledgerY + 62;
      let line = '';
      for (const w of words) {
        const cand = line ? `${line} ${w}` : w;
        if (ctx.measureText(cand).width > colW2 - 34 && line) {
          ctx.fillText(line, cx + 20, ly);
          ly += 32;
          line = w;
        } else line = cand;
      }
      ctx.fillText(line, cx + 20, ly);
      // the weight line — "what you paid" style sub-copy per column
      setFont(ctx, 23, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkSoft, 0.85);
      ctx.fillText(['debited', 'deducted', 'embedded', 'received', 'cash & lending'][i], cx + 20, ledgerY + 268);
      ctx.restore();
    });
    ctx.restore();
    registerRect('ledger', ledgerX - 30, ledgerY - 86, ledgerW + 60, 420);
    registerHeroObject('hook-invoice', 'ledger', ledgerW + 60, 420, W, H);
  }

  // THE COUNSELLOR — left, presenting the ledger as it builds
  const hy = H * 0.72;
  const hx = W * 0.16;
  subjectHalo(ctx, hx, hy - 250, 460, 0.9);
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
  drawStickmanV2(ctx, hx, hy, HOST_SCALE * 0.98, g.t, {
    pose: drawn,
    look: 0.75,
    talk: g.speaking ? talkAt(g.beatT, g.wordTimes) : 0,
    wordTexts: g.wordTexts,
    wordTimes: g.wordTimes,
    beatT: g.beatT,
    subject: true,
    hostBody: true,
  }, 11);
  registerFigure('hook-invoice', 'hook-host', 'subject', HOST_SCALE * 0.98, g.H, true);
  declareHostContact('invoice-host');

  // THE CLOSING LINE of the open — "the invoice" phrase rides a champagne underline
  if (g.t > 5200) {
    const a = easeOutCubic(clamp01((g.t - 5200) / 600));
    ctx.save();
    ctx.globalAlpha = a;
    setFont(ctx, 40, 600, FONT_DISPLAY);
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

  // the vault card
  const cw = W * 0.52;
  const ch = 400;
  const cx = W * 0.06;
  const cy = H * 0.24;
  const pop = slideUp(g.t, 640, 48);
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
  setFont(ctx, 170, 800, FONT_DISPLAY);
  ctx.fillStyle = tn.main === PALETTE.goldDisplay ? PALETTE.goldDisplay : '#F8F4E9';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const numA = easeOutCubic(clamp01(g.t / 900));
  ctx.save();
  ctx.translate(cx + 34, cy + 240);
  ctx.scale(0.92 + 0.08 * numA, 0.92 + 0.08 * numA);
  ctx.globalAlpha = pop.a * numA;
  ctx.fillText(big, 0, 0);
  ctx.restore();
  registerRect('stat-big', cx + 34, cy + 90, cw - 68, 190);
  // the label
  setFont(ctx, 36, 600, FONT_UI);
  ctx.fillStyle = PALETTE.inkSoft;
  wrapText(ctx, label, cw - 80, 36, 600).slice(0, 2).forEach((ln, i) => {
    ctx.fillText(ln, cx + 36, cy + 300 + i * 44);
  });
  // the engraved rule under the number
  goldRule(ctx, cx + 36, cy + 268, 140, clamp01(g.t / 800), { h: 4 });
  ctx.restore();
  registerRect('stat-card', cx, cy, cw, ch);
  registerHeroObject(String(s.sceneKey ?? 'stat'), 'stat-card', cw, ch, W, H);
  // the impact grammar — ring + sparkles when the number lands
  if (g.t > 850 && g.t < 1800) {
    impactRing(ctx, cx + 200, cy + 200, g.t, 850, 190, 1.2, PALETTE.gold);
  }
  // the side note — the arithmetic caveat (the script's discipline)
  if (note) {
    setFont(ctx, 27, 500, FONT_UI);
    ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
    wrapText(ctx, note, W * 0.3, 27, 500).slice(0, 3).forEach((ln, i) => {
      ctx.fillText(ln, cx + cw + 60, cy + 120 + i * 38);
    });
    registerText('stat-note', cx + cw + 60, cy + 90, W * 0.3, 120);
  }
  // the Counsellor presents right
  suiteHostSmall(g, W * 0.855, 'present', H * 0.665, 1.55, { look: -0.6 });
}

// ═════════════════════════════════════════════════════════════════════════════
// THE STATEMENT SLAM — Playfair ivory on the dark room, the Suite's loudest
// ═════════════════════════════════════════════════════════════════════════════
export function bigLine(g: SceneCtx): void {
  const ctx = g.ctx;
  const W = g.W;
  const H = g.H;
  suiteBg(g, { strength: 0.9, bokeh: 0 });

  const lines = ((g.s.lines as string[]) ?? []).slice(0, 2);
  const slam = g.t;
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
  // the underline wipes on + the impact grammar
  const ua = clamp01((g.t - 420) / 480);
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
    const a = easeOutCubic(clamp01((g.t - 700) / 900)) * 0.5;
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
  goldRule(ctx, cx + 42, cy + ch - 90, 180, clamp01((g.t - 700) / 500), { h: 3 });
  setFont(ctx, 26, 500, FONT_UI);
  ctx.fillStyle = rgba(PALETTE.inkFaint, 0.9);
  if (note) wrapText(ctx, note, cw - 90, 26, 500).slice(0, 2).forEach((ln, i) => {
    ctx.fillText(ln, cx + 42, cy + ch - 52 + i * 34);
  });
  ctx.restore();
  registerRect('question-card', cx, cy, cw, ch);
  registerHeroObject(String(s.sceneKey ?? 'question'), 'question-card', cw, ch, W, H);
  // the Counsellor, right, hands the question over
  suiteHostSmall(g, W * 0.83, 'present', H * 0.66, 1.6, { look: -0.7 });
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
  suiteBg(g, { strength: 0.9, bokeh: 0.35, rays: true });

  // the seal — large, center-top, spinning slowly into place
  drawK3D(ctx, W / 2, H * 0.30, 150, easeOutCubic(clamp01(g.t / 1100)), g.t, true, Math.min(1, g.t / 2600));
  sealRingPulse(ctx, W / 2, H * 0.30, 190, clamp01(g.t / 1400));

  const lines = ((g.s.lines as string[]) ?? ['MAKE THE PREMIUM A DECISION —', 'NOT A DEFAULT.']).slice(0, 2);
  lines.forEach((ln, i) => {
    const size = i === 0 ? 96 : 72;
    setFont(ctx, size, 700, FONT_DISPLAY);
    ctx.textAlign = 'center';
    const a = easeOutCubic(clamp01((g.t - 500 - i * 350) / 600));
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = i === 0 ? PALETTE.ink : PALETTE.goldDisplay;
    ctx.fillText(ln, W / 2, H * 0.62 + i * 108);
    ctx.restore();
    registerText(`close-${i}`, W / 2 - 850, H * (0.54 + i * 0.1), 1700, size * 1.25);
  });
  declareOnScreenHeadline(lines.join(' '));
  if (g.t > 1200) {
    microShake(g.t, 1200, 9);
    impactRing(ctx, W / 2, H * 0.58, g.t, 1200, 260, 1.5, PALETTE.gold);
  }
  const kick = g.s.kicker as string | undefined;
  if (kick) {
    const a = easeOutCubic(clamp01((g.t - 1900) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      kickText(ctx, kick.toUpperCase(), W / 2, H * 0.815, { size: 30, fill: PALETTE.inkSoft, spacing: 6, align: 'center' });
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
  suiteBg(g, { strength: 0.82, bokeh: 0.7 });

  const question = (s.question as string) ?? 'Which test comes first for you?';
  const sub = (s.sub as string) ?? '';
  // the seal presides
  drawK3D(ctx, W * 0.26, H * 0.42, 120, easeOutCubic(clamp01(g.t / 900)), g.t, true, Math.min(1, g.t / 2400));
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
  const chips = (s.chips as string[] | undefined) ?? [];
  if (chips.length) {
    let cx2 = qx + 40;
    const cy2 = qy + 300 + 46;
    chips.slice(0, 5).forEach((c, i) => {
      cx2 += chip(ctx, c, cx2, cy2, {
        bg: 'rgba(19, 38, 56, 0.85)',
        fg: PALETTE.ink,
        border: rgba(PALETTE.cardBorder, 0.9),
        size: 26,
        settle: { t: g.t, landT: 700 + i * 150 },
      }) + 14;
    });
  }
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
  drawK3D(ctx, cardX + cardW - 90, cardY + 110, 66, easeOutCubic(clamp01(g.t / 800)), g.t, false, Math.min(1, g.t / 2200));
  kickText(ctx, 'NEXT WEEK', cardX + 36, cardY + 74, { size: 30, fill: PALETTE.goldInk, spacing: 6 });
  setFont(ctx, 40, 700, FONT_DISPLAY);
  ctx.fillStyle = PALETTE.ink;
  wrapText(ctx, g.nextVideoTitle, cardW - 80, 40, 700).slice(0, 4).forEach((ln, i) => {
    ctx.fillText(ln, cardX + 38, cardY + 150 + i * 52);
  });
  ctx.restore();
  registerRect('end-card', cardX, cardY, cardW, cardH);
  registerHeroObject('end-card', 'end-card', cardW, cardH, W, H);

  // the WATCH NEXT chip — jade, clamped above the caption zone
  {
    const cy = Math.min(cardY + cardH + 44, CAPTION_ZONE_TOP - 40);
    const cw2 = 480;
    const ch2 = 78;
    const cx2 = cardX + 40;
    const a = easeOutCubic(clamp01((g.t - 700) / 500));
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
    // the champagne chevron
    ctx.strokeStyle = PALETTE.goldDisplay;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx2 + cw2 - 74, cy + ch2 / 2 - 12);
    ctx.lineTo(cx2 + cw2 - 52, cy + ch2 / 2);
    ctx.lineTo(cx2 + cw2 - 74, cy + ch2 / 2 + 12);
    ctx.stroke();
    ctx.restore();
    registerRect('watch-next', cx2, cy, cw2, ch2);
  }

  // the Counsellor — right, thumbs up, farewell
  {
    const hy = H * 0.66;
    const hx = W * 0.80;
    subjectHalo(ctx, hx, hy - 250, 430, 0.9);
    const pose = Stickman.poseAt(g.t, { gesture: 'thumbsUp', speaking: g.speaking, seed: 21 });
    drawStickmanV2(ctx, hx, hy, HOST_SCALE * 0.9, g.t, {
      pose,
      talk: g.speaking ? talkAt(g.beatT, g.wordTimes) : 0,
      wordTexts: g.wordTexts,
      wordTimes: g.wordTimes,
      beatT: g.beatT,
      look: -0.5,
      subject: true,
      hostBody: true,
    }, 21);
    registerFigure('end-host', 'end-host', 'subject', HOST_SCALE * 0.9, g.H, true);
    declareHostContact('end-host');
  }
}
