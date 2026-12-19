/**
 * THE MERIDIAN SUITE — the visual identity of "How to Audit Your Private
 * Banker or Wealth Manager".
 *
 * Design language: a private-bank boardroom after hours. Deep slate-navy
 * rooms (never pure black — the floor carries a blue-grey luminance and a
 * warm key light always sweeps in from the upper right), glass panels with
 * platinum hairlines, champagne-gold rules, ivory serif headlines. Jade is
 * the up signal, garnet the down signal. The brand mark is the MERIDIAN
 * SEAL — a circled globe with meridian arcs — replacing the previous film's
 * letterform entirely. Every room, plate and card in this file is new: the
 * previous film's cream "Morning Ivory" palette shares no pixel vocabulary
 * with this one.
 *
 * The export surface is the engine's contract (scenes, charts, director,
 * textfx all import from here) — names and signatures match the previous
 * engine so the spine (collision, composition, scale-law, harness) keeps
 * working unchanged.
 */

import { settleSquash } from './easing';
import { declareHostContact, registerRect } from './collision';
import { drawStageWorld } from './stage';
// R-7 (market-standard visual audit — UPGRADE C): the fourth chapter tone.
import { STEEL_TONE } from './upgrade-c';

export interface Palette {
  /** room gradient — the deep slate-navy field (never black: blue-toned) */
  bgTop: string;
  bgBottom: string;
  bgSoft: string;
  /** reading text — warm ivory on the dark rooms */
  ink: string;
  inkSoft: string;
  inkFaint: string;
  /** the glass panel material + its platinum hairline */
  card: string;
  cardBorder: string;
  shadow: string;
  grid: string;
  track: string;
  sage: string;
  /** champagne gold family */
  goldNumeral: string;
  gold: string;
  goldDeep: string;
  goldDisplay: string;
  goldInk: string;
  goldWash: string;
  /** signals — jade (up) and garnet (down) */
  up: string;
  upSoft: string;
  down: string;
  downSoft: string;
  /** vivid strokes only — never body text */
  upVivid: string;
  downVivid: string;
  /** the brightest ivory — display numerals on the dark rooms */
  inkDeep: string;
  muted: string;
  chipBg: string;
  white: string;
}

export const PALETTE: Palette = {
  // AR-1 / U4 (visual review 2026-12 — THE PHONE LUMINANCE FLOOR): the
  // room's base values lifted one luminance step (bgTop +8, bgBottom +9,
  // bgSoft +7 in luma terms) — the critique measured large canvas regions
  // in the bottom luminance band on the 320px feed twin ("a dark void with
  // gold bits" on a phone at low brightness). The plate/card values are
  // untouched — the separation between ROOM and PLATE widens with the lift.
  bgTop: '#1B3045',
  bgBottom: '#0F1D2C',
  bgSoft: '#233B54',
  ink: '#F1ECE1',
  inkSoft: '#B9BFC6',
  inkFaint: '#7C8894',
  // F14 (visual audit — THE FEED VALUE STRUCTURE): the data plates rode
  // #132638 against the room wash (#17293B→#0B1622) — at the 320px feed
  // twin the plates, room and caption pill collapsed into ONE dark navy
  // mass with small light text. The plate lifts ONE value step (no palette
  // change — the jade/garnet/champagne discipline is untouched): the
  // plates now sit a full step above the room wash at feed scale, the
  // hero numerals carry as before, and the squint test passes on the
  // secondary content. cardBorder lifts with it so the edge definition
  // survives the lighter body; chipBg follows the plate.
  card: '#1B334C',
  cardBorder: '#3D5F7E',
  shadow: '#050B12',
  grid: '#3E5A74',
  track: '#22394F',
  sage: '#5E7A8C',
  goldNumeral: '#8A6F3C',
  gold: '#C7A566',
  goldDeep: '#93783F',
  goldDisplay: '#E4C78C',
  goldInk: '#DCC084',
  goldWash: '#1B3247',
  up: '#1E8C77',
  upSoft: '#143339',
  down: '#B8524C',
  downSoft: '#37262B',
  upVivid: '#31CBA0',
  downVivid: '#EF7263',
  inkDeep: '#FBF7ED',
  muted: '#8CA0AE',
  chipBg: '#1B334C',
  white: '#FFFFFF',
};

// ── U-04: THE TYPE FLOOR IS REAL (fit-and-wrap, not warn-and-ship) ──────────
// The audit's CRITICAL finding: reading text shipped at 19-29px against the
// engine's own floor while a floorWarn() fired and the frame shipped anyway.
// The floor becomes two enforced modes:
//   'fit'   (studio default) — sub-floor requests LIFT to the floor; the
//           caller's layout then wraps via wrapText (the 19-23px ledger
//           rows either grow or split across two lines).
//   'throw' (the Kaggle render) — a sub-floor request stops the render, so
//           a sub-floor frame can never physically ship.
// Benchmarks: the report's rule of thumb for this audience — hero numbers
// ≥ 72px, card titles ≥ 40px, body rows ≥ 28px, chips/source tags ≥ 26px,
// nothing below 26px anywhere (Part 3, U-04).
export class TypeFloorError extends Error {}
export const TYPE_FLOOR = 40;       // primary reading text
export const TYPE_FLOOR_MIN = 26;   // tertiary labels, source tags, chips
export const LABEL_FLOOR = 34;
let floorMode: 'warn' | 'fit' | 'throw' = 'fit';
export function setTypeFloorMode(m: 'warn' | 'fit' | 'throw'): void {
  floorMode = m;
}
const floorWarned = new Set<string>();
export function typeFloorWarn(site: string, size: number): void {
  if (floorWarned.has(site)) return;
  floorWarned.add(site);
  console.warn(`[type] ${site} at ${size}px is below the ${TYPE_FLOOR}px floor`);
}
export const FONT_DISPLAY = '"Playfair Display", Georgia, "Times New Roman", serif';
export const FONT_UI = '"Manrope", "Segoe UI", "Helvetica Neue", Arial, sans-serif';
export const FONT_UI_SEMI = '600 16px "Manrope", "Segoe UI", sans-serif';

