import { chapterAccent, drawK3D } from './effects';
/**
 * On-screen text system — THE SUITE EDITION: karaoke captions in a dark
 * glass pill, the VAULT PLATE chapter transition, the meridian-seal
 * watermark, and the platinum progress rail.
 */

import { clamp01, easeInOutSine, easeOutCubic, easeOutQuad, springTo, captionLint } from './easing';
import { PALETTE, FONT_UI, FONT_DISPLAY, rgba, roundRect, setFont, TYPE_FLOOR, kicker as kickText, ellipsize } from './theme';
import { registerPill, registerFixed, registerRect, registerCaptionDefect } from './collision';
import { captionDuplicatesHeadline } from './scene-context';
// R-7 (market-standard visual audit — UPGRADE C): the fourth chapter tone.
import { STEEL_TONE } from './upgrade-c';

export interface CaptionWord {
  t: number; // ms, absolute timeline time
  d: number;
  w: string;
}

// U-7a (fix-run 2026-12 — THE WORD-SPACING GATE): the caption's DRAWN word
// boxes, recorded per frame. MG-1 fused words for the whole film while
// every existing gate stared at fonts, collisions and truncations — the
// gap BETWEEN caption words was the one thing nothing measured. The
// offline harness reads captionProbe() after each picked frame and fails
// any adjacent pair whose drawn gap < 6px (the report's own U-7a spec).
export interface CaptionProbeWord { x: number; w: number; row: number; active: boolean }
let CAPTION_PROBE: CaptionProbeWord[] = [];
export function captionProbe(): CaptionProbeWord[] { return CAPTION_PROBE; }
export function resetCaptionProbe(): void { CAPTION_PROBE = []; }

export interface CaptionLine {
  start: number; // ms absolute
  end: number;
  words: CaptionWord[];
}

export interface CaptionStyle {
  mode: 'karaoke' | 'simple' | 'off';
  /** Optional baseline Y (design px) for the pill bottom edge. */
  baseY?: number;
  /** Cap the pill at ONE row on host scenes. Default 2. */
  maxRows?: number;
  /** Words per sliding window (default 8; host scenes pass 6). */
  maxWords?: number;
  /** Opt-in caption-vs-headline dedup (16:9 path). 'dim' keeps the pill
   *  on duplicate windows at reduced alpha (F-18) instead of removing it. */
  dedup?: boolean | 'dim';
}

/**
 * Draw the active caption. The Suite pill: dark glass (rgba navy) with a
 * platinum hairline and a specular top edge, a champagne voice tab with a
 * jade active tip on the left, ivory words, and the active word punching
 * in champagne with a JADE underline sweep. The sliding word-capped
 * window, clause-boundary row breaks and headline dedup are unchanged
 * engine grammar.
 */
