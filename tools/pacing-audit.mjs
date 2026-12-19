/**
 * tools/pacing-audit.mjs — UPG-4: pixel-measured pacing audit.
 *
 * Builds the PRODUCTION timeline (real TTS durations), draws one frame every
 * `step` ms through the premium-pass pixel path, measures the mean luma
 * delta between consecutive draws, and aggregates per beat. Emits a CSV:
 *
 *   beatId, sceneKey, type, startS, durS, motionScore, verdict
 *
 * verdict: OK (>=2.5), SOFT (1.2-2.5 — visual change thin for its length),
 *          DEAD (<1.2 — below the 3s-static bar scaled to the beat).
 * Free, CPU-only, runs in ~3 min for the full film at 960x540/2s.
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

if (!fs.existsSync(path.join(BUILD, 'director.js'))) {
  const files = ['theme', 'easing', 'effects', 'score', 'audio', 'sf2', 'beds', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'collision', 'scene-context', 'scene-props', 'scale-law', 'scenes-suite', 'scenes-audit',
    'analytics', 'script-data', 'timeline', 'director', 'thumbnail', 'shorts', 'beds', 'audio']
    .map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'));
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop',
    '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}
for (const [f, family, weight] of [
  ['Manrope-400.ttf', 'Manrope', 400], ['Manrope-600.ttf', 'Manrope', 600], ['Manrope-700.ttf', 'Manrope', 700],
  ['Manrope-800.ttf', 'Manrope', 800],
  ['PlayfairDisplay-400.ttf', 'Playfair Display', 400], ['PlayfairDisplay-700.ttf', 'Playfair Display', 700],
]) registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });
globalThis.document = { createElement: () => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
const { drawFrame } = require(path.join(BUILD, 'director.js'));

const CACHE = path.join(REPO, '.render-assets', 'tts');
const VO_STYLE = { neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 },
  urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 } };
const lineKey = (voice, rate, pitch, text) =>
  require('node:crypto').createHash('sha1').update(`${voice}|${rate}|${pitch}|${text}`).digest('hex').slice(0, 24);
const mp3Dur = (file) => execSync(`ffmpeg -v error -i "${file}" -ac 1 -ar 48000 -f s16le -`,
  { maxBuffer: 64 * 1024 * 1024 }).length / 2 / 48;

const manifest = { lines: {} };
SCRIPT.forEach((ch, ci) => ch.beats.forEach((b, bi) => {
  const st = VO_STYLE[b.voStyle ?? 'neutral'] ?? VO_STYLE.neutral;
  splitSentences(b.vo).forEach((text, si) => {
    const key = lineKey(b.voice ?? 'en-GB-RyanNeural', -4 + st.rate, st.pitch, text);
    const mp3 = path.join(CACHE, `${key}.mp3`), json = path.join(CACHE, `${key}.json`);
    if (!fs.existsSync(mp3) || !fs.existsSync(json)) return;
    manifest.lines[`${ci}-${bi}-${si}`] = { key, durationMs: Math.round(mp3Dur(mp3)), words: JSON.parse(fs.readFileSync(json, 'utf-8')).words };
  });
}));
const tl = buildTimeline(manifest, 30);

const { installPremiumPass } = await import('../scripts/premium-pass.mjs');
installPremiumPass(BUILD, { require, path, chapterStarts: tl.chapters.map((c) => c.startMs) });
const { installPremiumPassV2 } = await import('../scripts/premium-pass-v2.mjs');
installPremiumPassV2(BUILD, { require, path });

const W = 960, H = 540, STEP = 2000;
const OPTS = { captions: 'karaoke', channelName: 'The Private-Wealth Review',
  nextVideoTitle: require(path.join(BUILD, 'script-data.js')).NEXT_VIDEO_DEFAULT,
  watermark: true, progressBar: true };

const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.imageSmoothingQuality = 'high';
let prev = null;
const samples = [];   // {t, delta}
for (let t = 0; t < tl.durationMs; t += STEP) {
  drawFrame(ctx, tl, t, OPTS);
  const d = ctx.getImageData(0, 0, W, H).data;
  if (prev) {
    let s = 0;
    for (let i = 0; i < d.length; i += 16) s += Math.abs(d[i] - prev[i]);   // R channel stride
    samples.push({ t, delta: s / (d.length / 16) });
  }
  prev = d.slice();
}

const rows = ['beatId,sceneKey,type,startS,durS,motionScore,verdict'];
for (const b of tl.beats) {
  const inBeat = samples.filter((s) => s.t >= b.startMs && s.t < b.endMs);
  const motion = inBeat.length ? inBeat.reduce((a, s) => a + s.delta, 0) / inBeat.length : 0;
  const dur = (b.endMs - b.startMs) / 1000;
  const verdict = motion >= 2.5 ? 'OK' : motion >= 1.2 ? 'SOFT' : 'DEAD';
  rows.push([`${b.beatId ?? ''}`, b.beat.scene.sceneKey, b.beat.scene.type,
    (b.startMs / 1000).toFixed(1), dur.toFixed(1), motion.toFixed(2), verdict].join(','));
}
fs.writeFileSync(process.argv[2] || 'pacing-report.csv', rows.join('\n'));
const counts = { OK: 0, SOFT: 0, DEAD: 0 };
for (const r of rows.slice(1)) counts[r.split(',').pop()]++;
console.log('pacing verdicts:', JSON.stringify(counts));
console.log('SOFT/DEAD beats:');
for (const r of rows.slice(1)) if (!r.endsWith('OK')) console.log(' ', r);
// UPG-5 (Premium Visual Review 2026-12 — the HARD gate): the audit FAILS
// (exit 9) when any beat falls below the motion floor — the render script's
// catch turns that into the upload path failing. --selftest-dead injects
// one synthetic DEAD verdict so the failure branch can be drilled without
// waiting for a real dead beat (the fire drill for the gate).
if (process.argv.includes('--selftest-dead')) {
  console.error('selftest: one synthetic DEAD verdict injected');
  counts.DEAD += 1;
}
if (counts.SOFT > 0 || counts.DEAD > 0) {
  console.error('pacing gate: FAIL — a beat fell below the motion floor');
  process.exit(9);
}
console.log('pacing gate: clean — all beats above the motion floor');