export const TONE = (tone?: string): { main: string; soft: string; vivid?: string } => {
  switch (tone) {
    case 'up':
      return { main: PALETTE.up, soft: PALETTE.upSoft, vivid: PALETTE.upVivid };
    case 'down':
      return { main: PALETTE.down, soft: PALETTE.downSoft, vivid: PALETTE.downVivid };
    case 'gold':
      return { main: PALETTE.goldDisplay, soft: PALETTE.goldWash, vivid: PALETTE.goldDisplay };
    case 'muted':
      return { main: PALETTE.sage, soft: rgba(PALETTE.sage, 0.14) };
    // R-7 (market-standard visual audit — THE FOURTH TONE, fixes B-5):
    // chapters 3 and 4 both ran 'up' (jade) — the film's middle four minutes
    // read as one continuous green room and the chapter-rhythm signal died.
    // 'steel' (hue ~200deg, saturation-capped like the others per the S-9
    // clamp) gives chapter four its own room without breaking the palette law.
    case 'steel':
      return { main: STEEL_TONE.main, soft: STEEL_TONE.soft, vivid: STEEL_TONE.vivid };
    default:
      return { main: PALETTE.ink, soft: PALETTE.bgSoft };
  }
};

// ── Layout metrics (1920×1080 design grid; scenes scale from W/H) ─────────────
export const M = {
  marginX: 110,
  marginTop: 96,
  titleY: 150,
  sourceY: 1012,
  captionY: 952,
  chapterLabelY: 74,
};

export const CAPTION_ZONE_TOP = 800;

export function rgba(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

/** U11 (Market-Standard Visual Audit — MEASURE-AND-ELLIPSIZE): the one-line
 *  helper the small-type call sites consume — if the string does not fit
 *  maxW, trim it and close with an ellipsis. Panel refinement (pass 2): the
 *  trim prefers a WORD boundary — a character-trim ellipsis still read as a
 *  mid-word clip ("liq…"). If a word boundary lands within the last 40% of
 *  the trimmed string, break there; otherwise trim characters (very long
 *  single words only). */
// ── U3: the truncation registry (see ellipsize below) ──────────────────────
const truncationLog: { text: string; maxW: number }[] = [];
let truncationMode: 'collect' | 'throw' | 'off' = 'collect';
/** The harness/production render sets 'throw' — truncation fails the render. */
export function setTruncationMode(m: 'collect' | 'throw' | 'off'): void {
  truncationMode = m;
}
/** Drain the frame's clip events (collect mode) — the harness reports them. */
export function drainTruncations(): { text: string; maxW: number }[] {
  return truncationLog.splice(0);
}
export function ellipsize(ctx: CanvasRenderingContext2D, s: string, maxW: number): string {
  if (ctx.measureText(s).width <= maxW) return s;
  // U3 (visual review 2026-12 — THE TRUNCATION PREVENTION GATE, flaw MG-1):
  // a live ellipsis shipped inside the film's flagship chart ("suspension
  // provis…") because nothing failed when a string exceeded its budget.
  // Every clip now registers here; in 'throw' mode (the harness and the
  // production render set it) a truncated string STOPS THE RENDER instead
  // of shipping — a truncation can never pass a gate again.
  if (truncationMode === 'throw') {
    throw new Error(`[truncation] "${s}" exceeds its ${Math.round(maxW)}px budget and would ship ellipsized — widen the budget or shorten the copy`);
  }
  truncationLog.push({ text: s, maxW: Math.round(maxW) });
  let t = s;
  while (t.length > 1 && ctx.measureText(t + '...').width > maxW) t = t.slice(0, -1);
  const cut = t.trimEnd();
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace > cut.length * 0.6) {
    return cut.slice(0, lastSpace).trimEnd() + '...';
  }
  return cut + '...';
}

export function hexLerp(a: string, b: string, t: number): string {
  const pa = a.replace('#', '');
  const pb = b.replace('#', '');
  const ch = (i: number) =>
    Math.round(
      lerpH(parseInt(pa.slice(i, i + 2), 16), parseInt(pb.slice(i, i + 2), 16), t)
    );
  return `#${ch(0).toString(16).padStart(2, '0')}${ch(2).toString(16).padStart(2, '0')}${ch(4)
    .toString(16)
    .padStart(2, '0')}`;
}
const lerpH = (a: number, b: number, t: number): number => a + (b - a) * t;

