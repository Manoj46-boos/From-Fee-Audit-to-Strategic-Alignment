/**
 * THE AUDIT SCENES — the Suite's data layer. Every test's evidence lives
 * on the Suite's materials: glass plates, ledger rows, champagne rules,
 * jade/garnet signals, Playfair titles. Shared kit first, then one drawer
 * per scene type. Each drawer takes only SceneCtx and reads props from
 * g.s; entrances stagger; every plate registers with the guard.
 */

import { clamp01, easeOutCubic, easeOutQuad, easeInOutSine, hash01, landPulse } from './easing';
import { PALETTE, TONE, card, chip, rgba, roundRect, setFont, paintBg, scenePlate, chapterFamily, FONT_DISPLAY, FONT_UI, CAPTION_ZONE_TOP, goldRule, kicker as kickText, toneRoom, deskRule } from './theme';
import { bokehField, drawK3D, sparkles, impactRing, microShake, depthShift, subjectHalo } from './effects';
import { SceneCtx, declareOnScreenHeadline } from './scene-context';
import { lineChart } from './charts';
import { wrapText } from './charts';
import { registerRect, registerText, registerPill } from './collision';
import { registerHeroObject } from './composition';
import { Stickman, walkIn } from './stickman';
import { drawStickmanV2, talkAt } from './stickman-v2';
import { hostScaleRig } from './scale-law';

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

function auditBg(g: SceneCtx, opts: { strength?: number; bokeh?: number } = {}): void {
  const { strength = 0.9, bokeh = 0.6 } = opts;
  paintBg(g.ctx, g.W, g.H, g.t, g.chapterTone);
  scenePlate(g.ctx, g.W, g.H, (g.chapterTone ?? 'neutral') as Tone, strength, chapterFamily(g.chapterIdx), { furniture: false });
  if (bokeh > 0) bokehField(g.ctx, g.W, g.H, g.t, { intensity: bokeh, seed: 9 });
}

