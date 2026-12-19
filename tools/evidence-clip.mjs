/**
 * evidence-clip.mjs — render a short motion window of the film to mp4 using
 * the SAME estimated-timing manifest as tools/frame-dump.mjs (the audit's
 * 13.8-min clock), so before/after motion evidence is timestamp-stable.
 * No TTS cache needed; deterministic; no audio.
 *
 *   node tools/evidence-clip.mjs --from 188400 --to 207300 --out clip.mp4
 *   node tools/evidence-clip.mjs --scene host --nth 15 --out clip.mp4
 */
import path from 'node:path';
import fs from 'node:fs';
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCanvas, registerFont } from 'canvas';

const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');

if (!fs.existsSync(path.join(BUILD, 'director.js'))) {
  const files = ['theme', 'easing', 'effects', 'score', 'audio', 'sf2', 'beds', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'collision', 'scene-context', 'scene-props', 'scale-law', 'scenes-suite', 'scenes-audit',
    'analytics', 'script-data', 'timeline', 'director']
    .map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'))
    .filter((f) => fs.existsSync(f));
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop',
    '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}
for (const [f, family, weight] of [
  ['Manrope-400.ttf', 'Manrope', 400], ['Manrope-500.ttf', 'Manrope', 500],
  ['Manrope-600.ttf', 'Manrope', 600], ['Manrope-700.ttf', 'Manrope', 700], ['Manrope-800.ttf', 'Manrope', 800],
  ['PlayfairDisplay-400.ttf', 'Playfair Display', 400], ['PlayfairDisplay-600.ttf', 'Playfair Display', 600],
  ['PlayfairDisplay-700.ttf', 'Playfair Display', 700], ['PlayfairDisplay-800.ttf', 'Playfair Display', 800],
  ['PlayfairDisplay-900.ttf', 'Playfair Display', 900],
]) {
  registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });
}
globalThis.document = { createElement: () => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

const arg = (name, def = undefined) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : def;
};
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
const { drawFrame } = require(path.join(BUILD, 'director.js'));
const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));

function estWords(text) {
  const words = text.split(/\s+/).filter(Boolean);
  const out = [];
  let t = 0;
  for (const w of words) {
    const d = Math.min(650, 180 + w.length * 38);
    out.push({ t: Math.round(t), d: Math.round(d), w });
    t += d + 45;
  }
  return { words: out, durMs: Math.round(t) };
}
const manifest = { lines: {} };
SCRIPT.forEach((chapter, ci) => {
  chapter.beats.forEach((beat, bi) => {
    splitSentences(beat.vo).forEach((text, si) => {
      const { words, durMs } = estWords(text);
      manifest.lines[`${ci}-${bi}-${si}`] = { key: `s-${ci}-${bi}-${si}`, durationMs: durMs, words };
    });
  });
});
const tl = buildTimeline(manifest, 30);
const OPTS = {
  captions: 'karaoke', channelName: 'The Private-Wealth Review',
  nextVideoTitle: 'The 7 Companies That ARE the Market',
  watermark: true, progressBar: true,
};

let fromMs = Number(arg('from', '0'));
let toMs = Number(arg('to', '6000'));
const sceneArg = arg('scene', null);
if (sceneArg) {
  const hits = tl.beats.filter((b) => b.beat.scene.type === sceneArg);
  const b0 = hits[Number(arg('nth', '0'))] ?? hits[0];
  if (!b0) { console.error('no beat for scene ' + sceneArg); process.exit(1); }
  fromMs = Math.max(0, b0.startMs - Number(arg('pad', '600')));
  toMs = Math.min(tl.durationMs, b0.endMs + Number(arg('pad', '600')));
}
const W = Number(arg('w', '1920'));
const H = Number(arg('h', '1080'));
const FPS = 30;
const out = arg('out', 'clip.mp4');
const startFrame = Math.floor(fromMs / 1000 * FPS);
const endFrame = Math.min(tl.totalFrames, Math.ceil(toMs / 1000 * FPS));

const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.imageSmoothingQuality = 'high';

const ff = spawn('ffmpeg', [
  '-y', '-v', 'error',
  '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(FPS),
  '-i', '-',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart', out,
], { stdio: ['pipe', 'inherit', 'inherit'] });

const t0 = Date.now();
let drawn = 0;
for (let f = startFrame; f < endFrame; f++) {
  drawFrame(ctx, tl, (f / FPS) * 1000, OPTS);
  let buf = canvas.toBuffer('raw');
  const px = buf.length / 4;
  const rgb = Buffer.allocUnsafe(px * 3);
  for (let i = 0; i < px; i++) {
    rgb[i * 3] = buf[i * 4 + 2];
    rgb[i * 3 + 1] = buf[i * 4 + 1];
    rgb[i * 3 + 2] = buf[i * 4];
  }
  ff.stdin.write(rgb);
  if (ff.stdin.writableNeedDrain) await new Promise((res) => ff.stdin.once('drain', res));
  drawn++;
}
await new Promise((res) => ff.stdin.end(res));
await new Promise((res) => ff.on('close', res));
console.log(`clip ✓ ${out} (${drawn} frames, ${((Date.now() - t0) / 1000).toFixed(1)}s) — timeline ${(tl.durationMs / 60000).toFixed(1)} min`);