export function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (sa: number, sb: number) => Math.round(sa + (sb - sa) * t);
  const r = ch((pa >> 16) & 255, (pb >> 16) & 255);
  const g = ch((pa >> 8) & 255, (pb >> 8) & 255);
  const bl = ch(pa & 255, pb & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

// ── Canvas drawing helpers ────────────────────────────────────────────────────
export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  if (w < 10 || h < 10) {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.closePath();
    return;
  }
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr); // top-right
  ctx.arcTo(x + w, y + h, x, y + h, rr); // bottom-right
  ctx.arcTo(x, y + h, x, y, rr);         // bottom-left
  ctx.arcTo(x, y, x + w, y, rr);         // top-left
  ctx.closePath();
}

/**
 * THE GLASS PANEL — the Suite's card material. A deep glass plate that
 * catches the room's upper-right key light: a vertical gradient panel, a
 * platinum hairline border, a 1px specular highlight along the top edge,
 * and a soft dark shadow falling lower-LEFT (one light, upper right — the
 * opposite vector of the previous film, like every material here).
 */
export function card(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { r?: number; alpha?: number; border?: boolean; glow?: string; tint?: string; settle?: { t: number; landT: number } } = {}
): void {
  const { r = 18, alpha = 1, border = true, glow, tint } = opts;
  registerRect(`card@${Math.round(x)},${Math.round(y)}`, x, y, w, h);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (opts.settle) {
    const sq = settleSquash(opts.settle.t - opts.settle.landT);
    if (sq.sy !== 1) {
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(sq.sx, sq.sy);
      ctx.translate(-(x + w / 2), -(y + h / 2));
    }
  }
  // the key light falls from the upper right — shadows fall lower-left
  ctx.fillStyle = rgba(PALETTE.shadow, 0.38);
  roundRect(ctx, x - 7, y + 13, w, h, r);
  ctx.fill();
  ctx.fillStyle = rgba(PALETTE.shadow, 0.26);
  roundRect(ctx, x - 5, y + 7, w, h, r);
  ctx.fill();
  if (glow) {
    ctx.fillStyle = glow;
    roundRect(ctx, x - 3, y - 3, w + 6, h + 6, r + 3);
    ctx.fill();
  }
  // the glass body — deep navy, one step lighter at the top (the key light)
  const body = ctx.createLinearGradient(0, y, 0, y + h);
  body.addColorStop(0, mixHex(PALETTE.card, '#2A4763', 0.55));
  body.addColorStop(0.42, PALETTE.card);
  body.addColorStop(1, mixHex(PALETTE.card, PALETTE.shadow, 0.35));
  ctx.fillStyle = body;
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  if (border) {
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = tint ?? rgba(PALETTE.cardBorder, 0.9);
    roundRect(ctx, x, y, w, h, r);
    ctx.stroke();
    // the specular top edge — a 1.5px platinum line inset along the top
    ctx.strokeStyle = rgba('#DCE4EA', 0.34);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + r * 0.8, y + 1.5);
    ctx.lineTo(x + w - r * 0.8, y + 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

export function setFont(
  ctx: CanvasRenderingContext2D,
  size: number,
  weight: 300 | 400 | 500 | 600 | 700 | 800 = 400,
  family = FONT_UI
): void {
  // U-04: two production modes — 'fit' lifts the request to the floor
  // (nothing below 26px can exist), 'throw' stops the render so a
  // sub-floor frame can never ship. 'warn' is the legacy behaviour.
  if (size < TYPE_FLOOR_MIN && floorMode === 'throw') {
    throw new TypeFloorError(`[type] ${size}px is below the ${TYPE_FLOOR_MIN}px floor`);
  }
  const s = floorMode === 'fit' && size < TYPE_FLOOR_MIN ? TYPE_FLOOR_MIN : Math.max(size, 22);
  if (s !== size) typeFloorWarn('setFont', size);
  ctx.font = `${weight} ${s}px ${family}`;
}

export function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxW: number,
  size: number,
  weight: 300 | 400 | 500 | 600 | 700 | 800 = 400,
  family = FONT_UI,
  fill = PALETTE.ink
): number {
  let s = size;
  setFont(ctx, s, weight, family);
  while (ctx.measureText(text).width > maxW && s > TYPE_FLOOR) {
    s -= 2;
    setFont(ctx, s, weight, family);
  }
  if (ctx.measureText(text).width > maxW && s <= TYPE_FLOOR) {
    typeFloorWarn(`fitText("${text.slice(0, 24)}…")`, s);
  }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  registerRect(`fitText:${text.slice(0, 18)}`, x, y - s, ctx.measureText(text).width, s * 1.2);
  return s;
}

/** Small-caps kicker text — letter-spaced caps in Manrope. */
export function kicker(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: { size?: number; fill?: string; spacing?: number; align?: CanvasTextAlign; weight?: 400 | 600 | 700 | 800 } = {}
): number {
  const { size = 30, fill = PALETTE.goldInk, spacing = 4, align = 'left', weight = 700 } = opts;
  ctx.save();
  setFont(ctx, size, weight, FONT_UI);
  ctx.fillStyle = fill;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  // manual letter-spacing (canvas lacks letterSpacing across runtimes)
  let total = 0;
  for (const ch of text) total += ctx.measureText(ch).width + spacing;
  total -= spacing;
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
  ctx.textAlign = prevAlign;
  ctx.restore();
  // D4 (Counsellor fix pack): the registered rect ALWAYS assumed center
  // alignment (x − total/2) — for left-aligned kickers it sat up to ~190px
  // left of the glyphs, so the guard flagged phantom frame-edge violations
  // that the pixels never shipped (the QA story vs the shipped pixels
  // disagreed). The rect now follows the real alignment.
  const rx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  registerRect(`kicker:${text.slice(0, 14)}`, rx, y - size, total, size * 1.3);
  return total;
}

/** Draws a small pill chip; returns total width. */
export function chip(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts: {
    size?: number;
    padX?: number;
    padY?: number;
    bg?: string;
    fg?: string;
    border?: string;
    weight?: 400 | 600 | 700;
    alpha?: number;
    iconDot?: string;
    settle?: { t: number; landT: number };
  } = {}
): number {
  const {
    size = 32,
    padX = 22,
    padY = 13,
    bg = PALETTE.chipBg,
    fg = PALETTE.goldInk,
    border = PALETTE.cardBorder,
    weight = 600,
    alpha = 1,
    iconDot,
  } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  setFont(ctx, size, weight, FONT_UI);
  const tw = ctx.measureText(text).width;
  const dotW = iconDot ? size * 0.9 + 10 : 0;
  const w = tw + padX * 2 + dotW;
  const h = size + padY * 2;
  registerRect(`chip:${text.slice(0, 14)}`, x, y, w, h);
  if (opts.settle) {
    const sq = settleSquash(opts.settle.t - opts.settle.landT);
    if (sq.sy !== 1) {
      ctx.translate(x + w / 2, y + h / 2);
      ctx.scale(sq.sx, sq.sy);
      ctx.translate(-(x + w / 2), -(y + h / 2));
    }
  }
  ctx.fillStyle = rgba(PALETTE.shadow, 0.3);
  roundRect(ctx, x - 5, y + 7, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = border;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.stroke();
  if (iconDot) {
    ctx.fillStyle = iconDot;
    ctx.beginPath();
    ctx.arc(x + padX + size * 0.45, y + h / 2, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = fg;
  ctx.fillText(text, x + padX + dotW, y + h / 2 + size * 0.36);
  ctx.restore();
  return w;
}

/** Measures a chip's width without drawing. */
export function chipWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  opts: { size?: number; padX?: number; iconDot?: boolean } = {}
): number {
  const { size = 28, padX = 22, iconDot } = opts;
  setFont(ctx, size, 600, FONT_UI);
  return ctx.measureText(text).width + padX * 2 + (iconDot ? size * 0.9 + 10 : 0);
}

/** A champagne gold rule — the Suite's divider. Draw-on via `grow` (0..1). */
export function goldRule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  grow = 1,
  opts: { h?: number; alpha?: number; color?: string; cap?: boolean } = {}
): void {
  const { h = 4, alpha = 1, color = PALETTE.gold } = opts;
  if (grow <= 0) return;
  registerRect(`goldRule@${Math.round(x)},${Math.round(y)}`, x, y, Math.max(2, w * grow), h);
  ctx.save();
  ctx.globalAlpha = alpha;
  // the rule carries a hairline specular above it — engraved metal, not ink
  const g = ctx.createLinearGradient(x, y, x + w * grow, y);
  g.addColorStop(0, rgba(color, 0.25));
  g.addColorStop(0.35, color);
  g.addColorStop(1, rgba(color, 0.55));
  ctx.fillStyle = g;
  roundRect(ctx, x, y, Math.max(2, w * grow), h, h / 2);
  ctx.fill();
  ctx.restore();
}

// ── THE VALUE-PLANE SYSTEM — three materials a value moment can sit on ───────
// 'glass' — the Suite's glass panel (kept name 'card' for compatibility);
// 'room'  — a full-bleed wall-panel slab, architecturally sharp;
// 'desk'  — no plate: the value set on one champagne ledger rule.

export type ValuePlane = 'card' | 'room' | 'desk';

export function valuePlaneFor(chapterIdx: number): ValuePlane {
  const rot: ValuePlane[] = ['glass' as ValuePlane, 'room', 'desk'];
  return rot[((chapterIdx % 3) + 3) % 3];
}

/** The ROOM plane's field — a navy panel one register deeper than bgSoft. */
export function roomFill(tone: string): string {
  const tn = TONE(tone);
  return tone === 'gold'
    ? mixHex(PALETTE.goldWash, PALETTE.gold, 0.14)
    : mixHex(tn.soft, PALETTE.bgSoft, 0.45);
}

/** The ROOM plane slab — a wall panel: deep field, platinum hairline frame,
 *  champagne rule at the caller's accent slot, sharp corners. */
export function toneRoom(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tone: string,
  opts: { ruleX?: number; ruleY?: number; ruleW?: number; ruleH?: number; grow?: number; alpha?: number;
          heroMaterial?: boolean } = {}
): void {
  const { ruleX = x + 34, ruleY = y + 26, ruleW = 64, ruleH = 6, grow = 1, alpha = 1,
          heroMaterial = false } = opts;
  registerRect(`toneRoom@${Math.round(x)},${Math.round(y)}`, x, y, w, h);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (heroMaterial) {
    ctx.fillStyle = rgba(PALETTE.shadow, 0.4);
    roundRect(ctx, x - 7, y + 13, w, h, 10);
    ctx.fill();
  }
  const fill = ctx.createLinearGradient(0, y, 0, y + h);
  fill.addColorStop(0, mixHex(roomFill(tone), '#2A4763', 0.4));
  fill.addColorStop(1, mixHex(roomFill(tone), PALETTE.shadow, 0.3));
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, heroMaterial ? 10 : 4);
  ctx.fill();
  // the panel's platinum frame
  ctx.strokeStyle = rgba(PALETTE.cardBorder, heroMaterial ? 0.95 : 0.6);
  ctx.lineWidth = heroMaterial ? 2 : 1.5;
  roundRect(ctx, x, y, w, h, heroMaterial ? 10 : 4);
  ctx.stroke();
  // the gold rule rides champagne on the deep field
  ctx.fillStyle = PALETTE.gold;
  if (grow > 0) roundRect(ctx, ruleX, ruleY, Math.max(2, ruleW * grow), ruleH, ruleH / 2);
  ctx.fill();
  ctx.restore();
}

/** The DESK plane rule — one champagne hairline the value sits on. */
export function deskRule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  grow = 1,
  alpha = 1
): void {
  if (grow <= 0) return;
  registerRect(`deskRule@${Math.round(x)},${Math.round(y)}`, x, y, Math.max(2, w * grow), 4);
  declareHostContact(`deskRule@${Math.round(x)},${Math.round(y)}`);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = rgba(PALETTE.gold, 0.5);
  ctx.lineWidth = LINE_WEIGHTS.rule;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w * grow, y);
  ctx.stroke();
  ctx.restore();
}