export function drawCaptions(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  tMs: number,
  lines: CaptionLine[],
  style: CaptionStyle
): void {
  if (style.mode === 'off' || !lines.length) return;
  CAPTION_PROBE = []; // U-7a: the probe holds THIS frame's drawn words only
  // CP-2 (visual review 2026-12 — THE CAPTION DIP): the outgoing pill faded
  // to zero 260ms after its sentence ended, but the next sentence's pill
  // only began fading in 120ms before ITS start — every sentence gap drew
  // a no-caption beat (dozens of micro-hesitations per film for sound-off
  // viewers, convicted at the 279.4s questionPlate hand-off). The window
  // now HOLDS the outgoing pill until the incoming pill's fade-in begins
  // (sentence gaps ≤ 900ms), fading no lower than 45% across the gap so
  // the two captions hand off in a crossfade instead of a dip.
  let active: CaptionLine | null = null;
  let activeWindowEnd = 0;
  let activeFadeDur = 260;
  for (const l of lines) {
    const next = lines.find((n) => n.start >= l.end);
    const gap = next ? next.start - l.end : Infinity;
    const windowEnd = next && gap <= 900 ? Math.max(l.end + 260, next.start - 120) : l.end + 260;
    const fadeDur = Math.max(260, windowEnd - l.end);
    if (tMs >= l.start - 120 && tMs <= windowEnd) {
      active = l;
      activeWindowEnd = windowEnd;
      activeFadeDur = fadeDur;
    }
  }
  if (!active) return;

  const words = active.words;
  const maxRows = Math.max(1, Math.min(2, style.maxRows ?? 2));
  const maxWords = Math.max(3, style.maxWords ?? 8);
  const fontSize = 46;
  const maxW = Math.min(W - 460, W * 0.66);
  setFont(ctx, fontSize, 700, FONT_UI);
  const spaceW = ctx.measureText(' ').width;

  // spoken position
  let lastSpoken = -1;
  for (let i = 0; i < words.length; i++) {
    if (tMs >= words[i].t) lastSpoken = i;
  }

  // ── window: word-capped, CLAUSE-LOCKED, sliding ──
  // TY-01 (report flaw register · THE PILL SLICES CLAUSES): the sliding
  // window's 2-word back-context severed predicates from their clauses
  // ('…by over 26.8 million dollars' shown before 'agreed') — sound-off
  // viewers parsed a delayed predicate on the data lines. The window now
  // ANCHORS its leading edge to the sentence's clause boundaries: it opens
  // at the clause the voice is on (packing at most the previous clause as
  // back-context), so the verb is always on screen with its clause when
  // spoken. Benchmark: How Money Works — text keyed to the sentence.
  const len = words.length;
  const clauseStarts: number[] = [0];
  for (let i = 0; i < len - 1; i++) {
    if (/[,;:.!?—–”“)%]$/.test(words[i].w)) clauseStarts.push(i + 1);
  }
  let ci2 = 0;
  for (let k = 0; k < clauseStarts.length; k++) if (clauseStarts[k] <= Math.max(lastSpoken, 0)) ci2 = k;
  let winStart = len <= maxWords ? 0 : clauseStarts[ci2];
  while (ci2 > 0 && (lastSpoken - winStart + 1) < maxWords - 2) {
    ci2 -= 1;
    winStart = clauseStarts[ci2];   // pack the previous clause as back-context
  }
  // U1 / QA-2 (visual review 2026-12 — THE STRAND LAW): the window anchor
  // must never sit so that the PREVIOUS window's tail strands a function
  // word ("…the" / "…of" / "…and the"). If the word just before this
  // window's start is a stranded function word, the anchor walks back one
  // clause so the function word travels WITH the clause it serves.
  const STRAND_HEAD = /^(the|a|an|and|or|of|to|in|on|for|with|by|it|is|are|was|that|this|from|as|at|not|but)$/i;
  while (ci2 > 0 && STRAND_HEAD.test(words[clauseStarts[ci2] - 1]?.w.replace(/[.,;:!?—–%]$/, '') ?? '')) {
    ci2 -= 1;
    winStart = clauseStarts[ci2];
  }
  winStart = Math.max(0, Math.min(winStart, Math.max(0, len - maxWords)));
  let winEnd = Math.min(len, winStart + maxWords);
  if (lastSpoken >= 0 && winEnd <= lastSpoken) {
    winStart = Math.max(0, clauseStarts[ci2]);
    winEnd = Math.min(len, winStart + maxWords);
  }
  // U1 / QA-2 — the same law on the window's own TAIL: a visible window
  // that ends on a stranded function word (the "Renegotiate the advice is
  // valuable the" class) trims the strand instead of shipping it, and the
  // trailing mark (below) signs the truncation honestly.
  while (
    winEnd - winStart > 3 &&
    winEnd < len &&
    STRAND_HEAD.test(words[winEnd - 1]?.w.replace(/[.,;:!?—–%]$/, '') ?? '')
  ) {
    winEnd -= 1;
  }
  // U1 / QA-2 (visual review 2026-12 — THE HONEST TRUNCATION MARK): the
  // shipped pill measured the leading/trailing marks at ZERO width and
  // never drew them — a window cut mid-sentence read as a complete (and
  // often ungrammatical) sentence. The mark is the real ellipsis glyph:
  // measured, dimmed, and drawn at the cut edges.
  const MARK_W = ctx.measureText('…').width + spaceW * 0.4;
  const ellW = winStart > 0 ? MARK_W : 0;
  let trails = winEnd < len;
  let trlW = trails ? MARK_W : 0;
  let winWords = words.slice(winStart, winEnd);

  const measure = (ws: CaptionWord[]): number =>
    ws.reduce((n, wd) => n + ctx.measureText(wd.w).width + spaceW, 0) - (ws.length ? spaceW : 0);

  // ── rows: break on clause boundaries near the width midpoint ──
  let rows: CaptionWord[][] = [];
  if (maxRows === 1) {
    while (winWords.length && measure(winWords) + ellW + trlW > maxW && winWords.length > Math.min(3, lastSpoken - winStart + 1)) {
      winWords = winWords.slice(0, -1);
    }
    if (winWords.length < winEnd - winStart) trails = true;
    if (winWords.length) rows = [winWords];
  } else {
    const total = measure(winWords);
    if (total + ellW + trlW <= maxW) {
      rows = [winWords];
    } else {
      const breaks: number[] = [];
      winWords.forEach((wd, i) => {
        if (i < winWords.length - 1 && /[,;:.!?—–”)%]$/.test(wd.w)) breaks.push(i + 1);
      });
      let best = -1;
      let bestScore = Infinity;
      for (const b of breaks) {
        const w1 = measure(winWords.slice(0, b));
        const w2 = total - w1 - spaceW;
        if (w1 + ellW <= maxW && w2 + trlW <= maxW) {
          const score = Math.abs(w1 - total / 2);
          if (score < bestScore) { bestScore = score; best = b; }
        }
      }
      if (best > 0) {
        rows = [winWords.slice(0, best), winWords.slice(best)];
      } else {
        const r0: CaptionWord[] = [];
        const r1: CaptionWord[] = [];
        let rw = ellW;
        let cur = 0;
        let placed = 0;
        for (const wd of winWords) {
          const ww = ctx.measureText(wd.w).width;
          if (rw + ww > maxW && (cur === 0 ? r0.length : r1.length) > 0) {
            if (cur === 1) break;
            cur = 1;
          }
          (cur === 0 ? r0 : r1).push(wd);
          placed++;
          rw = (cur === 0 ? measure(r0) : measure(r1)) + (cur === 0 ? ellW : 0);
        }
        if (placed < winWords.length) trails = true;
        rows = [r0, r1].filter((r) => r.length);
      }
    }
  }
  if (!rows.length) return;
  trlW = trails ? MARK_W : 0;

  // the dedup: while a scene's serif headline carries the words the pill
  // stands down. F-18 (THE SILENCED PILL): full stand-down removed the pill
  // exactly on the slam frames — sound-off viewers lost the karaoke thread
  // and the film lost its pacing cue. 'dim' mode (the production setting):
  // the pill DRAWS at 0.45 alpha during the duplicate window — rhythm kept,
  // no double text shouting. `true` keeps the legacy full stand-down.
  const dup = captionDuplicatesHeadline(rows.flat().map((wd) => wd.w));
  const dedupDim = style.dedup === 'dim' && dup;
  if (style.dedup === true && dup) return;

  const rowH = fontSize + 22;
  const totalH = rows.length * rowH + 24;
  const baseY = style.baseY ?? H - 128;
  const widest = Math.max(
    ...rows.map((r, i) => measure(r) + (i === 0 ? ellW : 0) + (i === rows.length - 1 ? trlW : 0))
  );

  const fadeIn = clamp01((tMs - (active.start - 120)) / 120);
  const fadeOut = 1 - clamp01((tMs - active.end) / activeFadeDur);
  // CP-2: the outgoing pill never drops below 45% inside its hold window —
  // the reading thread survives the gap at readable alpha.
  const fadeRaw = Math.min(fadeIn, fadeOut) * (dedupDim ? 0.78 : 1);
  const fade = Math.max(fadeRaw, tMs > active.end && tMs <= activeWindowEnd ? 0.45 * (dedupDim ? 0.78 : 1) : 0);
  // CO-1 (visual review 2026-12 — THE BEAT-END MUD): the outgoing caption
  // used to DIM IN PLACE while the beat's source line sat directly beneath
  // — a two-layer legibility dip at every beat end (67 chances per film).
  // The exit now SLIDES the pill down as it fades: the two texts un-stack
  // within the first ~150ms instead of muddying in place.
  const exitT = tMs > active.end ? clamp01((tMs - active.end) / Math.max(1, activeFadeDur)) : 0;
  const exitDy = exitT * 16;
  const enterMs = tMs - (active.start - 120);
  const enterE = springTo(0, 1, Math.min(Math.max(enterMs, 0), 420), 200, 24);
  const enterDy = (1 - enterE) * 14;
  registerPill(W / 2 - widest / 2 - 34, baseY - totalH + 4, widest + 68, totalH);
  ctx.save();
  const px = W / 2 - widest / 2 - 34;
  const py = baseY - totalH + 4;
  ctx.globalAlpha = fade;
  ctx.translate(0, enterDy + exitDy);
  // the pill's whisper shadow — lower-left, the one-light rule
  ctx.fillStyle = rgba('#000000', 0.35);
  roundRect(ctx, px - 4, py, widest + 68, totalH, 16);
  ctx.fill();
  // THE GLASS — deep navy glass, lighter at the top (the key light)
  const glass = ctx.createLinearGradient(0, py, 0, py + totalH);
  glass.addColorStop(0, 'rgba(26, 44, 64, 0.94)');
  glass.addColorStop(1, 'rgba(10, 20, 32, 0.94)');
  ctx.fillStyle = glass;
  roundRect(ctx, px, py, widest + 68, totalH, 16);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rgba('#DCE4EA', 0.38);
  roundRect(ctx, px, py, widest + 68, totalH, 16);
  ctx.stroke();
  // the specular top edge — the Suite's glass signature
  ctx.strokeStyle = rgba('#F2E7D0', 0.3);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(px + 14, py + 1.5);
  ctx.lineTo(px + widest + 54, py + 1.5);
  ctx.stroke();
  // the voice mark — champagne base + jade active tip
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, px + 3, py + 24, 7, Math.max(10, totalH - 48), 3.5);
  ctx.fill();
  ctx.fillStyle = PALETTE.upVivid;
  roundRect(ctx, px + 3, py + 24, 7, Math.max(10, (totalH - 48) * 0.42), 3.5);
  ctx.fill();
  ctx.restore();

  // words — spoken = ivory, upcoming = dim, active = champagne punch + jade sweep
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(0, enterDy + exitDy);
  ctx.textBaseline = 'middle';
  setFont(ctx, fontSize, 700, FONT_UI);
  // U1 / QA-2 — the grammar gate runs on the VISIBLE window text: a
  // stranded function word at the window's tail (when there is no trailing
  // mark to sign the cut) or a solo quote-mark word fails the render.
  const visibleText = winWords.map((w) => w.w).join(' ');
  const lint = captionLint(visibleText);
  if (lint === 'strand' && !trails) {
    const lastBox = CAPTION_PROBE.length ? CAPTION_PROBE[CAPTION_PROBE.length - 1] : { x: W / 2 - 200, w: 400, row: 0 };
    registerCaptionDefect('strand', visibleText, { x: lastBox.x, y: py + 22, w: lastBox.w, h: fontSize });
  } else if (lint === 'quote') {
    registerCaptionDefect('quote', visibleText, { x: W / 2 - 200, y: py + 22, w: 400, h: fontSize });
  }
  rows.forEach((row, ri) => {
    const last = ri === rows.length - 1;
    const rowW = measure(row) + (ri === 0 ? ellW : 0) + (last ? trlW : 0);
    let x = W / 2 - rowW / 2;
    const y = py + 22 + ri * rowH + fontSize / 2;
    // the honest truncation marks — dim ellipses at the window's cut edges
    ctx.fillStyle = rgba('#9AA6B1', 0.72);
    if (ri === 0 && ellW > 0) {
      ctx.fillText('…', x, y);
      x += ellW;
    }
    for (const w of row) {
      const spoken = tMs >= w.t;
      const activeW = spoken && tMs <= w.t + w.d + 90;
      const since = tMs - w.t;
      const punch = activeW && since >= 0 && since < 260;
      if (punch) {
        // FP3-F1 (premium visual review 2026-12 — THE WORD FUSION): the punch
        // scaled AROUND CENTER, extending the active word ~9px left into the
        // 9.2px word gap — every spoken sentence fused two words on screen
        // ("mandatedocumented", "broker-dealerrecommending"), convicted on
        // 1080p AND 320px renders. The pop anchors at the word's LEFT edge
        // and peaks at +3%, so its growth lands inside the existing space,
        // never on the previous word.
        // U-7a (fix-run 2026-12 — THE 6PX LAW): the pop's growth is CAPPED
        // at 3px — the peak stays visible, and the drawn box can never eat
        // the 9.2px space below the harness's 6px adjacent-word floor on
        // any word length (long words take the same 3px pop at a lower
        // percentage).
        const ww0 = ctx.measureText(w.w).width;
        const k = 1 + Math.min(0.03, 3 / Math.max(1, ww0)) * Math.sin(clamp01(since / 260) * Math.PI);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(k, k);
        ctx.fillStyle = PALETTE.goldDisplay;
        ctx.fillText(w.w, 0, 0);
        ctx.restore();
        CAPTION_PROBE.push({ x, w: ww0 * k, row: ri, active: true });
      } else {
        ctx.fillStyle = spoken ? PALETTE.ink : rgba('#9AA6B1', 0.8);
        ctx.fillText(w.w, x, y);
        CAPTION_PROBE.push({ x, w: ctx.measureText(w.w).width, row: ri, active: false });
      }
      if (style.mode === 'karaoke' && activeW) {
        const ww = ctx.measureText(w.w).width;
        const sweep = clamp01((tMs - w.t) / Math.max(w.d, 80));
        ctx.fillStyle = PALETTE.upVivid; // the jade karaoke sweep
        roundRect(ctx, x - 2, y + fontSize * 0.6, (ww + 4) * easeOutQuad(sweep), 8, 4);
        ctx.fill();
      }
      x += ctx.measureText(w.w).width + spaceW;
    }
    if (last && trlW > 0) {
      ctx.fillStyle = rgba('#9AA6B1', 0.72);
      ctx.fillText('…', x, y);
    }
  });
  ctx.restore();
}

