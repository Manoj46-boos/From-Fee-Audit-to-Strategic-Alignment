/**
 * stage.ts — THE BOARDROOM STAGE. Every scene in the Suite inherits this
 * three-plane world (called from paintBg), rebuilt for the dark identity:
 *
 *   1. THE FLOOR PLANE — the room's floor deepens below the horizon, and a
 *      MERIDIAN INLAY is set into it: fine champagne perspective lines
 *      converging on the vanishing point plus one elliptical inlay ring —
 *      the brand's globe motif literally set into the floor. The presenter
 *      stands ON a ground; the frame gains its deepest depth cue.
 *   2. THE ARCHITECTURE BAND — tall window mullions in the upper field
 *      bleeding cool moonlight between them (the Suite's rooms have windows
 *      on the night city). Tuned per family: host 4, data 3, statement 2.
 *   3. THE DESK EDGE — a soft foreground rail at the frame's foot.
 *
 * Value discipline: every alpha sits at 3-14% — the architecture is
 * structure, never a competing mass. Scrub-safe: pure functions of
 * (W, H, t) and a family-seeded hash.
 */

import { rgba, PALETTE, mixHex, getWashChapter } from './theme';
import { hash01 } from './easing';
import { frameContext, type FrameFamily } from './composition';

/** BP-3 (visual review 2026-12 — THE FLOOR REACTS): the meridian inlay was
 *  identical static wallpaper in every chapter — the designed asset never
 *  dimmed, swept or took the chapter's tone. The inlay gold now mixes the
 *  wash chapter's own accent (jade in up-chapters, garnet in down, steel in
 *  steel), so the color journey reaches the FLOOR — and the U2 guest pass
 *  supplies the motion (its 4.8s inlay pulse rides the same lines). */
function inlayGold(): string {
  const ch = getWashChapter();
  const accent = ch % 3 === 1 ? PALETTE.up : ch % 3 === 2 ? PALETTE.down : PALETTE.gold;
  return mixHex(PALETTE.gold, accent, 0.34);
}

const STAGE_TABLE: Record<FrameFamily, {
  horizonY: number;
  mullions: number;
  mullionAlpha: number;
  floorAlpha: number;
  floorLines: number;
}> = {
  host:      { horizonY: 0.70, mullions: 4, mullionAlpha: 0.30, floorAlpha: 0.30, floorLines: 4 },
  data:      { horizonY: 0.72, mullions: 3, mullionAlpha: 0.26, floorAlpha: 0.26, floorLines: 3 },
  statement: { horizonY: 0.74, mullions: 2, mullionAlpha: 0.24, floorAlpha: 0.27, floorLines: 3 },
};

const STAGE_SCENE_OVERRIDES: Record<string, Partial<{ floorLines: number; floorAlpha: number; horizonY: number }>> = {
  aiDatacenter: { floorLines: 0, floorAlpha: 0.05 },
  gasPump: { floorLines: 0 },
  ledgerBuild: { floorLines: 2, floorAlpha: 0.08 },
  fourDoors: { floorLines: 0, floorAlpha: 0.06 },
};

