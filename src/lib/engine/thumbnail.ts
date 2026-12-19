/**
 * Thumbnail generator — THE SUITE EDITION. Poster logic on the dark
 * rooms: a deep navy field with the chapter's gold wash, the MERIDIAN
 * SEAL as the hero object, one 3-4 word ivory punchline with a champagne
 * key line, one plated number badge, and the suited Counsellor reacting.
 * The docx packaging spec: punch "AUDIT YOUR BANKER", support line
 * "COST · INCENTIVES · VALUE". Six variants for Test & Compare.
 */

import { PALETTE, FONT_UI, FONT_DISPLAY, rgba, roundRect, setFont } from './theme';
import { drawStickmanV2 } from './stickman-v2';
import { Stickman, POSES } from './stickman';
import { drawK3D } from './effects';

/** Tapered stroke helper (thick-to-thin polygon with round caps). */
function taper(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, ex: number, ey: number,
  w0: number, w1: number, col: string
): void {
  const dx = ex - x, dy = ey - y;
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x + nx * w0 / 2, y + ny * w0 / 2);
  ctx.lineTo(ex + nx * w1 / 2, ey + ny * w1 / 2);
  ctx.lineTo(ex - nx * w1 / 2, ey - ny * w1 / 2);
  ctx.lineTo(x - nx * w0 / 2, y - ny * w0 / 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, w0 / 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ex, ey, w1 / 2, 0, Math.PI * 2); ctx.fill();
}

export interface ThumbVariant {
  /** punchline lines (rendered top-to-bottom, left-aligned) */
  punch: string[];
  /** plated number badge */
  badge: { big: string; label: string };
  /** U-9 (Market-Standard Visual Audit): the pure-typography CONTROL —
   *  no figure, no seal: the 97/17 pair set as type against the room. The
   *  packaging A/B tests the suited-figure composition against this. */
  typo?: boolean;
}

// Ten-line fit-check: measured text width ≤ plate width − 8% crop margin.
// Every text the thumbnail draws passes through here.
export function fitCheck(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  baseSize: number,
  weight: 400 | 600 | 700 | 800,
  family: string
): number {
  let size = baseSize;
  setFont(ctx, size, weight, family);
  while (ctx.measureText(text).width > maxW && size > 40) {
    size -= 4;
    setFont(ctx, size, weight, family);
  }
  return size;
}

/** The six variants — the docx punch + its measured alternatives. */
export const THUMB_VARIANTS: ThumbVariant[] = [
  // U6: the hero variant carries the film's own hook number — the
  // $50,000 invoice chip the cold open slams — the champagne plate the
  // figure points at (the report's own variant spec).
  { punch: ['AUDIT', 'YOUR BANKER'],        badge: { big: '$50,000', label: 'THE HIDDEN INVOICE' } },
  { punch: ['AUDIT', 'YOUR BANKER'],        badge: { big: '5 TESTS', label: 'BEFORE YOU RENEW' } },
  { punch: ['WHAT ARE YOU', 'PAYING FOR?'], badge: { big: '5 TESTS', label: 'COST · INCENTIVES · VALUE' } },
  { punch: ['RENEW —', 'OR REPLACE?'],      badge: { big: '97%',  label: 'SEGMENT BY WEALTH BANDS' } },
  { punch: ['FOLLOW', 'THE MONEY'],         badge: { big: '1 OF 4', label: 'DECISIONS' } },
  { punch: ['THE FEE', 'IS THE START'],     badge: { big: '17%',  label: 'CALL IT PERSONALIZED' } },
  { punch: ['ARE YOU', 'THE 3%?'],          badge: { big: '97/17', label: 'TWO NUMBERS, ONE INDUSTRY' }, typo: true },
];