/** R-3 (Market-Standard Visual Audit §4.3 — CHAPTER RE-HOOKS): the Vault
 *  Plate payoff chip — the chapter's layer + its payoff number/phrase, so a
 *  skimming viewer gets the promise at every ceremony. One chip per card,
 *  28px+ type, the 2.1s hold unchanged. Keyed by the card's 1-based index
 *  (1..5 = the five tests, 6 = the decision; 7 falls back to the decision). */
export const PAYOFF_CHIPS: Record<number, [string, string]> = {
  1: ['the all-in number', '$50,000 on $10M — priced in dollars'],
  2: ['the fund layer', '$ hidden in product costs'],
  3: ['the mandate', 'who may act — and for whom'],
  4: ['the evidence test', 'proof, not the adjective'],
  5: ['the stress test', 'the bad-year answer, in writing'],
  6: ['the decision', 'four doors — one chosen in writing'],
};

// SB-1 (Premium Visual Review 2026-12 — THE MAP RETURNS): the film mapped
// its five-test structure at 18s and then never re-shown it — the only
// structural callbacks were a slim progress rail and a numeral. Long
// explainers retain through orientation: each TEST chapter card now
// re-shows the map abbreviated — a five-node spine rail with the card's
// own test lit and named, living for the card's ≈1.3s ceremony. Pure
// function of (t, dur, testNumber) — scrub-safe.
export function drawTestMapCallback(
  ctx: CanvasRenderingContext2D,
  W: number, H: number,
  t: number, dur: number,
  testNumber: number
): void {
  const p = clamp01(t / 260) * (1 - clamp01((t - (dur - 200)) / 200));
  if (p <= 0) return;
  const names = ['THE REAL COST', 'THE INCENTIVES', 'THE MANDATE', 'THE PERSONALIZATION', 'THE STRESS'];
  const y = H * 0.118, x0 = 180, step = 158;
  ctx.save();
  ctx.globalAlpha = p * 0.92;
  ctx.strokeStyle = rgba(PALETTE.gold, 0.45);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x0 + step * 4, y);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const nx = x0 + i * step;
    const lit = i + 1 === testNumber;
    const done = i + 1 < testNumber;
    ctx.beginPath();
    ctx.arc(nx, y, lit ? 11 : 7, 0, Math.PI * 2);
    if (lit) {
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.fill();
    } else {
      ctx.strokeStyle = rgba(done ? PALETTE.goldDisplay : PALETTE.inkFaint, done ? 0.9 : 0.6);
      ctx.lineWidth = 2.4;
      ctx.stroke();
      if (done) {
        ctx.fillStyle = rgba(PALETTE.goldDisplay, 0.5);
        ctx.fill();
      }
    }
    setFont(ctx, 26, 700, FONT_UI);
    ctx.fillStyle = lit ? PALETTE.goldDisplay : rgba(PALETTE.inkFaint, 0.8);
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1).padStart(2, '0'), nx, y + 34);
  }
  setFont(ctx, 26, 700, FONT_UI);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText(names[Math.max(0, Math.min(4, testNumber - 1))], x0 + step * 4 + 30, y + 8);
  ctx.restore();
}

