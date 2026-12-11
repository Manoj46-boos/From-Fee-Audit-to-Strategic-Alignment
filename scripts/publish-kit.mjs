/**
 * scripts/publish-kit.mjs — U-12: THE 1M-VIEW PUBLISHING LOOP, WIRED.
 *
 * The audit's finding: the infrastructure already exists (thumbnail.ts
 * variants, shorts.ts feeders, ingest-analytics.mjs retention loop) and is
 * just not wired into a repeatable publishing loop. This script wires it:
 *
 *   1. PACKAGING  — renders the six thumbnail variants (1280x720) and
 *      writes the two title/thumbnail pairs that ship to YouTube's
 *      Test & Compare. The report's proven pair: suited figure + the
 *      $50,000 numeral (identity + number).
 *   2. FEEDERS    — renders the three vertical feeders the report names
 *      (the $50k arithmetic, the 97/17 contrast, the four doors) as
 *      1080x1920 shorts, each ending on the film's question.
 *   3. LOOP       — prints the cadence contract: ship, wait 14 days,
 *      ingest retention (scripts/ingest-analytics.mjs), cut the two
 *      lowest-retention beat classes from the NEXT film's cut map.
 *
 *   node scripts/publish-kit.mjs [--out .render-assets/publish]
 *
 * Output: .render-assets/publish/thumbs/*.png, shorts/*.png contact strip,
 * publishing-loop.json (the machine-readable loop contract).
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
  console.error('compile the engine first (node scripts/render-clip.mjs compiles it)');
  process.exit(1);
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

const scriptData = require(path.join(BUILD, 'script-data.js'));
const { SCRIPT, TITLE_OPTIONS, VIDEO_TITLE, NEXT_VIDEO_DEFAULT } = scriptData;
const { THUMB_VARIANTS, drawThumbnailVariant } = require(path.join(BUILD, 'thumbnail.js'));
const timelineMod = require(path.join(BUILD, 'timeline.js'));
const shortsMod = require(path.join(BUILD, 'shorts.js'));
const easing = require(path.join(BUILD, 'easing.js'));
const { splitSentences } = easing;

const argOf = (name, d) => {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : d;
};
const OUT = argOf('--out', path.join(REPO, '.render-assets', 'publish'));
// R-11 (market-standard visual audit — THE SHORTS FUNNEL): --render-shorts
// encodes the three feeders as real 1080x1920 mp4s through the production
// ffmpeg path (raw RGB pipe → libx264 CRF 19, the render-clip discipline);
// --probe renders the first 2.5s of each so the path can be verified on a
// free CPU in minutes instead of hours.
const RENDER_SHORTS = process.argv.includes('--render-shorts');
const PROBE = process.argv.includes('--probe');
fs.mkdirSync(path.join(OUT, 'thumbs'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'shorts'), { recursive: true });

// ── 1. PACKAGING: the six variants, with the two Test & Compare picks ──────
const THUMB_W = 1280, THUMB_H = 720;
const pickA = 0; // suited figure + $50,000 numeral (the niche's proven pair)
const pickB = 1;
for (let v = 0; v < THUMB_VARIANTS.length; v++) {
  const canvas = createCanvas(THUMB_W, THUMB_H);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  drawThumbnailVariant(ctx, v);
  const name = `thumb-v${v + 1}.png`;
  fs.writeFileSync(path.join(OUT, 'thumbs', name), canvas.toBuffer('image/png'));
  console.log('packaging ✓', name);
}
const testCompare = {
  pairA: { thumb: `thumbs/thumb-v${pickA + 1}.png`, title: VIDEO_TITLE },
  pairB: { thumb: `thumbs/thumb-v${pickB + 1}.png`, title: TITLE_OPTIONS[1] },
  note: 'YouTube Test & Compare picks between the two pairs; identity + number is the proven pair per the report (U-12).',
};

// ── 2. FEEDERS: the three vertical feeders, one frame each as contact art ──
const { buildTimeline } = timelineMod;
function lineKey(voice, rate, pitch, text) {
  return require('node:crypto').createHash('sha1').update(`${voice}|${rate}|${pitch}|${text}`).digest('hex').slice(0, 24);
}
const CACHE = path.join(REPO, '.render-assets', 'tts');
const manifest = { lines: {} };
// R-11: the estimated-word-timing fallback (the audit's offline clock) — the
// kit must build a usable timeline wherever it runs; cached TTS metadata
// wins wherever the cache exists.
const estWordsKit = (text) => {
  const words = text.split(/\s+/).filter(Boolean);
  const out = []; let t = 0;
  for (const w of words) { const d = Math.min(650, 180 + w.length * 38); out.push({ t: Math.round(t), d: Math.round(d), w }); t += d + 45; }
  return { words: out, durMs: Math.round(t) };
};
let cachedLines = 0;
SCRIPT.forEach((chapter, ci) => {
  chapter.beats.forEach((beat, bi) => {
    const style = { neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 }, urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 } }[beat.voStyle ?? 'neutral'];
    splitSentences(beat.vo).forEach((text, si) => {
      const voice = beat.voice ?? 'en-GB-RyanNeural';
      const rate = -4 + (style.rate ?? 0);
      const key = lineKey(voice, rate, style.pitch ?? 0, text);
      const json = path.join(CACHE, `${key}.json`);
      if (fs.existsSync(json)) {
        const meta = JSON.parse(fs.readFileSync(json, 'utf-8'));
        manifest.lines[`${ci}-${bi}-${si}`] = { key, durationMs: Math.round((meta.estDuration ?? 3) * 1000), words: meta.words };
        cachedLines++;
        return;
      }
      const { words, durMs } = estWordsKit(text);
      manifest.lines[`${ci}-${bi}-${si}`] = { key: `est-${ci}-${bi}-${si}`, durationMs: durMs, words };
    });
  });
});
console.log(`manifest: ${cachedLines} cached lines + ${Object.keys(manifest.lines).length - cachedLines} estimated`);
// ── 2. FEEDERS: the three vertical feeders (R-11 — THE SHORTS FUNNEL) ────────
// The specs come from shorts.ts pickSuiteShorts() — the report's three
// moments for THIS film ($50,000 cold open, Wells Fargo case, four doors) —
// so the publishing loop and the module can never drift apart. With
// --render-shorts each feeder ENCODES as a 1080x1920 mp4 through the
// production ffmpeg path and ships a 320px feed twin (the feed-gate
// discipline); without it, one contact frame per feeder lands in the kit.
const tl = buildTimeline(manifest, 30);
const shorts = shortsMod.pickSuiteShorts(tl);
if (!shorts.length) {
  console.error('pickSuiteShorts returned no feeders - check the timeline beats');
  process.exitCode = 1;
}
const SHORT_OPTS = { captions: 'karaoke', channelName: 'The Private-Wealth Review', nextVideoTitle: NEXT_VIDEO_DEFAULT, watermark: true, progressBar: false, shortCleanFrame: true };
const slug = (sv) => String(sv ?? 'short').toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const feederManifest = [];
const offscreen = createCanvas(1920, 1080);   // the native scratch the drawer crops from
for (const s of shorts) {
  const canvas = createCanvas(1080, 1920);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  try {
    // R-11 art: the contact frame samples OUTSIDE the face-first entry
    // window (rel ≥ 2600ms) so the twin shows the clean staging, not the
    // entry close-up overlaying the frame.
    shortsMod.drawShortFrame(ctx, offscreen, tl, s, (s.startMs ?? 0) + Math.min(2800, (s.durMs ?? 12000) / 3), SHORT_OPTS);
  } catch (e) {
    console.warn('short frame draw failed:', String(e).slice(0, 120));
  }
  const name = `feeder-${slug(s.title)}.png`;
  fs.writeFileSync(path.join(OUT, 'shorts', name), canvas.toBuffer('image/png'));
  // the feed-gate discipline: every short ships with its 320px phone twin
  const tw = createCanvas(320, 569);
  const twc = tw.getContext('2d');
  twc.imageSmoothingQuality = 'high';
  twc.drawImage(canvas, 0, 0, 320, 569);
  const twin = name.replace(/\.png$/, '-feed320.png');
  fs.writeFileSync(path.join(OUT, 'shorts', twin), tw.toBuffer('image/png'));
  feederManifest.push({ name, twin, spec: s });
  console.log('feeder ✓', name);
}

// ── 2b. R-11 --render-shorts: encode the feeders as 1080x1920 mp4s ─────────
if (RENDER_SHORTS) {
  const { spawn } = await import('node:child_process');
  for (const f of feederManifest) {
    const s = f.spec;
    const durMs = PROBE ? 2500 : s.durMs;
    const fps = 30;
    const nFrames = Math.max(2, Math.round((durMs / 1000) * fps));
    const vOut = path.join(OUT, 'shorts', slug(s.title) + '.video.mp4');
    const ff = spawn('ffmpeg', [
      '-y', '-v', 'error',
      '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1080x1920', '-r', String(fps),
      '-i', '-',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      vOut,
    ], { stdio: ['pipe', 'inherit', 'inherit'] });
    const canvas = createCanvas(1080, 1920);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    for (let fr = 0; fr < nFrames; fr++) {
      const tMs = (s.startMs ?? 0) + (fr / fps) * 1000;
      try {
        shortsMod.drawShortFrame(ctx, offscreen, tl, s, tMs, SHORT_OPTS);
      } catch (e) {
        console.warn(`short frame draw failed @${fr}:`, String(e).slice(0, 120));
      }
      const buf = canvas.toBuffer('raw');
      const px = buf.length / 4;
      const rgb = Buffer.allocUnsafe(px * 3);
      for (let i = 0; i < px; i++) {
        rgb[i * 3] = buf[i * 4 + 2]; rgb[i * 3 + 1] = buf[i * 4 + 1]; rgb[i * 3 + 2] = buf[i * 4];
      }
      ff.stdin.write(rgb);
      if (ff.stdin.writableNeedDrain) await new Promise((res) => ff.stdin.once('drain', res));
    }
    await new Promise((res) => ff.stdin.end(res));
    await new Promise((res) => ff.on('close', res));
    const mp4 = path.join(OUT, 'shorts', slug(s.title) + (PROBE ? '.probe.mp4' : '.mp4'));
    fs.renameSync(vOut, mp4);
    f.mp4 = path.basename(mp4);
    console.log(`short ✓ ${path.basename(mp4)} (${nFrames} frames @1080x1920)`);
  }
}

// ── 3. THE LOOP CONTRACT (cadence + retention loop) ────────────────────────
const loop = {
  packaging: testCompare,
  feeders: feederManifest.map((f) => ({ name: f.name, twin: f.twin, mp4: f.mp4 ?? null })),
  cadence: 'one film every 2-3 weeks at 13-15 minutes (the niche rewards consistency over volume)',
  retentionLoop: [
    'ship the film with two title/thumbnail pairs (Test & Compare)',
    'cut the three vertical feeders and publish them the week BEFORE the long-form; each ends on the film\'s question (R-11: node scripts/publish-kit.mjs --render-shorts encodes them 1080x1920)',
    'wait 14 days, then run: node scripts/ingest-analytics.mjs <retention.csv>',
    'cut the TWO lowest-retention beat classes from the NEXT film\'s cut map (docs/cut-map.md)',
  ],
  generatedAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(OUT, 'publishing-loop.json'), JSON.stringify(loop, null, 1));
console.log('\npublishing loop wired ✓ — see', path.join(OUT, 'publishing-loop.json'));
