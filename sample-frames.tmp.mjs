/**
 * Evidence sampler — renders frames from the repo's own engine for visual
 * judging. Every scene GROUP is sampled at entrance / early / mid / late
 * fractions, each with a 320px feed twin. Runs the collision guard live.
 */
import path from 'node:path';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { createCanvas, registerFont } from 'canvas';

const REPO = '/home/z/my-project/work/From-Fee-Audit-to-Strategic-Alignment';
const BUILD = path.join(REPO, '.render-check-build');
const OUT = '/home/z/my-project/work/frames';
const require = createRequire(import.meta.url);

if (!fs.existsSync(path.join(BUILD, 'director.js'))) {
  const files = ['theme', 'easing', 'effects', 'particles', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'scene-context', 'scene-props', 'scale-law', 'scenes-suite', 'scenes-audit', 'stage', 'collision',
    'composition', 'perception',
    'analytics', 'script-data', 'timeline', 'director', 'thumbnail', 'shorts', 'beds', 'audio']
    .map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'));
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop',
    '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}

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
globalThis.AudioContext = class {
  constructor() { this.sampleRate = 48000; }
  createBuffer(ch, len, rate) {
    const chans = Array.from({ length: ch }, () => new Float32Array(len));
    return { length: len, sampleRate: rate, getChannelData: (c) => chans[c] ?? new Float32Array(len), duration: len / rate };
  }
  createGain() { return { gain: { value: 1 }, connect() {} }; }
  get destination() { return {}; }
};

const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
const { drawFrame } = require(path.join(BUILD, 'director.js'));
const guard = require(path.join(BUILD, 'collision.js'));
guard.collisionGuard.enabled = true;
const { setTypeFloorMode } = require(path.join(BUILD, 'theme.js'));
setTypeFloorMode('throw');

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
console.log(`timeline: ${(tl.durationMs / 60000).toFixed(2)} min · ${tl.beats.length} beats · ${tl.totalFrames} frames`);

const OPTS = {
  captions: 'karaoke', channelName: 'The Private-Wealth Review',
  nextVideoTitle: 'The 7 Companies That ARE the Market',
  watermark: true, progressBar: true,
};

const W = 1920, H = 1080;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.imageSmoothingQuality = 'high';

// collapse consecutive beats into scene groups (same sceneKey)
const groups = [];
for (const b of tl.beats) {
  const key = b.beat.scene.sceneKey;
  const last = groups[groups.length - 1];
  if (last && last.key === key) { last.end = b.endMs; last.beats.push(b); }
  else groups.push({ key, type: b.beat.scene.type, chapter: b.chapter, start: b.startMs, end: b.endMs, beats: [b] });
}
console.log(`scene groups: ${groups.length}`);
fs.mkdirSync(OUT, { recursive: true });

const violations = [];
const FRACS = [0.02, 0.18, 0.4, 0.62, 0.85, 0.99];
let n = 0;
for (let gi = 0; gi < groups.length; gi++) {
  const gr = groups[gi];
  const dur = gr.end - gr.start;
  const nFrac = dur > 14000 ? FRACS : [0.02, 0.4, 0.99];
  for (const f of nFrac) {
    const t = Math.round(gr.start + dur * f);
    guard.resetGuard(`g${gi}@${t}ms`);
    drawFrame(ctx, tl, t, OPTS);
    const vs = guard.collectViolations();
    if (vs.length) violations.push({ t, group: gr.key, type: gr.type, vs: vs.map(v => ({ id: v.id, kind: v.kind, depth: v.depth })) });
    const name = `g${String(gi).padStart(2, '0')}_${gr.key}_f${String(Math.round(f * 100)).padStart(2, '0')}_t${(t / 1000).toFixed(1)}s.png`;
    fs.writeFileSync(path.join(OUT, name), canvas.toBuffer('image/png'));
    // 320px feed twin for every 3rd frame
    if (n % 3 === 0) {
      const fw = 320, fh = 180;
      const fc = createCanvas(fw, fh);
      const fx = fc.getContext('2d');
      fx.imageSmoothingQuality = 'high';
      fx.drawImage(canvas, 0, 0, fw, fh);
      fs.writeFileSync(path.join(OUT, 'feed_' + name), fc.toBuffer('image/png'));
    }
    n++;
  }
}
console.log(`rendered ${n} frames + feed twins`);
fs.writeFileSync('/home/z/my-project/work/guard-violations.json', JSON.stringify(violations, null, 1));
console.log(`guard violations: ${violations.reduce((a, v) => a + v.vs.length, 0)} across ${violations.length} sampled frames`);
const groupsList = groups.map((g, i) => `${i}\t${g.type}\t${g.key}\tch${g.chapter}\t${(g.start / 1000).toFixed(1)}s→${(g.end / 1000).toFixed(1)}s\t${((g.end - g.start) / 1000).toFixed(1)}s\t${g.beats.length}b`);
fs.writeFileSync('/home/z/my-project/work/groups.tsv', groupsList.join('\n'));
console.log('groups.tsv written');