/** Chapter card — THE VAULT PLATE, the Suite's 0.9s interstitial. */
export function drawChapterCard(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  dur: number,
  index: number,
  title: string,
  progress: number, // overall video progress 0..1
  totalChapters = 10,
  tone: 'up' | 'down' | 'gold' | 'neutral' | 'steel' = 'up'
): void {
  const p = clamp01(t / Math.min(dur, 500));
  const out = clamp01((t - (dur - 260)) / 260);
  const a = Math.min(1, p * 2.2) * (1 - easeInOutSine(out));
  ctx.save();
  ctx.globalAlpha = a;
  // THE PLATE — deep navy with the chapter's tone breathing in the corner
  // (R-7: the steel room rides its own soft/wash hexes)
  const soft =
    tone === 'down' ? PALETTE.downSoft
    : tone === 'gold' ? PALETTE.goldWash
    : tone === 'neutral' ? PALETTE.bgSoft
    : tone === 'steel' ? STEEL_TONE.soft
    : PALETTE.upSoft;
  ctx.fillStyle = rgba(mixSoft(soft), 1.0);
  ctx.fillRect(0, 0, W, H);
  // the deepening pass — a vault room, not a slide
  const dg = ctx.createLinearGradient(0, 0, 0, H);
  dg.addColorStop(0, rgba(PALETTE.bgTop, 0.55));
  dg.addColorStop(1, rgba(PALETTE.shadow, 0.62));
  ctx.fillStyle = dg;
  ctx.fillRect(0, 0, W, H);
  // the corner wash — the chapter tone, breathing
  const cw = ctx.createRadialGradient(W * 0.82, H * 0.2, 0, W * 0.82, H * 0.2, W * 0.5);
  const washCol =
    tone === 'down' ? PALETTE.down
    : tone === 'gold' ? PALETTE.gold
    : tone === 'up' ? PALETTE.up
    : tone === 'steel' ? STEEL_TONE.main
    : PALETTE.sage;
  // U9 (Market-Standard Visual Audit — DE-MUD THE MID-FILM ROOMS): the
  // corner wash alpha drops 0.22 -> 0.16 on the gold/steel chapter cards —
  // the wash tints the room without greying the reading surfaces (the
  // ivory type keeps its contrast register on the desaturated families).
  cw.addColorStop(0, rgba(washCol, tone === 'gold' || tone === 'steel' ? 0.16 : 0.22));
  cw.addColorStop(1, rgba(washCol, 0));
  ctx.fillStyle = cw;
  ctx.fillRect(0, 0, W, H);
  // the meridian horizon — one champagne hairline across the plate
  ctx.strokeStyle = rgba(PALETTE.gold, 0.4);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.845);
  ctx.lineTo(W, H * 0.845);
  ctx.stroke();

  // THE GIANT OUTLINE NUMERAL — right-anchored, champagne stroke over
  // transparent fill (the previous film's filled ghost numeral dies here)
  // R6 (report Part 4 · NUMBERING CONTINUITY, flaw QC-02): the on-screen
  // numerals ran 01, 02, 03, 04, 05, then 07 — the decision card kept its
  // 'movement numeral' and 06 never appeared, inviting a 'where was 06?'
  // pause on the decision ceremony. The decision card now displays 06: the
  // film numbers 01–06 with no gap (the kicker stays 'THE DECISION').
  ctx.save();
  // FP3-F2 (premium visual review 2026-12 — THE NUMERAL SWEEP): at 500px the
  // outline numeral's left stroke entered the title column on long titles
  // (Test two '02' vs 'the', The decision '06'). 470px at 0.765W, alpha 0.60:
  // >= 60px of clear measure at the card's own camera on every title.
  // U2a / AD-1 (visual review 2026-12 — THE CARD IS AN EVENT, NOT A SLIDE):
  // the numeral now DRAW-ONS as a stroke across the first 1.1s (dash-offset
  // animation) instead of fading in as a finished glyph — the ceremony's
  // hero element performs for its whole window instead of arriving at 300ms
  // and freezing for 1.5s (the measured all-quadrant 0.0 RMS static hold).
  const drawP = easeOutCubic(clamp01(t / 1100));
  const NUM_LEN = 2600; // approximate stroke path length of two 470px digits
  ctx.globalAlpha = a * 0.6 * clamp01(t / 300);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.setLineDash([NUM_LEN]);
  ctx.lineDashOffset = NUM_LEN * (1 - drawP);
  setFont(ctx, 470, 700, FONT_DISPLAY);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const numeral = index <= 6 ? String(index - 1).padStart(2, '0') : '06';
  // AN-3 / U2a — the chord strike: the score ducks to silence before every
  // ceremony and answers with one rolled D-minor chord ≈0.8s in. The card
  // lands a matching one-shot gold ring bloom on the SAME clock, so the
  // audio event and the visual event hit together.
  ctx.strokeText(numeral, W * 0.765 + Math.sin((t / 2600) * Math.PI * 2) * 14, H * 0.62 + Math.cos((t / 2600) * Math.PI * 2) * 5);
  ctx.setLineDash([]);
  if (t > 760 && t < 1400) {
    const ringP = clamp01((t - 760) / 640);
    ctx.strokeStyle = rgba(PALETTE.gold, 0.5 * (1 - ringP));
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(W * 0.765, H * 0.62, 140 + ringP * 190, 200 + ringP * 240, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // THE SEAL — small, top-right, spinning (the 3D read)
  // AD-3/U2a: the spin completes TWO turns inside the 2.1s window — the
  // critique measured the shipped t/2400 register as imperceptible (the
  // only motion on a static plate). One breath of scale settles with it.
  ctx.save();
  ctx.globalAlpha = a * 0.9;
  const sealS = 1 + 0.06 * Math.sin(clamp01(t / 2100) * Math.PI);
  ctx.translate(W * 0.875, H * 0.175);
  ctx.scale(sealS, sealS);
  drawK3D(ctx, 0, 0, 64, easeOutCubic(clamp01(t / 320)), t, false,
    Math.min(1, t / 1000));
  ctx.restore();

  // THE LEFT COLUMN — the Suite's editorial stack
  // U2a / AD-1: the parsed column keeps ONE BREATH of parallax drift (±5px
  // on a 2.6s sine, the card's own window as its period) — the ceremony
  // never renders a frozen slide, and the drift rides the exit fade so
  // the frame dies alive.
  {
    const x = 180;
    ctx.save();
    // U2a amplification (verification round): the breath rides ±11px — the region-hash gate's 4.0 RMS bar needs the composition to actually travel.
    ctx.translate(Math.sin((t / 2600) * Math.PI * 2) * 11, Math.cos((t / 2600) * Math.PI * 2) * 7);
    const inA = easeOutCubic(clamp01((t - 40) / 320));
    ctx.globalAlpha = a;
    // the kicker — the film's own identity: tests 1-5, then the decision
    const kickText2 = index <= 6 ? `TEST ${String(index - 1).padStart(2, '0')} · OF 05` : 'THE DECISION';
    kickText(ctx, kickText2, x, H * 0.315, { size: 34, fill: PALETTE.goldDisplay, spacing: 6 });
    // the gold rule draws on
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, H * 0.355);
    ctx.lineTo(x + 300 * inA, H * 0.355);
    ctx.stroke();
    // the title — Playfair ivory, up to three wrapped lines, never
    // truncated (U4: the silent 2-line cap dropped the five-test promise's
    // payoff word on cards 04 and 07)
    setFont(ctx, 56, 700, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const lines = wrapTitle(ctx, title, W * 0.52);
    lines.forEach((ln, i) => {
      ctx.globalAlpha = Math.min(1, a * 1.35) * easeOutCubic(clamp01((t - 80 - i * 70) / 300));
      ctx.fillText(ln, x, H * 0.44 + i * 74);
    });
    // R-3 (Market-Standard Visual Audit §4.3 — CHAPTER RE-HOOKS): every
    // Vault Plate carries the chapter's payoff number/phrase as a small
    // chip, so a skimming viewer gets the promise at every ceremony. One
    // chip, 28px+ type, the 2.1s hold unchanged. Registered so the card's
    // content joins the composition floors (the S-14 sparse-hold read dies
    // with real content, not chrome).
    // (the card's index is the 1-based CHAPTER number: 2 = test one …
    // 6 = test five, 7 = the decision — the numeral formula below keys the
    // same way — so the chip table reads index-1)
    const chip = PAYOFF_CHIPS[index - 1] ?? PAYOFF_CHIPS[6];
    if (chip) {
      // cy0 0.685 -> 0.615: the chip's mapped bottom crossed the caption-zone
      // floor (772) under the card camera at the guard's dense pass — the
      // chip now clears the zone at the camera worst case and holds 24px
      // below the 3-line title block's descenders.
      const cy0 = H * 0.615;
      setFont(ctx, 28, 700, FONT_UI);
      const label = chip[0].toUpperCase();
      const lw = ctx.measureText(label).width;
      setFont(ctx, 28, 600, FONT_UI);
      const payoff = ellipsize(ctx, chip[1], W * 0.52 - lw - 84);
      const pw = ctx.measureText(payoff).width;
      const chw = lw + pw + 88;
      const chipIn = easeOutCubic(clamp01((t - 260) / 300));
      ctx.globalAlpha = a * chipIn;
      ctx.fillStyle = rgba(PALETTE.card, 0.78);
      roundRect(ctx, x, cy0, chw, 52, 26);
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.gold, 0.55);
      ctx.lineWidth = 1.5;
      roundRect(ctx, x, cy0, chw, 52, 26);
      ctx.stroke();
      // U2a: the chip's gold diamond breathes after landing (1.3s period)
      const diaS = 1 + 0.14 * Math.sin(clamp01((t - 560) / 1300) * Math.PI * 2);
      ctx.save();
      ctx.translate(x + 30, cy0 + 26);
      ctx.rotate(Math.PI / 4);
      ctx.scale(diaS, diaS);
      ctx.fillStyle = PALETTE.goldDisplay;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
      ctx.textBaseline = 'middle';
      setFont(ctx, 28, 700, FONT_UI);
      ctx.fillStyle = PALETTE.goldInk;
      ctx.fillText(label, x + 50, cy0 + 27);
      setFont(ctx, 28, 600, FONT_UI);
      ctx.fillStyle = PALETTE.ink;
      ctx.fillText(payoff, x + 50 + lw + 18, cy0 + 27);
      ctx.textBaseline = 'alphabetic';
      ctx.globalAlpha = a;
      registerRect('chapter-chip', x, cy0, chw, 52);
    }
    ctx.restore();
  }
  // the chapter's accent object — bottom band, background register
  chapterAccent(ctx, W, H, t, tone);

  // THE MERIDIAN RAIL — platinum hairline + gold diamonds, one per chapter
  {
    const total = Math.max(2, totalChapters);
    const railY = H * 0.90;
    const x0 = W * 0.085;
    const x1 = W * 0.915;
    ctx.strokeStyle = rgba('#DCE4EA', 0.3);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, railY);
    ctx.lineTo(x1, railY);
    ctx.stroke();
    // U2a / AD-1: a champagne glint rides the rail for the whole window
    // (1.8s period) — the card's lowest band keeps living after parse.
    const glintX = x0 + (x1 - x0) * (((t % 1800) / 1800 + 0.1) % 1);
    const gGlint = ctx.createLinearGradient(glintX - 90, railY, glintX + 90, railY);
    gGlint.addColorStop(0, rgba(PALETTE.goldDisplay, 0));
    gGlint.addColorStop(0.5, rgba(PALETTE.goldDisplay, 0.85));
    gGlint.addColorStop(1, rgba(PALETTE.goldDisplay, 0));
    ctx.strokeStyle = gGlint;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(glintX - 90, railY);
    ctx.lineTo(glintX + 90, railY);
    ctx.stroke();
    const stepX = (x1 - x0) / (total - 1);
    for (let i = 0; i < total; i++) {
      const dx = x0 + stepX * i;
      const traveled = i / (total - 1) <= progress;
      const active = i === index - 1;
      ctx.save();
      ctx.translate(dx, railY);
      ctx.rotate(Math.PI / 4);
      const r = active ? 11 : traveled ? 8 : 6;
      ctx.fillStyle = active ? PALETTE.goldDisplay
        : traveled ? PALETTE.gold
        : rgba('#8CA0AE', 0.5);
      ctx.fillRect(-r, -r, r * 2, r * 2);
      if (active) {
        ctx.strokeStyle = rgba(PALETTE.goldDisplay, 0.6);
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-r - 5, -r - 5, (r + 5) * 2, (r + 5) * 2);
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

function mixSoft(hex: string): string {
  return hex;
}

function wrapTitle(ctx: CanvasRenderingContext2D, title: string, maxW: number): string[] {
  const words = title.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(cand).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = cand;
    }
  }
  if (cur) lines.push(cur);
  // U4 (Market-Standard Visual Audit — NEVER TRUNCATED): the silent 2-line
  // cap dropped the payoff word of the five-test promise — card 04 shipped
  // "ask personalization to produce" ("evidence" gone) and card 07 shipped
  // "restructure or" ("replace" gone), no ellipsis, no reflow. The cap
  // rises to three lines; the 56px / 0.52W title block below keeps three
  // lines clear of the meridian rail.
  return lines.slice(0, 3);
}