export function drawStageWorld(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number
): void {
  const family = frameContext().family;
  const sceneType = frameContext().sceneType;
  const ov = STAGE_SCENE_OVERRIDES[sceneType] ?? {};
  const base = STAGE_TABLE[family];
  const st = {
    horizonY: ov.horizonY ?? base.horizonY,
    mullions: base.mullions,
    mullionAlpha: base.mullionAlpha,
    floorAlpha: ov.floorAlpha ?? base.floorAlpha,
    floorLines: ov.floorLines ?? base.floorLines,
  };
  const horizonY = H * st.horizonY;
  const deep = PALETTE.shadow;
  const moon = '#6FA0D8';

  // ── 1. THE FLOOR PLANE ────────────────────────────────────────────────
  let g = ctx.createLinearGradient(0, horizonY - H * 0.02, 0, H);
  g.addColorStop(0, rgba(deep, 0));
  g.addColorStop(0.28, rgba(deep, st.floorAlpha * 0.55));
  g.addColorStop(1, rgba(deep, st.floorAlpha));
  ctx.fillStyle = g;
  ctx.fillRect(0, horizonY - H * 0.02, W, H - horizonY + H * 0.02);
  // the horizon band — a soft crest with a whisper of city-glow above it
  g = ctx.createLinearGradient(0, horizonY - H * 0.016, 0, horizonY + H * 0.004);
  g.addColorStop(0, rgba(deep, 0));
  g.addColorStop(0.6, rgba(deep, st.floorAlpha * 1.7));
  g.addColorStop(1, rgba(deep, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, horizonY - H * 0.016, W, H * 0.02);
  // THE MERIDIAN INLAY — champagne perspective lines converging to the VP
  // (BP-3: the lines carry the chapter's own accent tint)
  const vpx = W * 0.5;
  const vpy = horizonY;
  const inlayCol = inlayGold();
  ctx.strokeStyle = rgba(inlayCol, st.floorAlpha * 0.75);
  ctx.lineWidth = Math.max(3, W * 0.0022);
  for (let i = 0; i < st.floorLines; i++) {
    const spread = 0.28 + hash01(i * 7.3 + 11) * 0.9;
    const footX = W * (0.06 + spread * 0.88);
    ctx.beginPath();
    ctx.moveTo(vpx + (footX - vpx) * 0.18, vpy + H * 0.008);
    ctx.lineTo(footX, H);
    ctx.stroke();
  }
  // the inlay ring — a wide ellipse set into the floor, slow shimmer
  {
    const ringY = horizonY + (H - horizonY) * 0.52;
    const rx = W * 0.22;
    const ry = (H - horizonY) * 0.16;
    const shimmer = 0.5 + 0.5 * Math.sin(t / 5200);
    ctx.strokeStyle = rgba(inlayCol, 0.10 + shimmer * 0.06);
    ctx.lineWidth = Math.max(3, W * 0.002);
    ctx.beginPath();
    ctx.ellipse(vpx, ringY, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rgba(inlayCol, 0.06 + shimmer * 0.04);
    ctx.beginPath();
    ctx.ellipse(vpx, ringY, rx * 0.62, ry * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    // the meridian — one vertical ellipse arc through the ring (the globe)
    ctx.beginPath();
    ctx.ellipse(vpx, ringY, rx * 0.34, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ── 2. THE ARCHITECTURE BAND — moonlit mullions ───────────────────────
  const bandTop = H * 0.10;
  const bandBottom = horizonY - H * 0.03;
  for (let i = 0; i < st.mullions; i++) {
    const u = hash01(i * 13.7 + 3);
    const wBand = W * (0.05 + hash01(i * 5.1 + 29) * 0.035);
    const x = W * (0.10 + u * 0.80) - wBand / 2;
    const a = st.mullionAlpha * (0.75 + hash01(i * 3.3) * 0.5);
    const breathe = Math.sin(t / 7000 + i * 2.1) * 0.03;
    // the window glass — cool moonlight falling between the mullions
    g = ctx.createLinearGradient(0, bandTop, 0, bandBottom);
    g.addColorStop(0, rgba(moon, 0));
    g.addColorStop(0.35, rgba(moon, Math.max(0, a * 0.5 + breathe)));
    g.addColorStop(0.85, rgba(moon, a * 0.22));
    g.addColorStop(1, rgba(moon, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, bandTop, wBand, bandBottom - bandTop);
    // the mullion frame — two champagne hairlines on the band's edges
    ctx.strokeStyle = rgba(PALETTE.gold, 0.10 + breathe * 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, bandTop);
    ctx.lineTo(x, bandBottom);
    ctx.moveTo(x + wBand, bandTop);
    ctx.lineTo(x + wBand, bandBottom);
    ctx.stroke();
  }

  // ── 3. THE DESK EDGE ──────────────────────────────────────────────────
  g = ctx.createLinearGradient(0, H - H * 0.075, 0, H);
  g.addColorStop(0, rgba(mixHex(deep, '#000000', 0.4), 0));
  g.addColorStop(1, rgba(deep, st.floorAlpha * 1.5));
  ctx.fillStyle = g;
  ctx.fillRect(0, H - H * 0.075, W, H * 0.075);
}