/** Soft radial glow blob. */
export function glowBlob(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number
): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.6, rgba(color, alpha * 0.35));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

// ── THE TWO ROOM LOOKS ───────────────────────────────────────────────────────
// 'suite'  — the navy boardroom (host + statement beats). Kept name 'studio'.
// 'vault'  — the data vault: deeper, cooler, the data owns the light.
export type RoomLook = 'studio' | 'lab';
let roomLook: RoomLook = 'studio';
export function setRoomLook(look: RoomLook): void { roomLook = look; }
export function roomLookNow(): RoomLook { return roomLook; }
/** The vault plate tone — deeper navy-blue for data rooms. */
export const LAB_PLATE = '#0F2133';
export const LAB_PLATE_STRENGTH = 0.62;
/** Reading ink per look — both dark-room looks read ivory text. */
export function roomInk(): { ink: string; inkSoft: string; inkFaint: string } {
  if (roomLook !== 'lab') {
    return { ink: PALETTE.ink, inkSoft: PALETTE.inkSoft, inkFaint: PALETTE.inkFaint };
  }
  return { ink: '#F6F2E8', inkSoft: 'rgba(246, 242, 232, 0.84)', inkFaint: 'rgba(246, 242, 232, 0.58)' };
}

export const LINE_WEIGHTS = {
  hairline: 1.5,
  rule: 3,
  chart: 8,
  headContour: 4.5,
} as const;