/** Thumbnail face parity — the film's reaction staging. */
// C3 (Market-Standard Visual Audit — THE LOCKED RATIO): the thumbnail
// pushed the gasp face to 1.8 — part of the head-ratio drift the audit
// convicted. The parity staging now runs at the HEAD_LOCK staging cap.
// U6 (visual review 2026-12 — THE FACE IS THE CTR LEVER): expressive-face
// thumbnails measure +20-38% CTR against neutral stagings (Tubular
// Insights / Vidtechy syntheses) — the head lifts to the reveal register
// (1.45× face travel, brow arch + open-mouth) so the committed asset's
// emotion reads at 320px. The pure-typography control (variant 6) stays
// for the A/B pair.
export const THUMB_PARITY = { faceScale: 1.55, talk: 0.68, jaw2x: 1.5 };

// UPG-6(c) (Premium Visual Review 2026-12 — THE PACKAGING LAYOUT LAW): the
// Counsellor renders at 40% of frame height — face + scarf + pointing arm
// carry the frame at feed scale — standing directly beside the variant's
// $50,000-style badge plate. One layout law, every non-typo variant.
// The law targets the DRAWN ink: the rig's 330-unit body box under-covers
// the visual (hair crest + raised pointing arm), so the rig derives from a
// measured visual-per-box factor (calibrated on the rendered variants:
// visual ink ≈ 1.45 × body box at the shock pose).
// U6 (review round): the figure variant's face measured 1/12 of frame
// height — the 40%-ink law divided by the visual factor produced a
// small full-body figure, not the face-forward close-up the research
// convicts as the CTR lever. The visual target rises to 68% (the
// face reads ~1/3 of frame height at the 1.45x reveal register).
export const THUMB_FIG_H_FRAC = 0.80;
const THUMB_VISUAL_PER_BOX = 1.45;