/** Corner watermark: the meridian seal + the channel lockup. */
export function drawWatermark(
  ctx: CanvasRenderingContext2D,
  W: number,
  channelName: string,
  alpha = 0.85
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  // the seal — small globe mark, champagne (bottom-left: the watermark's old
  // top-left band collided with the camera-riding kickers at the certified
  // truck peak — the chunk-6 gate stop)
  ctx.translate(46, 1042);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, 6, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-12, 0);
  ctx.lineTo(12, 0);
  ctx.stroke();
  ctx.font = `700 24px ${FONT_UI}`;   // the bottom-left strip is 40px tall — the name reads at 24px
  ctx.fillStyle = rgba(PALETTE.ink, 0.92);
  ctx.textAlign = 'left';
  const wn = channelName.toUpperCase();
  ctx.fillText(wn, 20, 13);     // local: text right of the seal, absolute baseline 1055
  const tw = ctx.measureText(wn).width + 26;   // + the seal's half-width
  void W;
  ctx.restore();
  registerFixed('watermark', 12, 1024, Math.max(200, 30 + tw), 40);   // between the pill floor and the progress bar
  void W;
}

/** Chapter label (top-right, first seconds of each chapter) — glass chip. */
export function drawChapterLabel(
  ctx: CanvasRenderingContext2D,
  W: number,
  label: string,
  t: number,
  showFor = 4200
): void {
  if (t > showFor) return;
  const aIn = clamp01(t / 400);
  const aOut = 1 - clamp01((t - (showFor - 500)) / 500);
  const a = aIn * aOut;
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a * 0.92;
  setFont(ctx, TYPE_FLOOR - 6, 600, FONT_UI);
  const tw = ctx.measureText(label).width;
  const x = W - 96 - tw - 40;
  ctx.fillStyle = 'rgba(12, 22, 34, 0.82)';
  roundRect(ctx, x, 44, tw + 44, 44, 22);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.8);
  roundRect(ctx, x, 44, tw + 44, 44, 22);
  ctx.stroke();
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 22, 73);
  ctx.restore();
}