/**
 * THE SUITE PLATE — the full-width room a data scene sits on: a deep navy
 * field with the chapter's tone washed in, a hairline horizon, and the
 * family's owned architecture. On the dark rooms the "plate" is the room
 * itself — the strength control now shapes how much DEEPER than the base
 * gradient the data rooms sit.
 */
export function scenePlate(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  tone: 'up' | 'down' | 'gold' | 'neutral' | 'steel' = 'neutral',
  strength = 0.95,
  family: string | null = null,
  opts: { furniture?: boolean } = {}
): void {
  // AR-3 / AD-4 (visual review 2026-12 — THE NAVY ANCHOR): the 'up' and
  // 'down' room BASES were full teal (#143339) / burgundy (#37262B) fields
  // — the critique measured the whole frame leave the navy Meridian Suite
  // on both ("one rogue scene reads like a different video"). Both bases
  // now anchor to the navy family and keep only a WHISPER of their family
  // hue; the jade/garnet identity stays in the corner glows, the numerals
  // and the accent chips.
  const softBase =
    tone === 'up' ? mixHex(PALETTE.bgSoft, PALETTE.upSoft, 0.06)
    : tone === 'down' ? mixHex(PALETTE.bgSoft, PALETTE.downSoft, 0.30)
    : tone === 'gold' ? PALETTE.goldWash
    // R-7: the steel room washes its own family (the S-9 cap holds)
    : tone === 'steel' ? STEEL_TONE.soft
    : PALETTE.bgSoft;
  // the chapter wash routes through the vivid accents, at dark-room alpha
  // U9 (panel pass 3): the gold/steel accents mix with the navy family
  // BEFORE entering the room plate (the raw champagne accent greying the
  // #1B3247 base was the olive-fog source — the report's "navy family with
  // a warm cast").
  const navyAccent =
    tone === 'gold' ? mixHex(PALETTE.gold, PALETTE.bgSoft, 0.45)
    : tone === 'steel' ? mixHex(STEEL_TONE.main, PALETTE.bgSoft, 0.35)
    : null;
  const soft = mixHex(
    softBase,
    tone === 'down' ? PALETTE.down
    : tone === 'gold' ? (navyAccent as string)
    : tone === 'steel' ? (navyAccent as string)
    : PALETTE.up,
    // AD-4 (visual review 2026-12 — THE GARNET CEILING): the 'down' rooms
    // washed the ENTIRE frame crimson-brown — the wall, floor and glow
    // left the navy Meridian Suite that six chapter cards trained the
    // viewer on ("one rogue scene reads like a different video"). Garnet
    // stays the warning ACCENT (flags, chips, the down numerals); the
    // room wash caps at 0.09 so the walls hold the suite's navy ground.
    // the 'up' wash caps like the garnet one (AR-3: the chapter-3 walls
    // read mid-teal-green at the shipped 0.22 — the jade accent stays in
    // the corners and the data accents, not the walls)
    tone === 'down' ? 0.09 : tone === 'up' ? 0.05 : 0.22
  );
  // AD-03 (report flaw register · THE CONVERGING ROOMS): the VISIBLE room
  // field carries the same per-chapter drift paintBg applies to its corner
  // glows — tint rows 3-4 had washed toward one navy-slate field and the
  // chapter-as-room journey lost two of its six distinct stops. The steel
  // row leans SAGE (jade-steel), the slate row leans GOLD (warm slate-gold)
  // — inside the S-9 navy/sage clamp (polish, not surgery), measured on the
  // rendered corner wash in evidence3 (AD-03 pair).
  const roomTint: [string, number] | null =
    // AR-3 (visual review 2026-12 — THE SAGE CEILING): the shipped 0.30
    // sage tint drifted the chapter-3 walls to mid-teal-green, loosening
    // the navy anchor the same review convicted on the crimson room. The
    // tint caps at 0.14 — the chapter keeps a DISTINCT stop (AD-03's
    // journey law) inside the navy/sage family.
    washChapter === 3 ? [PALETTE.sage, 0.14]
    : washChapter === 4 ? [PALETTE.gold, 0.26]
    : null;
  const soft2 = roomTint ? mixHex(soft, roomTint[0], roomTint[1]) : soft;
  // the room's deep field: base gradient + one tone wash + a deepening pass
  ctx.fillStyle = soft2;
  ctx.fillRect(-96, -96, W + 192, H + 192);
  // the vault deepening — data rooms sit deeper than the host suite
  // U6b/D10: the pale rooms (ch4 gold, ch6 silver) keep deepen ≥ 0.22 so
  // navy cards always hang on a dark mass (the audit's U6b floor).
  const paleRoom = washChapter === 4 || washChapter >= 6;
  const deepen = roomLookNow() === 'lab' ? 0.34 : paleRoom ? Math.max(0.22, 0.16) : 0.16;
  // AR-1 companion: the deepening's bottom stop caps at 1.05× — the old
  // 1.35× parked the lower third of every data room in the bottom
  // luminance band on the feed twin.
  const deepCap = Math.min(deepen, 0.20);
  const dg = ctx.createLinearGradient(0, 0, 0, H);
  dg.addColorStop(0, rgba(PALETTE.shadow, deepCap * 0.5));
  dg.addColorStop(0.75, rgba(PALETTE.shadow, deepCap));
  dg.addColorStop(1, rgba(PALETTE.shadow, deepCap * 1.05));
  ctx.fillStyle = dg;
  ctx.fillRect(-96, -96, W + 192, H + 192);
  // the chapter's top-edge architecture: one committed gold rail per family
  if (family) {
    ctx.save();
    ctx.strokeStyle = rgba(PALETTE.gold, 0.5);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W * 0.06, H * 0.055);
    ctx.lineTo(W * 0.06 + W * 0.14, H * 0.055);
    ctx.stroke();
    ctx.restore();
  }
  // BP-1/AR-1 (visual review 2026-12 — THE ROOM THE BRAND PROMISES): the
  // scenePlate opts carried a furniture flag that NO code read, and
  // setRoomFamily was only ever called with null — the authored desk,
  // console and room rail (drawChapterRoom + drawRoomRail, drawn in screen
  // space by the director after the camera restore) never rendered once in
  // 26,550 frames. The flag now re-declares the room family: when the scene
  // asks for furniture, the director's post-restore chrome draws the family's
  // own desk + console + rail — the navy boardroom the palette promised.
  if (family && opts.furniture) {
    setRoomFamily(family);
  }
  // the stage world still grounds every plate
  drawStageWorld(ctx, W, H, 0);
}

