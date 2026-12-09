/**
 * Perch-contact fix verification — renders the repo's current perch staging
 * vs the upgraded contact staging and measures seat-contact pixels.
 * (No visual read needed: numeric pixel checks.)
 */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { createCanvas, registerFont } from 'canvas';

const REPO = '/home/z/my-project/work/From-Fee-Audit-to-Strategic-Alignment';
const BUILD = path.join(REPO, '.render-check-build');
const require = createRequire(import.meta.url);

for (const [f, family, weight] of [
  ['Manrope-400.ttf', 'Manrope', 400], ['Manrope-700.ttf', 'Manrope', 700],
  ['PlayfairDisplay-700.ttf', 'Playfair Display', 700],
]) registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });
globalThis.document = { createElement: () => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

const { POSES, Stickman, blendPose } = require(path.join(BUILD, 'stickman.js'));
const { drawStickmanV2 } = require(path.join(BUILD, 'stickman-v2.js'));
const { PALETTE, rgba, roundRect, mixHex } = require(path.join(BUILD, 'theme.js'));
const { armIk } = require(path.join(BUILD, 'stickman-v2.js'));

const W = 1920, H = 1080;
const SCALE = 2.6;            // the perch presenting scale
const GROUND = 830;           // stage ground line used by host scenes
const HIPX = 640;             // the sitter's mark

function paintRoom(ctx) {
  ctx.fillStyle = '#1E3A46';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(14,26,38,0.55)';
  ctx.fillRect(0, GROUND, W, H - GROUND);
}

/** CURRENT staging — plinth top at ground − 46·scale; sitBack rootY 50. */
function drawCurrent(ctx) {
  paintRoom(ctx);
  const top = GROUND - 46 * SCALE;
  ctx.fillStyle = mixHex(PALETTE.card, '#2A4763', 0.35);
  roundRect(ctx, HIPX - 170, top, 340, GROUND + 18 - top, 12);
  ctx.fill();
  ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.8);
  ctx.lineWidth = 1.5;
  roundRect(ctx, HIPX - 170, top, 340, GROUND + 18 - top, 12);
  ctx.stroke();
  drawStickmanV2(ctx, HIPX, GROUND, SCALE, 1200, { pose: POSES.sitBack, look: 0.4, hostBody: false });
}

/**
 * UPGRADED staging — the seat line is computed FROM the pose's hip
 * (rootY), the sitter is drawn with a hip-contact thigh mass, and the
 * shins plant in FRONT of the seat. Contract: seat top == hip Y + 4·scale.
 */
function drawFixed(ctx) {
  paintRoom(ctx);
  const pose = POSES.sitBack;
  const hipY = GROUND - pose.rootY * SCALE;       // the drawn hip joint line
  const seatTop = hipY + 4 * SCALE;               // the seat sits JUST under the hip
  const seatFront = HIPX - 150 * SCALE * 0.0 + 24 * SCALE; // seat edge ahead of the hip
  const seatBack = HIPX - 170 * SCALE * 0.55;
  // plinth
  ctx.fillStyle = mixHex(PALETTE.card, '#2A4763', 0.35);
  roundRect(ctx, seatBack, seatTop, 340, GROUND + 18 - seatTop, 12);
  ctx.fill();
  ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.8);
  ctx.lineWidth = 1.5;
  roundRect(ctx, seatBack, seatTop, 340, GROUND + 18 - seatTop, 12);
  ctx.stroke();
  ctx.fillStyle = rgba(PALETTE.gold, 0.55);
  roundRect(ctx, seatBack + 20, seatTop + 8, 300, 4, 2);
  ctx.fill();
  // the figure: sitBack, then a THIGH MASS drawn before the near leg pass
  // (split draw: 'far' behind, thighs, then 'rest').
  drawStickmanV2(ctx, HIPX, GROUND, SCALE, 1200, { pose, look: 0.4, hostBody: false, phase: 'far' });
  // thigh wedges — suit cloth, from the hip to the knee at the seat edge
  const thighY = hipY + 6 * SCALE;
  const kneeX = HIPX + 20 * SCALE;
  for (const side of [-1, 1]) {
    const yOff = side * 9 * SCALE;
    ctx.fillStyle = side === 1 ? '#16273C' : '#111B2A';
    ctx.beginPath();
    ctx.moveTo(HIPX - 10 * SCALE, thighY - 12 * SCALE + yOff * 0.4);
    ctx.quadraticCurveTo((HIPX + kneeX) / 2, thighY - 14 * SCALE + yOff, kneeX, thighY - 6 * SCALE + yOff);
    ctx.lineTo(kneeX, thighY + 10 * SCALE + yOff);
    ctx.quadraticCurveTo((HIPX + kneeX) / 2, thighY + 16 * SCALE + yOff, HIPX - 10 * SCALE, thighY + 12 * SCALE + yOff);
    ctx.closePath();
    ctx.fill();
  }
  // shin re-plant: legs angle forward of the seat edge (pose override)
  const planted = { ...pose, lLU: 62, lLL: -18, rLU: 78, rLL: -8 };
  drawStickmanV2(ctx, HIPX, GROUND, SCALE, 1200, { pose: planted, look: 0.4, hostBody: false, phase: 'rest' });
}

// render both and measure: 1) hip band vs seat-top gap, 2) suit-vs-seat overlap
const c1 = createCanvas(W, H); drawCurrent(c1.getContext('2d'));
const c2 = createCanvas(W, H); drawFixed(c2.getContext('2d'));

function measure(canvas, label, scanX) {
  const ctx = canvas.getContext('2d');
  const pose = POSES.sitBack;
  const hipY = Math.round(GROUND - pose.rootY * SCALE);
  // scan a plinth-only column (clear of the sitter) for the plinth's top edge
  const img = ctx.getImageData(scanX, hipY - 160, 4, 300);
  let seatTopFound = -1;
  for (let y = 0; y < 300; y++) {
    const i = y * 4 * 4;
    const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
    const isRoom = b > 120 && g > 90;            // the room wash is lighter
    const isFloor = b > 60 && b < 110 && r < 40; // the darkened floor band
    if (!isRoom && !isFloor && b > 45) { seatTopFound = hipY - 160 + y; break; }
  }
  console.log(`${label}: hipY=${hipY} plinthTop=${seatTopFound} hipVsSeat=${seatTopFound - hipY}px`);
}
measure(c1, 'CURRENT', HIPX - 140);
measure(c2, 'FIXED  ', HIPX - 80);
fs.mkdirSync('/home/z/my-project/work/fix', { recursive: true });
fs.writeFileSync('/home/z/my-project/work/fix/perch_current.png', c1.toBuffer('image/png'));
fs.writeFileSync('/home/z/my-project/work/fix/perch_fixed.png', c2.toBuffer('image/png'));
console.log('rendered before/after to work/fix/');
