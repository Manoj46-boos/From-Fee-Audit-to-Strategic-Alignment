/**
 * hand-probe.mjs — which handGlyph branch fires at hero scale? Renders one
 * figure (idle pose, rig 2.6) with instrumented handGlyph logging, and dumps
 * the hand crop.
 */
import path from 'node:path';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCanvas, registerFont } from 'canvas';

const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');
globalThis.document = { createElement: () => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

const { drawStickmanV2 } = require(path.join(BUILD, 'stickman-v2.js'));
const Stickman = require(path.join(BUILD, 'stickman.js'));

const W = 800, H = 900;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#20303C';
ctx.fillRect(0, 0, W, H);

// instrument: log every handGlyph mode selection at rig >= 1.4
const orig = console.log;
const pose = Stickman.poseAt(1200, { gesture: 'idle', speaking: false, seed: 21 });
orig('pose.rHand =', pose.rHand, '| pose.lHand =', pose.lHand);

drawStickmanV2(ctx, 400, 780, 2.6, 1200, { pose, look: 0.1, subject: true, hostBody: true }, 21);
fs.writeFileSync('/tmp/render/hand-probe.png', canvas.toBuffer('image/png'));
console.log('saved /tmp/render/hand-probe.png');
