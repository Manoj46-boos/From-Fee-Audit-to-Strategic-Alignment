/**
 * novelty-audit.mjs — AUDIT-ROUND-2 fix 26 (the retention machinery).
 *
 * "A companion to render-check: renders frames on a 1s grid, computes
 * pixel-difference against the previous second, flags any window where
 * nothing visibly changes for more than 3 seconds. Every flagged window
 * is a swipe risk — fix with a chart draw, a prop pop, a camera move or
 * a cut."
 *
 * Usage:
 *   node tools/novelty-audit.mjs [--step 1000] [--out report.json]
 *                                [--cut first] [--max-sec N] [--rebuild]
 *
 * Free, deterministic, renders in ~1-2 min on the 8 GB Dell (a 1s grid =
 * ~750 frames at 160×90 compare resolution). Exit code 1 if any ≥3s dead
 * window is found — wire it before every upload, next to the feed gate.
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

const arg = (name, def = undefined) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const flag = (name) => process.argv.includes(`--${name}`);

if (flag('rebuild') || !fs.existsSync(path.join(BUILD, 'director.js'))) {
  const files = [
    'theme', 'easing', 'effects', 'score', 'audio', 'sf2', 'beds', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'collision', 'scene-context', 'scene-props', 'scenes-suite', 'scenes-audit',
    'analytics', 'script-data', 'timeline', 'director', 'thumbnail', 'shorts',
  ].map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'));
  execSync(
    ['node_modules/.bin/tsc', ...files,
     '--outDir', BUILD, '--module', 'commonjs', '--moduleResolution', 'node',
     '--target', 'es2022', '--skipLibCheck', '--esModuleInterop', '--resolveJsonModule'].join(' '),
    { stdio: 'inherit', cwd: REPO }
  );
}

for (const [f, family, weight] of [
  ['Manrope-400.ttf', 'Manrope', 400], ['Manrope-600.ttf', 'Manrope', 600], ['Manrope-700.ttf', 'Manrope', 700], ['Manrope-800.ttf', 'Manrope', 800],
  ['PlayfairDisplay-400.ttf', 'Playfair Display', 400], ['PlayfairDisplay-600.ttf', 'Playfair Display', 600], ['PlayfairDisplay-700.ttf', 'Playfair Display', 700], ['PlayfairDisplay-800.ttf', 'Playfair Display', 800],
]) {
  registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });
}
globalThis.document = { createElement: () => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

// fix 28 companion: the audit's first cut renders through the same flag
const CUT = flag('cut') ? arg('cut', 'first') : null;
const sd = require(path.join(BUILD, 'script-data.js'));
let scriptSrc = sd.SCRIPT;
if (CUT === 'first') {
  if (typeof sd.FIRST_UPLOAD_CUT === 'undefined') {
    console.error('[novelty-audit] no FIRST_UPLOAD_CUT in this build — run --rebuild');
    process.exit(1);
  }
  sd.SCRIPT = sd.FIRST_UPLOAD_CUT;
  scriptSrc = sd.FIRST_UPLOAD_CUT;
}

const { splitSentences } = require(path.join(BUILD, 'easing.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
const { drawFrame } = require(path.join(BUILD, 'director.js'));

// U10 / QC-3 (visual review 2026-12 — THE AUDIT AUDITS THE SHIPPED CLOCK):
// the audit used to build its own estimated word-timing manifest (a 13.9-min
// clock) while the production render built 14.75 min from the TTS cache —
// the gate's verdicts described a different film than the one that ships.
// The audit now consumes the SAME production manifest (measured durations
// via ffmpeg from the TTS cache), with --allow-estimated as the explicit
// preview fallback, so gate verdicts describe the shipped timeline by
// construction.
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
const lineKey = (voice, rate, pitch, text) =>
  require('node:crypto').createHash('sha1').update(`${voice}|${rate}|${pitch}|${text}`).digest('hex').slice(0, 24);
const mp3Pcm = (file) =>
  execSync(`ffmpeg -v error -i "${file}" -ac 1 -ar 48000 -f s16le -`, { maxBuffer: 64 * 1024 * 1024 });
const mp3DurationMs = (file) => Math.floor(mp3Pcm(file).length / 2) / 48;
const VO_STYLE = {
  neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 },
  urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 },
};
const TTS_CACHE = path.join(REPO, '.render-assets', 'tts');
const manifest = { lines: {} };
let ttsMissing = 0;
scriptSrc.forEach((chapter, ci) => {
  chapter.beats.forEach((beat, bi) => {
    const style = VO_STYLE[beat.voStyle ?? 'neutral'] ?? VO_STYLE.neutral;
    splitSentences(beat.vo).forEach((text, si) => {
      const voice = beat.voice ?? 'en-GB-RyanNeural';
      const rate = -4 + (style.rate ?? 0);
      const pitch = (style.pitch ?? 0);
      const key = lineKey(voice, rate, pitch, text);
      const mp3 = path.join(TTS_CACHE, `${key}.mp3`);
      const meta = path.join(TTS_CACHE, `${key}.json`);
      if (fs.existsSync(mp3) && fs.existsSync(meta)) {
        const m = JSON.parse(fs.readFileSync(meta, 'utf-8'));
        manifest.lines[`${ci}-${bi}-${si}`] = { key, durationMs: Math.round(mp3DurationMs(mp3)), words: m.words };
      } else {
        ttsMissing++;
        const { words, durMs } = estWords(text);
        manifest.lines[`${ci}-${bi}-${si}`] = { key: `est-${ci}-${bi}-${si}`, durationMs: durMs, words };
      }
    });
  });
});
const totalLines = manifest.lines ? Object.keys(manifest.lines).length : 0;
if (ttsMissing > 0 && !flag('allow-estimated')) {
  console.error(`[novelty] ${ttsMissing} voice lines missing from the TTS cache - the audit refuses to judge an estimated clock; run scripts/tts-node.mjs or pass --allow-estimated`);
  process.exit(3);
}
if (ttsMissing > 0) console.warn(`[novelty] ESTIMATED clock (${ttsMissing}/${totalLines} lines estimated) - verdicts are advisory only`);
else console.log(`[novelty] production manifest: ${totalLines} measured voice lines`);
const tl = buildTimeline(manifest, 30);
const OPTS = {
  captions: 'karaoke', channelName: 'The Private-Wealth Review',
  nextVideoTitle: 'The 7 Companies That ARE the Market',
  watermark: true, progressBar: true,
};

const W = 1920, H = 1080;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.imageSmoothingQuality = 'high';
// compare resolution — 160×90: the "nothing visibly changes" register at
// feed scale (a 320px feed frame is 320×180; we sample coarser on purpose:
// if nothing changes at 160×90, nothing changes on a phone)
const CW = 160, CH = 90;
const cmp = createCanvas(CW, CH);
const cctx = cmp.getContext('2d');

const step = Number(arg('step', 1000));
const maxSec = Number(arg('max-sec', Math.ceil(tl.durationMs / 1000)));
const THRESH = 0.55;           // mean abs 0..255 diff per sample below this = "no visible change"
const DEAD_WINDOW_SEC = 3;     // the audit's swipe-risk threshold

function snapAt(tMs) {
  drawFrame(ctx, tl, tMs, OPTS);
  cctx.imageSmoothingQuality = 'high';
  cctx.drawImage(canvas, 0, 0, CW, CH);
  const d = cctx.getImageData(0, 0, CW, CH).data;
  const out = new Float32Array(CW * CH * 3);
  for (let i = 0, j = 0; i < d.length; i += 4, j += 3) {
    out[j] = d[i]; out[j + 1] = d[i + 1]; out[j + 2] = d[i + 2];
  }
  // U7a (visual review 2026-12 -- THE REGION-HASH LAW): the raw pixel mean
  // counted a spinning seal and grain shimmer as "change" -- the audit
  // certified a viewer-static 8-second card as 0 dead windows because ONE
  // ornament moved. The frame now also hashes 5 REGIONS (4 quadrants +
  // the caption band) to 16x16 luma signatures; a window is only DEAD when
  // EVERY region is still -- pixel churn can no longer mask a static
  // composition.
  const sig = regionSignatures(d, CW, CH);
  return { px: out, sig };
}

function regionSignatures(d, w, h) {
  const luma = new Float32Array(w * h);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) {
    luma[j] = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  }
  const S = 16;
  const boxes = [
    [0, 0, w >> 1, h >> 1],
    [w >> 1, 0, w >> 1, h >> 1],
    [0, h >> 1, w >> 1, h >> 1],
    [w >> 1, h >> 1, w >> 1, h >> 1],
    [Math.floor(w * 0.18), Math.floor(h * 0.78), Math.floor(w * 0.64), Math.floor(h * 0.17)],
  ];
  return boxes.map(([bx, by, bw, bh]) => {
    const sig = new Float32Array(S * S);
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const sx = bx + Math.floor((x * bw) / S);
        const sy = by + Math.floor((y * bh) / S);
        sig[y * S + x] = luma[sy * w + sx] || 0;
      }
    }
    return sig;
  });
}

function meanDiff(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / a.length;
}

function regionDiff(a, b) {
  let worst = 0;
  for (let r = 0; r < a.sig.length; r++) {
    const sa = a.sig[r], sb = b.sig[r];
    let acc = 0;
    for (let i = 0; i < sa.length; i++) { const dv = sa[i] - sb[i]; acc += dv * dv; }
    const rms = Math.sqrt(acc / sa.length);
    if (rms > worst) worst = rms;
  }
  return worst;
}

// ── 1. the 1s novelty grid ─────────────────────────────────────────────────
console.log(`novelty audit · timeline ${(tl.durationMs / 60000).toFixed(1)} min · 1s grid · threshold ${THRESH}`);
const REGION_THRESH = 4.0;
const diffs = [];
const regionDiffs = [];
let prev = null;
for (let t = 0; t < tl.durationMs && t / 1000 <= maxSec; t += step) {
  const cur = snapAt(t);
  const d = prev ? meanDiff(prev.px, cur.px) : 255;
  const rd = prev ? regionDiff(prev, cur) : 255;
  diffs.push({ t, d });
  regionDiffs.push(rd);
  prev = cur;
}

// ── 2. flag every ≥3s dead window ──────────────────────────────────────────
const dead = [];
const deadRegion = [];
let run = [];
let runR = [];
for (let i = 0; i < diffs.length; i++) {
  const t = diffs[i].t;
  const d = diffs[i].d;
  const rd = regionDiffs[i];
  if (d < THRESH) run.push(t); else {
    if (run.length * (step / 1000) >= DEAD_WINDOW_SEC) dead.push(run);
    run = [];
  }
  if (rd < REGION_THRESH) runR.push(t); else {
    if (runR.length * (step / 1000) >= DEAD_WINDOW_SEC) deadRegion.push(runR);
    runR = [];
  }
}
if (run.length * (step / 1000) >= DEAD_WINDOW_SEC) dead.push(run);
if (runR.length * (step / 1000) >= DEAD_WINDOW_SEC) deadRegion.push(runR);

// ── 3. the first-30s event map (fix 29 evidence: hook cadence) ──────────────
const events30 = [];
{
  // hard cuts in the first 30s + the scene types they land on
  for (const cut of tl.cutTimes) {
    if (cut > 30000) continue;
    let type = '';
    for (const b of tl.beats) if (cut >= b.startMs && cut < b.endMs) type = b.beat.scene.type;
    events30.push({ tMs: cut, kind: 'hard-cut', type });
  }
  // novelty spikes ≥ 6 (the visible-change moments the thumb needs)
  for (const { t, d } of diffs) {
    if (t <= 30000 && d >= 6) events30.push({ tMs: t, kind: 'visible-change', d: +d.toFixed(2) });
  }
  events30.sort((a, b) => a.tMs - b.tMs);
}

// ── 4. report ───────────────────────────────────────────────────────────────
const report = {
  timelineMin: +(tl.durationMs / 60000).toFixed(2),
  stepMs: step,
  threshold: THRESH,
  regionDeadWindowsMs: deadRegion.map((r) => ({ from: r[0], to: r[r.length - 1] + step, sec: r.length * step / 1000 })),
  regionThreshold: REGION_THRESH,
  deadWindowsMs: dead.map((r) => ({ from: r[0], to: r[r.length - 1] + step, sec: r.length * step / 1000 })),
  first30s: {
    eventCount: events30.filter((e) => e.kind === 'hard-cut').length,
    visibleChangeCount: events30.filter((e) => e.kind === 'visible-change').length,
    events: events30,
  },
};
const outPath = arg('out', path.join(REPO, 'novelty-report.json'));
fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
console.log(`dead windows (>=${DEAD_WINDOW_SEC}s): pixel-metric ${dead.length} - region-verified ${deadRegion.length}`);
if (deadRegion.length) for (const r of deadRegion) console.log(`  region-verified dead: ${r[0] / 1000}s .. ${(r[r.length - 1] + step) / 1000}s`);

// ── 3. PHASE 3 (audit §8 — THE HERO AMPLITUDE REGISTER): sub-floor windows.
// The audit's prescription: "every scene group must contain at least one
// body-action event inside each 6-second window, with the hero amplitude
// at 2-3x ambient — and the harness should measure it (extend the
// novelty-audit to flag windows whose 90th-percentile inter-frame delta
// falls under the static-perception floor)." The static-perception floor
// is 2x the dead threshold — a window whose 90th-percentile 1s delta
// never crosses it is a window where NOTHING acted (a slide, not a film).
const HERO_WINDOW_SEC = 6;
const SUBFLOOR = THRESH * 2; // 1.10 mean abs 0..255
const subfloor = [];
for (let t0 = 0; t0 + HERO_WINDOW_SEC * 1000 <= tl.durationMs; t0 += HERO_WINDOW_SEC * 1000) {
  const win = diffs.filter((x) => x.t >= t0 && x.t < t0 + HERO_WINDOW_SEC * 1000).map((x) => x.d);
  if (win.length < 3) continue;
  const sorted = [...win].sort((a, b2) => a - b2);
  const p90 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9) - 1)] ?? sorted[sorted.length - 1];
  if (p90 < SUBFLOOR) subfloor.push({ t: t0, p90: p90.toFixed(2) });
}
console.log(`sub-floor 6s windows (p90 delta < ${SUBFLOOR.toFixed(2)}): ${subfloor.length}`);
// the continuous register read: the median window p90 IS the film's
// ambient-motion register as the feed sees it — the hero-amplitude
// prescription raises it (weight shift, strike amplitudes, exits).
const allP = [];
for (let t0 = 0; t0 + HERO_WINDOW_SEC * 1000 <= tl.durationMs; t0 += HERO_WINDOW_SEC * 1000) {
  const win = diffs.filter((x) => x.t >= t0 && x.t < t0 + HERO_WINDOW_SEC * 1000).map((x) => x.d);
  if (win.length < 3) continue;
  const sorted = [...win].sort((a, b2) => a - b2);
  allP.push(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9) - 1)] ?? sorted[sorted.length - 1]);
}
allP.sort((a, b2) => a - b2);
if (allP.length) {
  const med = allP[Math.floor(allP.length / 2)];
  console.log(`window p90 register: median ${med.toFixed(2)} · max ${allP[allP.length - 1].toFixed(2)} · min ${allP[0].toFixed(2)}`);
}
if (subfloor.length) {
  for (const w of subfloor.slice(0, 12)) console.log(`  @${(w.t / 1000).toFixed(0)}s p90=${w.p90}`);
}
// U6/QC-4 (visual review 2026-12 — THE GATE MATCHES THE MARKET BAR): the
// 3s static gate passed 17-21s single-framing runs because captions count
// as change; the 6s sub-floor register (p90 delta < 1.10) is the machine
// check for the 14-second law — a window where NOTHING acted now FAILS the
// audit (exit 2), same contract as the dead-window gate.
if (subfloor.length) {
  console.error(`novelty-audit: ${subfloor.length} sub-floor 6s windows (p90 delta < ${SUBFLOOR.toFixed(2)}) — the 14-second law is violated; fix with a hold event, reposition or pulse`);
  process.exit(2);
}
for (const r of dead) {
  console.log(`  ⚠ ${(r[0] / 1000).toFixed(0)}s → ${((r[r.length - 1] + step) / 1000).toFixed(0)}s (${(r.length * step / 1000).toFixed(0)}s) — swipe risk: fix with a chart draw, prop pop, camera move or cut`);
}
console.log(`first 30s: ${report.first30s.eventCount} hard cuts · ${report.first30s.visibleChangeCount} visible-change seconds`);
console.log(`report → ${outPath}`);
if (dead.length) process.exit(1);
