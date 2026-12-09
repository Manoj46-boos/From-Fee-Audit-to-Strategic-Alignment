/**
 * Clip renderer + motion analysis — renders selected windows of the film
 * from the repo engine (estimated word timings), then computes per-frame
 * pixel-diff metrics to judge motion quality objectively.
 *
 * Usage: node render-motion-clips.tmp.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createCanvas, registerFont } from 'canvas';

const REPO = '/home/z/my-project/work/From-Fee-Audit-to-Strategic-Alignment';
const BUILD = path.join(REPO, '.render-check-build');
const OUTDIR = '/home/z/my-project/work/clips';
const require = createRequire(import.meta.url);
fs.mkdirSync(OUTDIR, { recursive: true });

for (const [f, family, weight] of [
  ['Manrope-400.ttf', 'Manrope', 400], ['Manrope-500.ttf', 'Manrope', 500],
  ['Manrope-600.ttf', 'Manrope', 600], ['Manrope-700.ttf', 'Manrope', 700],
  ['Manrope-800.ttf', 'Manrope', 800],
  ['PlayfairDisplay-400.ttf', 'Playfair Display', 400],
  ['PlayfairDisplay-600.ttf', 'Playfair Display', 600],
  ['PlayfairDisplay-700.ttf', 'Playfair Display', 700],
  ['PlayfairDisplay-800.ttf', 'Playfair Display', 800],
  ['PlayfairDisplay-900.ttf', 'Playfair Display', 900],
]) registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });
globalThis.document = { createElement: () => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
const { drawFrame } = require(path.join(BUILD, 'director.js'));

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

const W = 1280, H = 720; // half-res for motion analysis speed
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.imageSmoothingQuality = 'high';

const CLIPS = [
  { name: 'walkin_c2open', from: 103500, to: 117500 },   // walk-in + satchel + settle
  { name: 'doors', from: 737500, to: 752500 },           // fourDoors payoff
  { name: 'coldopen', from: 0, to: 8000 },               // hook + first cut
  { name: 'sit_independent', from: 270000, to: 280000 }, // bench scene micro-motion
];

for (const clip of CLIPS) {
  const f0 = Math.floor(clip.from / 1000 * 30);
  const f1 = Math.ceil(clip.to / 1000 * 30);
  const frames = [];
  for (let f = f0; f < f1; f++) {
    drawFrame(ctx, tl, (f / 30) * 1000, OPTS);
    frames.push(new Uint8Array(canvas.toBuffer('raw'))); // BGRA
    process.stdout.write(`\r${clip.name} ${f - f0 + 1}/${f1 - f0}`);
  }
  console.log();
  // per-frame mean abs diff on luminance
  const diffs = [];
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1], b = frames[i];
    let sum = 0;
    const stride = 16; // sample every 4th px (BGRA)
    let n = 0;
    for (let p = 0; p < a.length; p += stride) {
      const lum = (x) => 0.2126 * x[p + 2] + 0.7152 * x[p + 1] + 0.0722 * x[p];
      sum += Math.abs(lum(a) - lum(b)); n++;
    }
    diffs.push(sum / n);
  }
  // dead windows: 2.5s where every consecutive diff < 0.35 (≈ noise floor)
  const win = 75;
  let dead = [];
  for (let i = 0; i + win < diffs.length; i++) {
    let mx = 0;
    for (let j = i; j < i + win; j++) mx = Math.max(mx, diffs[j]);
    if (mx < 0.35) dead.push(((f0 + i) / 30).toFixed(1));
  }
  const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const sorted = [...diffs].sort((a, b) => a - b);
  const p10 = sorted[Math.floor(sorted.length * 0.1)];
  const p50 = sorted[Math.floor(sorted.length * 0.5)];
  const p90 = sorted[Math.floor(sorted.length * 0.9)];
  console.log(`${clip.name}: avgDiff=${avg.toFixed(2)} p10=${p10.toFixed(2)} p50=${p50.toFixed(2)} p90=${p90.toFixed(2)} deadWindows(2.5s, max diff<0.35)=${dead.length ? dead.join(',') : 'none'}`);
  // save filmstrip: 16 frames evenly spaced
  const stripN = 16;
  const tw = 320, th = 180;
  const strip = document.createElement;
  const { createCanvas: cc } = { createCanvas };
  const sheet = cc(tw * 4, th * Math.ceil(stripN / 4) + 0);
  const sctx = sheet.getContext('2d');
  for (let i = 0; i < stripN; i++) {
    const idx = Math.floor((i / (stripN - 1)) * (frames.length - 1));
    // redraw that frame directly
    drawFrame(ctx, tl, ((f0 + idx) / 30) * 1000, OPTS);
    const tmp = cc(tw, th);
    const tctx = tmp.getContext('2d');
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(canvas, 0, 0, tw, th);
    sctx.drawImage(tmp, (i % 4) * tw, Math.floor(i / 4) * th);
    // label
    sctx.fillStyle = '#FFE680';
    sctx.font = '12px Manrope';
    sctx.fillText(`f${idx} t=${((f0 + idx) / 30).toFixed(2)}s d=${diffs[idx - 1]?.toFixed(1) ?? '—'}`, (i % 4) * tw + 4, Math.floor(i / 4) * th + 14);
  }
  fs.writeFileSync(path.join(OUTDIR, `strip_${clip.name}.png`), sheet.toBuffer('image/png'));
  fs.writeFileSync(path.join(OUTDIR, `diffs_${clip.name}.json`), JSON.stringify(diffs));
}
console.log('done');