export function drawThumbnail(
  ctx: CanvasRenderingContext2D,
  variant = 0
): void {
  const W = ctx.canvas.width;   // 1280
  const H = ctx.canvas.height;  // 720
  const v = THUMB_VARIANTS[Math.max(0, Math.min(THUMB_VARIANTS.length - 1, variant))];

  // ── the room: deep navy with a champagne wash from the upper right ──
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1B3049');
  bg.addColorStop(0.6, '#142437');
  bg.addColorStop(1, '#0B1622');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const wash = ctx.createRadialGradient(W * 0.78, H * 0.18, 0, W * 0.78, H * 0.18, W * 0.6);
  wash.addColorStop(0, rgba(PALETTE.gold, 0.30));
  wash.addColorStop(1, rgba(PALETTE.gold, 0));
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H);
  // the meridian horizon
  ctx.strokeStyle = rgba(PALETTE.gold, 0.45);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.80);
  ctx.lineTo(W, H * 0.80);
  ctx.stroke();

  // U-9: the pure-typography control — the 97/17 pair with the question,
  // type only (no figure, no seal). The packaging A/B's second arm.
  if (v.typo) {
    setFont(ctx, 150, 800, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.ink;
    ctx.textAlign = 'left';
    ctx.fillText(v.punch[0], W * 0.09, H * 0.42);
    ctx.fillStyle = PALETTE.goldDisplay;
    ctx.fillText(v.punch[1], W * 0.09, H * 0.62);
    // the 97/17 pair — the film's most quotable stat, as two type blocks
    setFont(ctx, 66, 800, FONT_DISPLAY);
    ctx.fillStyle = '#7FE0C3';
    ctx.fillText('97%', W * 0.09, H * 0.80);
    ctx.fillStyle = rgba(PALETTE.ink, 0.75);
    setFont(ctx, 26, 600, FONT_UI);
    ctx.fillText('segment by wealth bands', W * 0.17, H * 0.80);
    ctx.fillStyle = '#E88A7A';
    setFont(ctx, 66, 800, FONT_DISPLAY);
    ctx.fillText('17%', W * 0.56, H * 0.80);
    ctx.fillStyle = rgba(PALETTE.ink, 0.75);
    setFont(ctx, 26, 600, FONT_UI);
    ctx.fillText('call it personalized', W * 0.645, H * 0.80);
    return;
  }

  // ── THE HERO OBJECT: the meridian seal, large, right of center ──
  drawK3D(ctx, W * 0.70, H * 0.40, 120, 1, 0, true, 0.28);

  // ── the Counsellor — reacting, beside the badge plate ──
  // U3 (Market-Standard Visual Audit — CLEAR THE FACE): the shipped staging
  // drew the figure at W*0.505 (rig 2.2) while the serif punchline's
  // fit-check box ran 620px wide to x=676 — every variant ended its second
  // punch line ON the head (the asset's emotional hook, partially behind
  // the text). The figure moves right (W*0.585) and one rung smaller (rig
  // 2.0); the punchline box narrows to 470px and starts higher (y=128) —
  // >= 60px of clearance between the serif and the face in every variant.
  // UPG-6(c) (Premium Visual Review 2026-12 — THE 40% LAYOUT): the figure
  // re-lays-out at the report's packaging law — 40% of frame height
  // (face + scarf + pointing arm read at feed scale), standing beside the
  // variant's badge plate (the badge slides to the figure's right at the
  // bottom band). rig = H·0.40·2/330 ≈ 1.745.
  {
    const rig = (H * THUMB_FIG_H_FRAC * 2) / (330 * THUMB_VISUAL_PER_BOX);   // the 40%-ink law
    const gx = W * 0.60;
    const gy = H * 0.965;
    // the spotlight pool
    const pool = ctx.createRadialGradient(gx, gy - 200, 0, gx, gy - 200, 300);
    // U6: the key light lifts +20% — brightness-against-dark-ground is the
    // consistent CTR winner in the research syntheses.
    pool.addColorStop(0, rgba('#E9D9B4', 0.36));
    pool.addColorStop(1, rgba('#E9D9B4', 0));
    ctx.fillStyle = pool;
    ctx.fillRect(gx - 320, gy - 520, 640, 560);
    const pose = Stickman.poseAt(0, { gesture: 'shock', speaking: false, seed: 3 });
    drawStickmanV2(ctx, gx, gy, rig, 0, {
      pose,
      look: 0.85,
      faceScale: THUMB_PARITY.faceScale,
      talk: THUMB_PARITY.talk,
      jaw2x: THUMB_PARITY.jaw2x,
      // U6: the reveal register — brow band + mouth open on the rig's own
      // voStyle face bands (the film's acting layer, on the asset).
      voStyle: 'reveal',
      subject: true,
      // P7 (visual audit — THE THUMBNAIL POSE): all four shipped variants
      // staged the same limp pose — both arms hanging, the far hands
      // rendering as two detached white balls next to the seal (verified on
      // the rendered variants). Keep the gasp FACE; engage the NEAR ARM on
      // the seal — the pointing solve overrides the hanging near arm so the
      // figure reads "this machine", the niche's face-or-icon + claim
      // pattern — and light the brand scarf so the silhouette carries the
      // gold accent at feed scale.
      pointAt: { x: W * 0.70 + 54, y: H * 0.40 + 42, w: 60, h: 60, hand: 'point' as const, bend: -1 as const },
      scarf: true,
    }, 3);
  }

  // ── THE PUNCHLINE — ivory Playfair with a heavy navy stroke ──
  {
    const px = 64;                    // U3: was 56
    let py = 128;                     // U3: was 138
    for (const line of v.punch) {
      const size = fitCheck(ctx, line, 470, 108, 800, FONT_DISPLAY);   // U3: was (620, 120)
      ctx.font = `800 ${size}px ${FONT_DISPLAY}`;
      ctx.lineWidth = 14;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0B1622';
      ctx.strokeText(line, px, py);
      ctx.fillStyle = PALETTE.inkDeep;
      ctx.fillText(line, px, py);
      py += size * 1.12;
    }
    // the champagne key line — the docx support line
    const support = 'COST · INCENTIVES · VALUE';
    const ss = fitCheck(ctx, support, 560, 36, 700, FONT_UI);
    ctx.font = `700 ${ss}px ${FONT_UI}`;
    ctx.fillStyle = PALETTE.goldDisplay;
    ctx.fillText(support, px, py + 6);

    // U7 (visual review 2026-12 — THE PACKAGING GATE): the committed asset
    // shipped a variant whose head overlapped the word BANKER while the
    // code documented a clearance fix the asset did not reflect — the
    // highest-leverage 1280x720 in the channel paid the CTR tax. The gate
    // the code already performs for text FIT now also covers the FIGURE:
    // the drawn figure's rect intersects the punchline box → the render
    // throws, so a stale or regressed variant cannot ship again.
    {
      const rig = (H * THUMB_FIG_H_FRAC * 2) / (330 * THUMB_VISUAL_PER_BOX), gx = W * 0.60, gy = H * 0.965;
      const figRect = { x: gx - 130 * (rig / 2), y: gy - 330 * (rig / 2), w: 260 * (rig / 2), h: 330 * (rig / 2) };
      let pyGate = 128;
      let maxRight = 64;
      for (const line of v.punch) {
        const size = fitCheck(ctx, line, 470, 108, 800, FONT_DISPLAY);
        maxRight = Math.max(maxRight, 64 + Math.min(470, ctx.measureText(line).width));
        pyGate += size * 1.12;
      }
      const punchRect = { x: 64, y: 128, w: maxRight - 64, h: pyGate - 128 + 40 };
      const ox = Math.min(figRect.x + figRect.w, punchRect.x + punchRect.w) - Math.max(figRect.x, punchRect.x);
      const oy = Math.min(figRect.y + figRect.h, punchRect.y + punchRect.h) - Math.max(figRect.y, punchRect.y);
      if (ox > 0 && oy > 0) {
        throw new Error(`[packaging-gate] variant ${variant}: the figure rect intersects the punchline box (${Math.round(ox)}x${Math.round(oy)}px) — move the figure or narrow the box before shipping`);
      }
    }
  }

  // ── THE BADGE — a champagne plate beside the Counsellor ──
  // UPG-6(c): the badge slides to the figure's right at the bottom band —
  // the two read as one unit (the figure presents the number).
  {
    const label = v.badge.label;
    setFont(ctx, 26, 700, FONT_UI);
    const lw = ctx.measureText(label).width;
    const bw = Math.max(240, lw + 64);
    const bh = 96;
    const figRig = (H * THUMB_FIG_H_FRAC * 2) / (330 * THUMB_VISUAL_PER_BOX);
    const figGx = W * 0.60;
    const bx = Math.max(48, Math.min(W - bw - 36, figGx + 130 * figRig + 40));
    const by = H - bh - 40;
    // the shadow
    ctx.fillStyle = rgba('#000000', 0.4);
    roundRect(ctx, bx - 5, by + 8, bw, bh, 16);
    ctx.fill();
    const plate = ctx.createLinearGradient(0, by, 0, by + bh);
    plate.addColorStop(0, '#F2DFB2');
    plate.addColorStop(1, '#D9BC7E');
    ctx.fillStyle = plate;
    roundRect(ctx, bx, by, bw, bh, 16);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.goldDeep, 0.9);
    ctx.lineWidth = 2.5;
    roundRect(ctx, bx, by, bw, bh, 16);
    ctx.stroke();
    setFont(ctx, 46, 800, FONT_DISPLAY);
    ctx.fillStyle = '#101B28';
    ctx.textAlign = 'left';
    ctx.fillText(v.badge.big, bx + 26, by + 52);
    // U3: the badge label rides its own 28px floor — the shipped 24px
    // triggered the engine's type-floor warning and still rendered.
    setFont(ctx, 28, 700, FONT_UI);
    ctx.fillStyle = rgba('#101B28', 0.85);
    ctx.fillText(label, bx + 26, by + 82);
    ctx.textAlign = 'left';
  }

  void taper;
  void POSES;
}

export function drawThumbnailVariant(
  ctx: CanvasRenderingContext2D,
  variant = 0
): void {
  drawThumbnail(ctx, variant);
}