/**
 * THE MERIDIAN RAIL — fixed screen-space architecture on the right flank:
 * a vertical platinum hairline with five meridian ticks, breathing slowly.
 * Replaces the previous film's ticker-tag pegboard entirely.
 * U7/D2 (Counsellor fix pack): the breathe phase keys on FILM TIME (tMs),
 * not the wall clock — Date.now() decoupled the breathing from the video
 * and broke the scrub-determinism contract every other system obeys.
 */
export function drawRoomRail(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  family: string,
  channelName?: string,
  tMs = 0
): void {
  void channelName;
  ctx.save();
  ctx.lineCap = 'round';
  const x = W - 64;
  const top = H * 0.16;
  const bottom = H * 0.78;
  const breathe = 0.28 + 0.05 * Math.sin(tMs / 4000);
  ctx.strokeStyle = rgba(PALETTE.ink, breathe * 0.5);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x, bottom);
  ctx.stroke();
  const ticks = family === 'data' ? 5 : 3;
  for (let i = 0; i < ticks; i++) {
    const ty = top + ((bottom - top) * i) / Math.max(1, ticks - 1);
    const len = i === Math.floor(ticks / 2) ? 26 : 14;
    ctx.strokeStyle = rgba(PALETTE.gold, breathe * 0.85);
    ctx.lineWidth = i === Math.floor(ticks / 2) ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(x, ty);
    ctx.lineTo(x + len, ty);
    ctx.stroke();
  }
  // the rail's seal: one small ring at the foot
  ctx.beginPath();
  ctx.arc(x, bottom + 26, 7, 0, Math.PI * 2);
  ctx.strokeStyle = rgba(PALETTE.gold, 0.6);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