/** The platinum progress rail + gold chapter diamonds (bottom edge). */
export function drawProgressBar(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  progress: number,
  chapterFracs: number[]
): void {
  const y = H - 8;
  ctx.save();
  ctx.fillStyle = rgba('#000000', 0.35);
  roundRect(ctx, 0, y, W, 8, 0);
  ctx.fill();
  ctx.fillStyle = rgba('#DCE4EA', 0.22);
  roundRect(ctx, 0, y, W, 8, 0);
  ctx.fill();
  // the champagne progress with a lit leading edge
  const pw = W * clamp01(progress);
  const g = ctx.createLinearGradient(0, 0, pw, 0);
  g.addColorStop(0, PALETTE.goldDeep);
  g.addColorStop(0.85, PALETTE.gold);
  g.addColorStop(1, PALETTE.goldDisplay);
  ctx.fillStyle = g;
  roundRect(ctx, 0, y, pw, 8, 0);
  ctx.fill();
  ctx.fillStyle = rgba('#FFF6DC', 0.9);
  roundRect(ctx, Math.max(0, pw - 3), y, 3, 8, 0);
  ctx.fill();
  for (const f of chapterFracs) {
    ctx.save();
    ctx.translate(f * W, y + 4);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = rgba('#F2E7D0', 0.9);
    ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
    ctx.restore();
  }
  ctx.restore();
}
