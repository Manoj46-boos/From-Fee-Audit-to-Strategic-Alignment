/**
 * probe-p2-cameo-bend.mjs — is presenterCameo's bend INERT for the visible arm?
 * Its pose is 'pointL' (the LEFT arm extends toward a left target); the pointAt
 * solve drives the RIGHT arm (rAU/rAL). If bend ±1 renders byte-identical, the
 * visible arm is the pose arm and the solve is occluded — the bend value on
 * presenterCameo cannot be the reason its left point reads well.
 */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCanvas, registerFont } from 'canvas';

const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');

for (const [f, family, weight] of [
  ['Manrope-400.ttf', 'Manrope', 400], ['Manrope-700.ttf', 'Manrope', 700],
]) registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });
globalThis.document = { createElement: () => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

const { Stickman } = require(path.join(BUILD, 'stickman.js'));
const { drawStickmanV2 } = require(path.join(BUILD, 'stickman-v2.js'));

const T = 4200, CX = 620, GY = 430, SCALE = 1.7;
const tx = 70, tw = 360, th = 70, ty = 250;

for (const bend of [-1, 1]) {
  const canvas = createCanvas(780, 520);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#8d9089';
  ctx.fillRect(0, 0, 780, 520);
  ctx.strokeStyle = '#22404f'; ctx.lineWidth = 3;
  ctx.strokeRect(tx, ty, tw, th);
  const pose = Stickman.poseAt(T, { gesture: 'pointL', speaking: false, seed: 7 });
  drawStickmanV2(ctx, CX, GY, SCALE, T, {
    pose,
    look: -0.85,
    subject: true,
    pointAt: { x: tx, y: ty, w: tw, h: th, hand: 'point', strength: 1, bend },
  }, 7);
  const p = `/tmp/render/p2cameo-b${bend}.png`;
  fs.writeFileSync(p, canvas.toBuffer('image/png'));
  console.log('saved', p);
}
const a = fs.readFileSync('/tmp/render/p2cameo-b-1.png');
const b = fs.readFileSync('/tmp/render/p2cameo-b1.png');
console.log(a.equals(b) ? 'IDENTICAL — the bend is INERT for the pointL pose (visible arm = pose arm)' : 'DIFFER — the solved arm is visible at this pose');