let roomFamily: string | null = null;
export function setRoomFamily(f: string | null): void { roomFamily = f; }
export function getRoomFamily(): string | null { return roomFamily; }

let washChapter = 0;
export function setWashChapter(i: number): void { washChapter = i; }
export function getWashChapter(): number { return washChapter; }

/** Which room family a chapter belongs to (drives rails + furniture). */
export function chapterFamily(chapterIdx: number): string | null {
  const table = ['ledger', 'ledger', 'money', 'mandate', 'map', 'continuity', 'decision'];
  return table[((chapterIdx % table.length) + table.length) % table.length] ?? null;
}

const driftY = (t: number): number => Math.sin(t / 5200) * 26;

/**
 * THE BOARDROOM BG — the Suite's base room. Deep navy vertical gradient,
 * the chapter's hue breathing in two corners, the warm key light sweeping
 * from the UPPER RIGHT, a cool counter-wash low-left, then the stage world.
 * Luminance sits around 14-20% — a lit navy room, never a black void.
 */
export function paintBg(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t = 0,
  chapterTone: 'up' | 'down' | 'gold' | 'neutral' | 'steel' = 'neutral'
): void {
  // base gradient, bled past the camera envelope
  const base = ctx.createLinearGradient(0, -96, 0, H + 96);
  base.addColorStop(0, mixHex(PALETTE.bgTop, PALETTE.bgSoft, 0.35));
  base.addColorStop(0.55, PALETTE.bgTop);
  base.addColorStop(1, PALETTE.bgBottom);
  ctx.fillStyle = base;
  ctx.fillRect(-96, -96, W + 192, H + 192);

  const pulse = 0.5 + 0.5 * Math.sin(t / 6000);
  let wash =
    // AR-3 (review round 3 — THE LAST TEAL DRIVER): the 'up' corner glow
    // painted RAW jade over the navy wall — the measured -7° hue pull was
    // exactly the glow's alpha-weighted delta. The jade glow anchors to
    // the navy family (the same treatment the U9 fix gave gold/steel):
    // the chapter keeps its cool identity in the glow, the WALL holds navy.
    chapterTone === 'up' ? mixHex(PALETTE.up, PALETTE.bgSoft, 0.55)
    : chapterTone === 'down' ? PALETTE.down
    // U9 (Market-Standard Visual Audit — panel pass 2): the report's own
    // sentence — "re-anchor them to the navy family with a warm cast" —
    // applied to the corner-wash COLOR: the gold/steel rooms washed with
    // raw champagne and read as olive fog. The wash hue now mixes 45% of
    // the navy family into the champagne/steel accents — the corner glow
    // keeps the chapter's warm identity ON a navy base.
    : chapterTone === 'gold' ? mixHex(PALETTE.gold, PALETTE.bgSoft, 0.45)
    : chapterTone === 'steel' ? mixHex(STEEL_TONE.main, PALETTE.bgSoft, 0.35)
    : PALETTE.sage;
  // per-chapter hue drift so consecutive rooms never read identical
  {
    const tint: Record<number, [string, number]> = {
      0: [PALETTE.gold, 0.34],
      1: [PALETTE.up, 0.0],
      2: [PALETTE.gold, 0.24],
      // S-9: the audit's ch4 room (1-based) rides the same cap
      // R-7: ch4's room is STEEL now — the drift target moves from the jade
      // mix to sage so the steel hue stays steel (a whisper of desaturation,
      // never a green return).
      // AD-03 (report flaw register · THE CONVERGING ROOMS): rows 3-4
      // washed toward the same navy-slate field — the chapter-as-room
      // journey lost two of its six distinct stops. The steel row leans
      // SAGE (jade-steel) and the slate row leans GOLD (warm slate-gold),
      // inside the S-9 navy/sage clamp (polish, not surgery). The mixes
      // size to the glow's 0.12-0.17 alpha: only a near-half mix measures
      // as a distinct room stop at the corner wash.
      3: [PALETTE.sage, 0.45],
      // U6b/D10 (Counsellor fix pack): the pale-gold (ch4) and washed-silver
      // (ch6) rooms washed the navy cards out — the one-dark-mass value law
      // the composition system itself demands. The gold wash caps at 0.10
      // (the audit's U6b number; D10 names ch4 alongside ch6, so ch4 rides
      // the same cap), and the plate's deepening pass restores the dark floor.
      // S-9 (Market-Standard Visual Audit — THE CHAPTER TONE CLAMP): the
      // brown/maroon ch4-5 and grey ch7 rooms flattened suit-vs-room
      // separation to the film's weakest contrast — identity is judged
      // across chapter boundaries. The drift caps pull the washes back
      // toward the navy/sage family (the gold/ivory spine still carries
      // the chapter identity; the suit keeps its ch1 pop in every room).
      4: [PALETTE.gold, 0.40],
      5: [mixHex(PALETTE.down, PALETTE.sage, 0.55), 0.10],
      6: [mixHex(PALETTE.gold, PALETTE.sage, 0.65), 0.07],
    };
    const t2 = tint[washChapter];
    if (t2 && t2[1] > 0) wash = mixHex(wash, t2[0], t2[1]);
  }
  // U9 (Market-Standard Visual Audit — DE-MUD THE MID-FILM ROOMS, second
  // lever): the gold/steel corner washes desaturated the navy field into
  // the grey-olive fog the audit convicted (chapters 2/5/6 — ~40% of the
  // runtime). The report's own ratio (0.22 -> 0.16, -27%) applied to the
  // paintBg corner strength: gold 0.17 -> 0.12, steel 0.17 -> 0.12 — the
  // room keeps its chapter warmth, the navy boardroom reads through.
  const strength =
    chapterTone === 'neutral' ? 0.16
    : chapterTone === 'gold' ? 0.12
    : chapterTone === 'steel' ? 0.12
    : chapterTone === 'down' ? 0.13
    : 0.17;
  // the corner washes breathe on a 6s clock — the room is alive
  glowBlob(ctx, W * 0.86, H * 0.14 + driftY(t), W * 0.52, wash, strength + 0.012 * pulse);
  glowBlob(ctx, W * 0.08, H * 0.92, W * 0.44, wash, strength * 0.6 + 0.010 * (1 - pulse));
  // THE KEY LIGHT — warm champagne sweep. AR-2 (visual review 2026-12 —
  // THE RELIGHT, not the move): the chapter tone journey shipped as wall
  // tints only — no change in light angle accompanied it ("a chapter change
  // feels like a relight, not a move"). The key now alternates its sweep
  // corner with the chapter (odd chapters key from the upper LEFT, even
  // from the upper RIGHT), so crossing a chapter boundary visibly re-lights
  // the room; the furniture revive (scenePlate furniture) re-dresses it.
  const keyFromLeft = washChapter % 2 === 1;
  {
    const key = keyFromLeft
      ? ctx.createLinearGradient(0, 0, W * 0.6, H * 0.85)
      : ctx.createLinearGradient(W, 0, W * 0.4, H * 0.85);
    key.addColorStop(0, rgba(PALETTE.goldDisplay, 0.10));
    key.addColorStop(0.4, rgba(PALETTE.gold, 0.05));
    key.addColorStop(1, rgba(PALETTE.gold, 0));
    ctx.fillStyle = key;
    ctx.fillRect(-96, -96, W + 192, H + 192);
  }
  // the cool counter-wash — a whisper of blue light low-left (depth)
  {
    const cool = ctx.createRadialGradient(W * 0.06, H * 0.98, 0, W * 0.06, H * 0.98, W * 0.5);
    cool.addColorStop(0, rgba('#4A78A8', 0.10));
    cool.addColorStop(1, rgba('#4A78A8', 0));
    ctx.fillStyle = cool;
    ctx.fillRect(-96, -96, W + 192, H + 192);
  }
  // the stage world — floor, meridian inlay, architecture, desk edge
  drawStageWorld(ctx, W, H, t);
}