/** The Suite's data-scene title row: kicker chip + Playfair title + source. */
function titleRow(
  g: SceneCtx,
  title: string,
  opts: { kicker?: string; source?: string; x?: number; y?: number; maxW?: number } = {}
): number {
  const ctx = g.ctx;
  const { kicker, source, x = 110, y = 128, maxW = 1280 } = opts;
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
  if (source) {
    setFont(ctx, 23, 500, FONT_UI);
    ctx.fillStyle = rgba(PALETTE.inkFaint, 0.85);
    ctx.textAlign = 'right';
    ctx.fillText(source, g.W - 110, g.H - 66);
    ctx.textAlign = 'left';
    registerText('source-tag', g.W - 110 - 620, g.H - 92, 620, 40);
  }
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
    setFont(ctx, 24, 500, FONT_UI);
    ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
    ctx.fillText(opts.sub, x + 30, y + h / 2 + 26);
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
    pointAt?: { x: number; y: number; w: number; h: number; hand?: 'point' | 'palm' | 'fist'; strength?: number };
    dataRect?: { x: number; y: number; w: number; h: number };
  } = {}
): void {
  const ctx = g.ctx;
  const seed = (hash01(g.t / 1000 + x) * 13) | 0;
  const tier: 'subject' | 'participant' | 'marker' = rig >= 2.0 ? 'subject' : rig >= 1.4 ? 'participant' : 'marker';
  const pose = Stickman.poseAt(g.t, {
    gesture,
    speaking: g.speaking,
    seed: 9,
    sentenceId: g.sentenceId,
    prevSentenceId: g.prevSentenceId,
    sentenceT: g.sentenceT,
    wordTimes: g.wordTimes,
    words: g.wordTexts,
  });
  subjectHalo(ctx, x, groundY - 240 * (rig / 2.6), 400, 0.8, opts.dataRect ? { ...opts.dataRect, groundY } : undefined);
  // the walk-in — the presenter arrives ONCE per scene (scene clock), then
  // holds his contact verb; during the walk the pose rides the stride
  let drawX = x;
  let walkPhase: number | undefined;
  let drawn = pose;
  const walkMs = 950;
  if (g.sceneT < walkMs) {
    const w = walkIn(g.sceneT, x + 190, x, walkMs, pose, rig, 9);
    drawX = w.x;
    drawn = w.pose;
    if (w.walking) walkPhase = w.phase;
  }
  drawStickmanV2(ctx, drawX, groundY, rig, g.t, {
    pose: drawn,
    look: opts.look ?? 0.1,
    talk: g.speaking ? talkAt(g.beatT, g.wordTimes) : 0,
    wordTexts: g.wordTexts,
    wordTimes: g.wordTimes,
    beatT: g.beatT,
    contact: opts.contact,
    pointAt: opts.pointAt,
    walkPhase,
    subject: tier === 'subject',
  }, 9);
  if (tier === 'subject') {
    void hostScaleRig;
  }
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
    const a = easeOutCubic(clamp01((g.t - 320 - i * 220) / 520));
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
    setFont(ctx, 23, 500, FONT_UI);
    ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
    wrapText(ctx, c.sub, cw - 48, 23, 500).slice(0, 3).forEach((ln, li) => {
      ctx.fillText(ln, cx + 24, y0 + 232 + li * 30);
    });
    ctx.restore();
    registerRect(`ledger-col-${i}`, cx, y0, cw, chh);
  });
  const ledgerRect = { x: 110, y: y0, w: bandW, h: chh };
  registerHeroObject(String(s.sceneKey ?? 'ledger'), 'ledger-cols', bandW, chh, W, H);
  // the counsellor walks the columns' edge — pointing ONTO the plate
  auditHost(g, 110 + bandW + 240, 'present', SUITE_STAGE, 1.5, {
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
  bars.forEach((b, i) => {
    const a = easeOutCubic(clamp01((g.t - 380 - i * 480) / 560));
    if (a <= 0) return;
    const bx = 110 + i * (barW + W * 0.08);
    const by = H * 0.27;
    const tn = TONE(b.tone);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 30);
    // the hero card
    card(ctx, bx, by, barW, 330, { r: 20 });
    // the number
    setFont(ctx, 132, 800, FONT_DISPLAY);
    ctx.fillStyle = b.tone === 'gold' ? PALETTE.goldDisplay : b.tone === 'down' ? PALETTE.downVivid : PALETTE.upVivid;
    ctx.textAlign = 'left';
    ctx.fillText(b.big, bx + 36, by + 150);
    // the label + note
    setFont(ctx, 31, 600, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, b.label, barW - 72, 31, 600).slice(0, 3).forEach((ln, li) => {
      ctx.fillText(ln, bx + 38, by + 208 + li * 40);
    });
    if (b.note) {
      setFont(ctx, 24, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      ctx.fillText(b.note, bx + 38, by + 296);
    }
    ctx.restore();
    registerRect(`gap-${i}`, bx, by, barW, 330);
    if (a > 0.9 && i === 0) impactRing(ctx, bx + barW / 2, by + 140, g.t, 380 + i * 480, 170, 1, PALETTE.gold);
  });
  registerHeroObject(String(s.sceneKey ?? 'gap'), 'gap-bars', barW * 2 + W * 0.08, 330, W, H);
  // the connecting verdict — the "both true" line between the cards
  const verdict = s.verdict as string | undefined;
  if (verdict) {
    const a = easeOutCubic(clamp01((g.t - 1400) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 34, 600, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.textAlign = 'center';
      ctx.fillText(verdict, W / 2, H * 0.695);
      goldRule(ctx, W / 2 - 190, H * 0.72, 380, a, { h: 3 });
      ctx.restore();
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
  const x = 150;
  const w = W * 0.44;
  const rowH = Math.min(96, (H * 0.56) / Math.max(1, layers.length));
  const y0 = H * 0.235;
  layers.forEach((l, i) => {
    // S4 (Market-Standard Visual Audit): the build is CONTINUOUS across the
    // scene run — the rows already introduced stand (the scene clock never
    // resets), and each beat's own new row enters on the beat clock, once.
    // The old beat-local entrance replayed the whole build at every seam.
    const a = i < layers.length - 1
      ? clamp01(g.sceneT / 320)
      : easeOutCubic(clamp01((g.beatT - 320) / 500));
    const tone: Tone = l.tone ?? (i === layers.length - 1 ? 'gold' : 'neutral');
    ledgerRow(g, x, y0 + i * (rowH + 12), w, rowH, l.label, String(i + 1).padStart(2, '0'), tone, a, { sub: l.sub });
  });
  const stackH = layers.length * (rowH + 12);
  registerHeroObject(String(s.sceneKey ?? 'stack'), 'cost-stack', w, stackH, W, H);
  const rowsRect = { x, y: y0, w, h: stackH };
  // the side rule: recurring vs one-off — re-homed to the annotation column
  // above the presenter (the old x+w+70 slot is the presenter's own stage
  // now), entering ONCE on the run clock.
  const note = s.note as string | undefined;
  if (note) {
    const a = easeOutCubic(clamp01((g.sceneT - 1500) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      const nx = W * 0.655;
      const ny = 150;
      card(ctx, nx, ny, W * 0.224, 190, { r: 16, glow: rgba(PALETTE.gold, 0.1) });
      kickText(ctx, 'KEEP SEPARATE', nx + 28, ny + 56, { size: 24, fill: PALETTE.goldInk, spacing: 4 });
      setFont(ctx, 25, 600, FONT_UI);
      ctx.fillStyle = PALETTE.inkSoft;
      wrapText(ctx, note, W * 0.224 - 60, 25, 600).slice(0, 4).forEach((ln, li) => {
        ctx.fillText(ln, nx + 28, ny + 100 + li * 30);
      });
      ctx.restore();
      registerRect('stack-note', nx, ny, W * 0.224, 190);
    }
  }
  // S2: the presenter stands at his column's edge and POINTS ONTO the stack
  // — the fingertip parks in the panel's 40-60px clearance band while he
  // talks (armIk, the built-and-idle contact machinery). The +205 anchor
  // puts the clearance point inside the arm's honest reach.
  auditHost(g, x + w + 205, 'pointR', SUITE_STAGE, 1.5, {
    look: -0.85,
    pointAt: { ...rowsRect, hand: 'point', strength: 1 },
    dataRect: rowsRect,
  });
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
  const rise = easeOutCubic(clamp01((g.t - 350) / 560));
  ctx.save();
  ctx.globalAlpha = rise;
  ctx.translate(0, (1 - rise) * 30);
  card(ctx, fx, fy, fw, fh, { r: 20, glow: rgba(PALETTE.down, 0.12) });
  const stats = (s.stats as Array<{ big: string; label: string; tone?: Tone }>) ?? [];
  const cw2 = (fw - 90) / Math.max(1, stats.length);
  stats.forEach((st, i) => {
    const a = easeOutCubic(clamp01((g.t - 600 - i * 300) / 500));
    if (a <= 0) return;
    const sx = fx + 30 + i * cw2;
    ctx.save();
    ctx.globalAlpha = a;
    const tn = TONE(st.tone ?? 'down');
    setFont(ctx, 64, 800, FONT_DISPLAY);
    ctx.fillStyle = tn.vivid ?? tn.main;
    ctx.fillText(st.big, sx + 8, fy + 140);
    goldRule(ctx, sx + 10, fy + 168, 70, a, { h: 3 });
    setFont(ctx, 24, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    wrapText(ctx, st.label, cw2 - 46, 24, 600).slice(0, 3).forEach((ln, li) => {
      ctx.fillText(ln, sx + 10, fy + 208 + li * 30);
    });
    ctx.restore();
  });
  // the folder tab
  ctx.fillStyle = rgba(PALETTE.gold, 0.85);
  roundRect(ctx, fx + 26, fy - 16, 190, 34, 8);
  ctx.fill();
  setFont(ctx, 21, 800, FONT_UI);
  ctx.fillStyle = '#101B28';
  ctx.fillText('RECONCILE: PROMISED → CHARGED', fx + 40, fy + 7);
  ctx.restore();
  registerRect('case-folder', fx, fy, fw, fh);
  registerHeroObject(String(s.sceneKey ?? 'case'), 'case-file', fw, fh, W, H);

  // the lesson line
  const lesson = s.lesson as string | undefined;
  if (lesson) {
    const a = easeOutCubic(clamp01((g.t - 1600) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 34, 600, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.ink;
      ctx.textAlign = 'center';
      wrapText(ctx, lesson, W * 0.8, 34, 600).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, fy + fh + 92 + li * 46);
      });
      ctx.restore();
    }
  }
}

function ctxOf(g: SceneCtx): CanvasRenderingContext2D {
  return g.ctx;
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
  const y0 = H * 0.245;
  // S1: the spine narrows to its editorial column — the presenter stands
  // INSIDE the frame at the column's edge (the old W-175 anchor clipped him).
  const colW = W * 0.44;
  const rowH = Math.min(102, (H * 0.55) / Math.max(1, tests.length));
  tests.forEach((t, i) => {
    const a = easeOutCubic(clamp01((g.t - 300 - i * 260) / 500));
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
    ctx.fillText(t.label, x + 108, y + rowH / 2 + (t.sub ? -4 : 0), w - 260);
    if (t.sub) {
      setFont(ctx, 23, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      ctx.fillText(t.sub, x + 108, y + rowH / 2 + 28);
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
    const a = easeOutCubic(clamp01((g.t - 1600) / 600));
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
  // S2: the presenter points ONTO the spine while it builds
  auditHost(g, 130 + colW + 250, 'present', SUITE_STAGE, 1.5, {
    look: -0.8,
    pointAt: { ...spineRect, hand: 'point', strength: 1 },
    dataRect: spineRect,
  });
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
    const a = easeOutCubic(clamp01((g.t - 340) / 520));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(0, (1 - a) * 24);
      card(ctx, 130, H * 0.25, cw, 300, { r: 18 });
      kickText(ctx, 'THE HEADLINE SAYS', 130 + 30, H * 0.25 + 56, { size: 24, fill: PALETTE.inkFaint, spacing: 4 });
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
    const a = easeOutCubic(clamp01((g.t - 950) / 560));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(0, (1 - a) * 24);
      card(ctx, 130 + cw + 60, H * 0.25, cw, 300, { r: 18, glow: rgba(PALETTE.up, 0.14) });
      kickText(ctx, 'THE SOURCE SAYS', 130 + cw + 90, H * 0.25 + 56, { size: 24, fill: PALETTE.upVivid, spacing: 4 });
      setFont(ctx, 36, 600, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.ink;
      wrapText(ctx, nuance, cw - 64, 36, 600).slice(0, 5).forEach((ln, li) => {
        ctx.fillText(ln, 130 + cw + 92, H * 0.25 + 118 + li * 46);
      });
      ctx.restore();
      registerRect('nuance-source', 130 + cw + 60, H * 0.25, cw, 300);
    }
  }
  registerHeroObject(String(s.sceneKey ?? 'nuance'), 'nuance-panel', cw * 2 + 60, 300, W, H);
  if (g.t > 1500) microShake(g.t, 1500, 7);
  const note = s.note as string | undefined;
  if (note) {
    const a = easeOutCubic(clamp01((g.t - 1800) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 27, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      ctx.textAlign = 'center';
      wrapText(ctx, note, W * 0.72, 27, 500).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, H * 0.72 + li * 38);
      });
      ctx.restore();
    }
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
  const y0 = H * 0.245;
  const rowH = Math.min(88, (H * 0.55) / Math.max(1, items.length));
  items.forEach((it, i) => {
    const a = easeOutCubic(clamp01((g.t - 320 - i * 280) / 480));
    if (a <= 0) return;
    const y = y0 + i * (rowH + 10);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 18);
    // the check box draws its tick
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    roundRect(ctx, x, y + rowH / 2 - 19, 38, 38, 8);
    ctx.stroke();
    const tick = easeOutCubic(clamp01((g.t - 520 - i * 280) / 340));
    if (tick > 0) {
      ctx.beginPath();
      ctx.moveTo(x + 9, y + rowH / 2);
      ctx.lineTo(x + 17, y + rowH / 2 + 9 * tick);
      ctx.lineTo(x + 30, y + rowH / 2 - 10 * tick);
      ctx.stroke();
    }
    setFont(ctx, 31, 600, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(it, x + 64, y + rowH / 2 + 10, w - 80);
    ctx.restore();
    registerRect(`check-${i}`, x, y, w, rowH);
  });
  registerHeroObject(String(s.sceneKey ?? 'check'), 'checklist', w, items.length * (rowH + 10), W, H);
  // S2: the presenter's fingertip parks on the checklist's clearance band
  const checkRect = { x, y: y0, w, h: items.length * (rowH + 10) };
  auditHost(g, x + w + 200, 'pointR', SUITE_STAGE, 1.45, {
    look: -0.8,
    pointAt: { ...checkRect, hand: 'point', strength: 1 },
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
  const gap = nodes.length > 1 ? 110 : 0;
  const nodeRects: Array<{ x: number; y: number; w: number; h: number; a: number }> = [];
  nodes.forEach((nd, i) => {
    const a = easeOutCubic(clamp01((g.t - 340 - i * 420) / 520));
    if (a <= 0) { nodeRects.push({ x: 0, y: 0, w: 0, h: 0, a: 0 }); return; }
    const nx = 170 + i * (ndW + gap);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 22);
    card(ctx, nx, y - 80, ndW, 160, { r: 16 });
    setFont(ctx, 30, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, nd.label, ndW - 44, 30, 700).slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, nx + 22, y - 22 + li * 36);
    });
    if (nd.sub) {
      setFont(ctx, 22, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      wrapText(ctx, nd.sub, ndW - 44, 22, 500).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, nx + 22, y + 32 + li * 28);
      });
    }
    ctx.restore();
    registerRect(`flow-${i}`, nx, y - 80, ndW, 160);
    nodeRects.push({ x: nx, y: y - 80, w: ndW, h: 160, a });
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
    const ry = y - 10;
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
  registerHeroObject(String(s.sceneKey ?? 'flow'), 'money-flow', nodes.length * ndW + Math.max(0, nodes.length - 1) * gap, 160, W, H);
  const flowRect = { x: 170, y: y - 80, w: nodes.length * ndW + Math.max(0, nodes.length - 1) * gap, h: 160 };
  // S2: the presenter walks in and POINTS ONTO the chain's last node — the
  // recommendation lands where he is pointing
  if (nodes.length) {
    auditHost(g, flowRect.x + flowRect.w + 78, 'pointR', SUITE_STAGE, 1.5, {
      look: -0.85,
      pointAt: { ...flowRect, hand: 'point', strength: 1 },
      dataRect: flowRect,
    });
  }
  // the two-level question chip
  const q = s.question as string | undefined;
  if (q) {
    const a = easeOutCubic(clamp01((g.t - 2100) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 31, 600, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.textAlign = 'center';
      wrapText(ctx, q, W * 0.72, 31, 600).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, H * 0.72 + li * 44);
      });
      ctx.restore();
    }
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
  cols.forEach((c, i) => {
    const a = easeOutCubic(clamp01((g.t - 360 - i * 420) / 540));
    if (a <= 0) return;
    const cx = 150 + i * (cw + W * 0.06);
    const cy = H * 0.245;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 26);
    card(ctx, cx, cy, cw, 350, { r: 18 });
    const tn = TONE(c.tone);
    ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.9);
    roundRect(ctx, cx, cy, cw, 7, 3);
    ctx.fill();
    setFont(ctx, 38, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(c.title, cx + 30, cy + 70);
    setFont(ctx, 25, 500, FONT_UI);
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
    registerRect(`std-${i}`, cx, cy, cw, 350);
  });
  registerHeroObject(String(s.sceneKey ?? 'std'), 'standard-compare', cw * 2 + W * 0.06, 350, W, H);
  const note = s.note as string | undefined;
  if (note) {
    const a = easeOutCubic(clamp01((g.t - 1500) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 28, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      ctx.textAlign = 'center';
      wrapText(ctx, note, W * 0.7, 28, 500).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, H * 0.75 + li * 38);
      });
      ctx.restore();
    }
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
  const bx = 150;
  const bw = W * 0.42;
  const by = H * 0.30;
  const issueA = easeOutCubic(clamp01((g.t - 340) / 520));
  const eivA = easeOutCubic(clamp01((g.t - 780) / 520));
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
    const a = easeOutCubic(clamp01((g.t - 1200) / 480));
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
  registerHeroObject(String(s.sceneKey ?? 'note'), 'note-bars', bw, 200, W, H);

  // the four questions row — upside / barrier / dividends / issuer risk
  const risks = (s.risks as string[]) ?? [];
  const rw = (W - 260 - 16 * (risks.length - 1)) / Math.max(1, risks.length);
  risks.forEach((r, i) => {
    const a = easeOutCubic(clamp01((g.t - 1500 - i * 220) / 460));
    if (a <= 0) return;
    const rx = 130 + i * (rw + 16);
    const ry = H * 0.585;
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
    setFont(ctx, 24, 600, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    wrapText(ctx, r, rw - 90, 24, 600).slice(0, 3).forEach((ln, li) => {
      ctx.fillText(ln, rx + 58, ry + 42 + li * 27);
    });
    ctx.restore();
    registerRect(`risk-${i}`, rx, ry, rw, 110);
  });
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
  const w = W * 0.5;
  const y0 = H * 0.235;
  const rowH = Math.min(80, (H * 0.5) / Math.max(1, fees.length));
  fees.forEach((f, i) => {
    const a = easeOutCubic(clamp01((g.t - 300 - i * 260) / 480));
    ledgerRow(g, x, y0 + i * (rowH + 10), w, rowH, f.label, `${i + 1}`, f.tone ?? 'neutral', a);
  });
  registerHeroObject(String(s.sceneKey ?? 'wf'), 'waterfall', w, fees.length * (rowH + 10), W, H);
  // the terms column — lock-ups, gates, suspensions
  const a = easeOutCubic(clamp01((g.t - 1300) / 600));
  if (a > 0 && steps.length) {
    ctx.save();
    ctx.globalAlpha = a;
    const tx = x + w + 70;
    const ty = y0 + 20;
    card(ctx, tx, ty, W * 0.22, 60 + steps.length * 44, { r: 16, glow: rgba(PALETTE.gold, 0.1) });
    kickText(ctx, 'THEN ASK: WHEN DO YOU GET IT BACK?', tx + 26, ty + 48, { size: 21, fill: PALETTE.goldInk, spacing: 3 });
    steps.forEach((st, i) => {
      setFont(ctx, 25, 600, FONT_UI);
      ctx.fillStyle = PALETTE.inkSoft;
      ctx.fillText(`· ${st}`, tx + 28, ty + 92 + i * 40);
    });
    ctx.restore();
    registerRect('wf-terms', tx, ty, W * 0.22, 60 + steps.length * 44);
  }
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
    const a = easeOutCubic(clamp01((g.t - 360 - i * 460) / 540));
    if (a <= 0) return;
    const cx = 150 + i * (cw + W * 0.06);
    const cy = H * 0.235;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 26);
    card(ctx, cx, cy, cw, 380, { r: 18, glow: i === 1 ? rgba(PALETTE.gold, 0.12) : undefined });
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
      const rowA = easeOutCubic(clamp01((g.t - 800 - i * 460 - si * 180) / 400));
      if (rowA <= 0) return;
      ctx.save();
      ctx.globalAlpha = rowA;
      setFont(ctx, 24, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      ctx.fillText(k, cx + 28, cy + 212 + si * 46);
      setFont(ctx, 25, 700, FONT_UI);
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
    registerRect(`twin-${i}`, cx, cy, cw, 380);
  });
  registerHeroObject(String(s.sceneKey ?? 'twins'), 'twin-portfolios', cw * 2 + W * 0.06, 380, W, H);
  const verdict = s.verdict as string | undefined;
  if (verdict) {
    const a = easeOutCubic(clamp01((g.t - 1900) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 33, 600, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.textAlign = 'center';
      wrapText(ctx, verdict, W * 0.7, 33, 600).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, H * 0.78 + li * 44);
      });
      ctx.restore();
    }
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
    const a = easeOutCubic(clamp01((g.t - 360 - i * 460) / 540));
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
      size: 25,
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
    setFont(ctx, 24, 500, FONT_UI);
    ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
    wrapText(ctx, c.sub, cw - 60, 24, 500).slice(0, 3).forEach((ln, li) => {
      ctx.fillText(ln, cx + 30, cy + 246 + li * 30);
    });
    ctx.restore();
    registerRect(`twr-${i}`, cx, cy, cw, 340);
  });
  registerHeroObject(String(s.sceneKey ?? 'twrmwr'), 'twr-mwr', cw * 2 + W * 0.06, 340, W, H);
  const note = s.note as string | undefined;
  if (note) {
    const a = easeOutCubic(clamp01((g.t - 1600) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 27, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      ctx.textAlign = 'center';
      wrapText(ctx, note, W * 0.66, 27, 500).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, H * 0.75 + li * 38);
      });
      ctx.restore();
    }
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
  const y0 = H * 0.25;
  const rowH = Math.min(92, (H * 0.52) / Math.max(1, bars.length));
  bars.forEach((b, i) => {
    const a = easeOutCubic(clamp01((g.t - 320 - i * 300) / 520));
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
    const grow = easeOutQuad(clamp01((g.t - 400 - i * 300) / 700));
    ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.85);
    roundRect(ctx, x, y + 40, Math.max(8, w * (b.pct / 100) * grow), 26, 13);
    ctx.fill();
    setFont(ctx, 27, 700, FONT_DISPLAY);
    ctx.fillStyle = tn.vivid ?? tn.main;
    ctx.textAlign = 'right';
    ctx.fillText(`${b.pct}%`, x + w, y + 26);
    ctx.textAlign = 'left';
    ctx.restore();
    registerRect(`attr-${i}`, x, y, w, rowH);
  });
  registerHeroObject(String(s.sceneKey ?? 'attr'), 'attribution', w, bars.length * (rowH + 10), W, H);
  const note = s.note as string | undefined;
  if (note) {
    const a = easeOutCubic(clamp01((g.t - 1800) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 27, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      ctx.textAlign = 'center';
      wrapText(ctx, note, W * 0.6, 27, 500).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, H * 0.79 + li * 38);
      });
      ctx.restore();
    }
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
    const a = easeOutCubic(clamp01((g.t - 360) / 540));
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
        setFont(ctx, 25, 600, FONT_UI);
        ctx.fillStyle = PALETTE.ink;
        wrapText(ctx, p, cw - 84, 25, 600).slice(0, 2).forEach((ln, li) => {
          ctx.fillText(ln, 182, H * 0.235 + 108 + i * 52 + li * 26);
        });
      });
      ctx.restore();
      registerRect('strong-col', 150, H * 0.235, cw, 360);
    }
  }
  // WEAK — garnet framed
  {
    const a = easeOutCubic(clamp01((g.t - 800) / 540));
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
        setFont(ctx, 25, 600, FONT_UI);
        ctx.fillStyle = PALETTE.inkSoft;
        wrapText(ctx, p, cw - 84, 25, 600).slice(0, 2).forEach((ln, li) => {
          ctx.fillText(ln, 150 + cw + W * 0.06 + 32, H * 0.235 + 108 + i * 52 + li * 26);
        });
      });
      ctx.restore();
      registerRect('weak-col', 150 + cw + W * 0.06, H * 0.235, cw, 360);
    }
  }
  registerHeroObject(String(s.sceneKey ?? 'sw'), 'strong-weak', cw * 2 + W * 0.06, 360, W, H);
  const verdict = s.verdict as string | undefined;
  if (verdict) {
    const a = easeOutCubic(clamp01((g.t - 1700) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 32, 600, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.ink;
      ctx.textAlign = 'center';
      wrapText(ctx, verdict, W * 0.7, 32, 600).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, H * 0.76 + li * 44);
      });
      ctx.restore();
    }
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
  const aw = 210;
  const gap = (W - 240 - aw * n) / Math.max(1, n - 1);
  const ay = H * 0.40;
  roles.forEach((r, i) => {
    const a = easeOutCubic(clamp01((g.t - 340 - i * 380) / 520));
    if (a <= 0) return;
    const ax = 120 + i * (aw + gap);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 22);
    // the silo — a glass column with the role
    card(ctx, ax, ay - 90, aw, 190, { r: 16 });
    setFont(ctx, 29, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, r.label, aw - 44, 29, 700).slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, ax + 22, ay - 34 + li * 34);
    });
    setFont(ctx, 22, 500, FONT_UI);
    ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
    wrapText(ctx, r.does, aw - 44, 22, 500).slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, ax + 22, ay + 34 + li * 26);
    });
    ctx.restore();
    registerRect(`silo-${i}`, ax, ay - 90, aw, 190);
    // the BROKEN link — a dashed, faded connector between silos
    if (i < n - 1) {
      const la = easeOutCubic(clamp01((g.t - 340 - i * 380 - 260) / 420));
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
  // the ask: who owns the list?
  const ask = s.ask as string | undefined;
  if (ask) {
    const a = easeOutCubic(clamp01((g.t - 1900) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 34, 600, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.textAlign = 'center';
      wrapText(ctx, ask, W * 0.66, 34, 600).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, H * 0.72 + li * 46);
      });
      ctx.restore();
    }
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
  const chartX = 170;
  const chartW = W * 0.42;
  const baseY = H * 0.62;
  const maxV = Math.max(...bars.map((b) => b.pct), 10) * 1.15;
  bars.forEach((b, i) => {
    const a = easeOutCubic(clamp01((g.t - 340 - i * 420) / 560));
    if (a <= 0) return;
    const bw2 = 120;
    const bx = chartX + 60 + i * 260;
    const bh = (b.pct / maxV) * (baseY - H * 0.24) * a;
    // the column — glass with the vivid fill
    ctx.save();
    ctx.globalAlpha = a;
    const grad = ctx.createLinearGradient(0, baseY - bh, 0, baseY);
    grad.addColorStop(0, rgba(PALETTE.upVivid, 0.75));
    grad.addColorStop(1, rgba(PALETTE.up, 0.28));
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
      setFont(ctx, 22, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.9);
      ctx.fillText(b.note, bx + 2, baseY + 76);
    }
    ctx.restore();
    registerRect(`trend-${i}`, bx, baseY - bh - 40, bw2, bh + 80);
  });
  registerHeroObject(String(s.sceneKey ?? 'trend'), 'trend-bars', chartW + 120, baseY - H * 0.24, W, H);
  // the falling trendline between the columns
  if (bars.length >= 2) {
    const tl = clamp01((g.t - 900) / 700);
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
  const note = s.note as string | undefined;
  if (note) {
    const a = easeOutCubic(clamp01((g.t - 1500) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      const nx = chartX + chartW + 150;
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
  const trendRect = { x: chartX, y: H * 0.24, w: chartW + 120, h: baseY - H * 0.24 };
  auditHost(g, W - 165, 'present', SUITE_STAGE, 1.4, { look: -0.85, dataRect: trendRect });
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
  const cw = (W - 220 - 24 * (cols - 1)) / cols;
  const chh = 168;
  constraints.forEach((c, i) => {
    const a = easeOutCubic(clamp01((g.t - 320 - i * 220) / 500));
    if (a <= 0) return;
    const cx = 110 + (i % cols) * (cw + 24);
    const cy = H * 0.25 + Math.floor(i / cols) * (chh + 24);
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
      setFont(ctx, 22, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      wrapText(ctx, c.sub, cw - 52, 22, 500).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, cx + 24, cy + 136 + li * 26);
      });
    }
    ctx.restore();
    registerRect(`constraint-${i}`, cx, cy, cw, chh);
  });
  registerHeroObject(String(s.sceneKey ?? 'cm'), 'constraint-map', W - 220, Math.ceil(constraints.length / cols) * (chh + 24), W, H);
  const note = s.note as string | undefined;
  if (note) {
    const a = easeOutCubic(clamp01((g.t - 2000) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 31, 600, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.ink;
      ctx.textAlign = 'center';
      wrapText(ctx, note, W * 0.7, 31, 600).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, H * 0.80 + li * 42);
      });
      ctx.restore();
    }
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
  const hubX = W * 0.42;
  const hubY = H * 0.48;
  const hubA = easeOutCubic(clamp01((g.t - 340) / 560));
  ctx.save();
  ctx.globalAlpha = hubA;
  card(ctx, hubX - 130, hubY - 56, 260, 112, { r: 16, glow: rgba(PALETTE.gold, 0.16) });
  setFont(ctx, 30, 700, FONT_UI);
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.fillText('THE RELATIONSHIP', hubX, hubY + 2);
  setFont(ctx, 21, 500, FONT_UI);
  ctx.fillStyle = rgba(PALETTE.inkFaint, 0.9);
  ctx.fillText('mandate · documents · authority', hubX, hubY + 34);
  ctx.textAlign = 'left';
  ctx.restore();
  registerRect('cm-hub', hubX - 130, hubY - 56, 260, 112);
  registerHeroObject(String(s.sceneKey ?? 'cont'), 'continuity-hub', 260, 112, W, H);

  const spokes = (s.spokes as Array<{ label: string; sub?: string }>) ?? [];
  const positions: Array<[number, number]> = [
    [W * 0.14, H * 0.26], [W * 0.14, H * 0.62],
    [W * 0.72, H * 0.26], [W * 0.72, H * 0.62],
    [W * 0.44, H * 0.72],
  ];
  spokes.forEach((sp, i) => {
    const a = easeOutCubic(clamp01((g.t - 700 - i * 260) / 480));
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
    roundRect(ctx, px, py - 44, 220, 88, 12);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.8);
    ctx.lineWidth = 1.2;
    roundRect(ctx, px, py - 44, 220, 88, 12);
    ctx.stroke();
    setFont(ctx, 26, 700, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    wrapText(ctx, sp.label, 196, 26, 700).slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, px + 18, py - 10 + li * 30);
    });
    if (sp.sub) {
      setFont(ctx, 20, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.92);
      ctx.fillText(sp.sub, px + 18, py + 26, 196);
    }
    ctx.restore();
    registerRect(`spoke-${i}`, px, py - 44, 220, 88);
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
  const y0 = H * 0.235;
  const rowH = Math.min(86, (H * 0.56) / Math.max(1, flags.length));
  flags.forEach((f, i) => {
    const a = easeOutCubic(clamp01((g.t - 320 - i * 260) / 480));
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
    setFont(ctx, 27, 600, FONT_UI);
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(f, x + 62, y + rowH / 2 + 9, w - 80);
    ctx.restore();
    registerRect(`flag-${i}`, x, y, w, rowH);
  });
  registerHeroObject(String(s.sceneKey ?? 'flags'), 'red-flags', w, flags.length * (rowH + 8), W, H);
  const note = s.note as string | undefined;
  if (note) {
    const a = easeOutCubic(clamp01((g.t - 2100) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 27, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      ctx.textAlign = 'center';
      wrapText(ctx, note, W * 0.62, 27, 500).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, H * 0.83 + li * 36);
      });
      ctx.restore();
    }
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
    const a = easeOutCubic(clamp01((g.t - 340 - i * 420) / 540));
    if (a <= 0) return;
    const cx = 150 + i * (cw + W * 0.06);
    const cy = H * 0.225;
    const chh = Math.min(420, 90 + c.items.length * 52);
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
      const ia = easeOutCubic(clamp01((g.t - 560 - i * 420 - ii * 160) / 420));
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
      setFont(ctx, 24, 600, FONT_UI);
      ctx.fillStyle = PALETTE.ink;
      const lines = wrapText(ctx, it, cw - 92, 24, 600);
      lines.slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, cx + 62, cy + 108 + ii * 52 + li * 26);
      });
      ctx.restore();
    });
    ctx.restore();
    registerRect(`gf-${i}`, cx, cy, cw, chh);
  });
  registerHeroObject(String(s.sceneKey ?? 'gf'), 'green-flags', cw * 2 + W * 0.06, 420, W, H);
  const verdict = s.verdict as string | undefined;
  if (verdict) {
    const a = easeOutCubic(clamp01((g.t - 2000) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 31, 600, FONT_DISPLAY);
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.textAlign = 'center';
      wrapText(ctx, verdict, W * 0.72, 31, 600).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, H * 0.80 + li * 42);
      });
      ctx.restore();
    }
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
  const chh = Math.min(150, (H * 0.52) / Math.ceil(Math.max(1, items.length) / cols));
  items.forEach((it, i) => {
    const a = easeOutCubic(clamp01((g.t - 340 - i * 260) / 500));
    if (a <= 0) return;
    const cx = 130 + (i % cols) * (cw + 24);
    const cy = H * 0.245 + Math.floor(i / cols) * (chh + 20);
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
      setFont(ctx, 21, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.92);
      ctx.fillText(it.sub, cx + 62, cy + chh - 22, cw - 90);
    }
    ctx.restore();
    registerRect(`brief-${i}`, cx, cy, cw, chh);
  });
  registerHeroObject(String(s.sceneKey ?? 'brief'), 'renewal-brief', W * 0.56, Math.ceil(items.length / cols) * (chh + 20), W, H);
  // S9: the halo carries the brief panel — the light lands on the data
  const briefRect = { x: 130, y: H * 0.245, w: W * 0.56, h: Math.ceil(items.length / cols) * (chh + 20) };
  auditHost(g, W - 175, 'present', SUITE_STAGE, 1.5, { look: -0.8, dataRect: briefRect });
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
  doors.forEach((d, i) => {
    const a = easeOutCubic(clamp01((g.t - 360 - i * 340) / 540));
    if (a <= 0) return;
    const dx = dx0 + i * (dw + dgap);
    const dy = H * 0.27;
    const dh = 330;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(0, (1 - a) * 28);
    // the door — a tall glass panel with the word set large
    card(ctx, dx, dy, dw, dh, { r: 16, glow: d.tone === 'gold' ? rgba(PALETTE.gold, 0.16) : undefined });
    const tn = TONE(d.tone);
    // the lintel — a champagne top bar
    ctx.fillStyle = rgba(tn.vivid ?? tn.main, 0.85);
    roundRect(ctx, dx, dy, dw, 7, 3);
    ctx.fill();
    setFont(ctx, 44, 800, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'center';
    wrapText(ctx, d.label, dw - 40, 44, 800).slice(0, 2).forEach((ln, li) => {
      ctx.fillText(ln, dx + dw / 2, dy + 96 + li * 48);
    });
    goldRule(ctx, dx + dw / 2 - 60, dy + 152, 120, a, { h: 3 });
    setFont(ctx, 23, 500, FONT_UI);
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.textAlign = 'left';
    wrapText(ctx, d.because, dw - 52, 23, 500).slice(0, 4).forEach((ln, li) => {
      ctx.fillText(ln, dx + 26, dy + 204 + li * 28);
    });
    // the handle — a small champagne dot low-right (the door's handle)
    ctx.fillStyle = rgba(PALETTE.goldDisplay, 0.9);
    ctx.beginPath();
    ctx.arc(dx + dw - 26, dy + dh - 30, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.restore();
    registerRect(`door-${i}`, dx, dy, dw, dh);
  });
  registerHeroObject(String(s.sceneKey ?? 'doors'), 'four-doors', rowW, 330, W, H);
  if (g.t > 1900) microShake(g.t, 1900, 7);
  const note = s.note as string | undefined;
  if (note) {
    const a = easeOutCubic(clamp01((g.t - 2100) / 600));
    if (a > 0) {
      ctx.save();
      ctx.globalAlpha = a;
      setFont(ctx, 27, 500, FONT_UI);
      ctx.fillStyle = rgba(PALETTE.inkFaint, 0.95);
      ctx.textAlign = 'center';
      wrapText(ctx, note, W * 0.66, 27, 500).slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, W / 2, H * 0.78 + li * 38);
      });
      ctx.restore();
    }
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
