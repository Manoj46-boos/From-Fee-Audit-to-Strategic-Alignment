/**
 * probe-p2-bend.mjs — THE CONTROLLED BEND MATRIX (v2, one canvas per cell).
 * One figure ('pointR' pose), one left-pointing target per column (above / at /
 * below the rig's shoulder line), bend -1 vs bend +1. Everything else
 * identical. 6 cells → tools compose them side by side.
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

const T = 4200;
const CX = 620, GY = 430, SCALE = 1.7;
const shoulderSceneY = GY - 150 * SCALE;
const TIERS = [['above', 120], ['at', 250], ['below', 380]];  // target top y

const CELL_W = 780, CELL_H = 520;
const bends = [-1, 1];

for (const bend of bends) {
  for (const [tname, ty] of TIERS) {
    const canvas = createCanvas(CELL_W, CELL_H);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#8d9089';
    ctx.fillRect(0, 0, CELL_W, CELL_H);
    // the target rect (left of the figure)
    const tx = 70, tw = 360, th = 70;
    ctx.strokeStyle = '#22404f'; ctx.lineWidth = 3;
    ctx.strokeRect(tx, ty, tw, th);
    ctx.fillStyle = '#122c38';
    ctx.font = '700 22px Manrope';
    ctx.fillText(`target ${tname} shoulder — bend ${bend > 0 ? '+1' : '-1'}`, tx, ty - 12);
    // the rig's shoulder line
    ctx.strokeStyle = 'rgba(18,44,56,0.5)'; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(tx, shoulderSceneY); ctx.lineTo(CX + 120, shoulderSceneY); ctx.stroke();
    ctx.setLineDash([]);
    const pose = Stickman.poseAt(T, { gesture: 'pointR', speaking: false, seed: 9 });
    drawStickmanV2(ctx, CX, GY, SCALE, T, {
      pose,
      look: -0.85,
      subject: true,
      pointAt: { x: tx, y: ty, w: tw, h: th, hand: 'point', strength: 1, bend },
    }, 9);
    fs.writeFileSync(`/tmp/render/p2cell-b${bend}-${tname}.png`, canvas.toBuffer('image/png'));
    console.log(`cell bend ${bend} ${tname} saved`);
  }
}