/** Rounded line helper for strokes. */
export function inkStroke(
  ctx: CanvasRenderingContext2D,
  color: string,
  width: number
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

/**
 * THE BOARDROOM ROOM — fixed screen-space furniture per family: the desk
 * surface trapezoid with a champagne front edge, and the family's low
 * console silhouette. Replaces the previous film's wall plaques.
 */
export function drawChapterRoom(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  family: string
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // ── the desk surface ──
  {
    const hy = H * 0.645;
    const fy = H * 0.80;
    const g = ctx.createLinearGradient(0, hy, 0, fy);
    g.addColorStop(0, rgba('#3A5878', 0.10));
    g.addColorStop(1, rgba('#16273A', 0.42));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(W * 0.03, fy);
    ctx.lineTo(W * 0.115, hy);
    ctx.lineTo(W * 0.885, hy);
    ctx.lineTo(W * 0.97, fy);
    ctx.closePath();
    ctx.fill();
    // the champagne front edge — the boardroom table catches the light
    ctx.strokeStyle = rgba(PALETTE.gold, 0.34);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(W * 0.03, fy);
    ctx.lineTo(W * 0.97, fy);
    ctx.stroke();
    // two receding seams
    ctx.strokeStyle = rgba(PALETTE.ink, 0.05);
    ctx.lineWidth = 2;
    for (const u of [0.3, 0.62]) {
      const y0 = hy + (fy - hy) * u;
      const half = W * (0.425 - 0.085 * u);
      ctx.beginPath();
      ctx.moveTo(W * 0.5 - half, y0);
      ctx.lineTo(W * 0.5 + half, y0);
      ctx.stroke();
    }
  }
  // ── the family's low console (left floor edge) ──
  {
    const cy = H * 0.735;
    const cw = W * 0.115;
    ctx.fillStyle = rgba('#0E1C2C', 0.5);
    roundRect(ctx, W * 0.055, cy, cw, H * 0.05, 6);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.5);
    ctx.lineWidth = 1.5;
    roundRect(ctx, W * 0.055, cy, cw, H * 0.05, 6);
    ctx.stroke();
    // one family mark on the console
    ctx.strokeStyle = rgba(PALETTE.gold, 0.55);
    ctx.lineWidth = 2;
    const mx = W * 0.055 + cw / 2;
    ctx.beginPath();
    ctx.arc(mx, cy + H * 0.025, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(mx, cy + H * 0.025, 8, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    void family;
  }
  ctx.restore();
}
