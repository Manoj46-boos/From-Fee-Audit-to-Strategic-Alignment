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
SCRIPT.forEach((chapter, ci) => {
  chapter.beats.forEach((beat, bi) => {
    const style = { neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 }, urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 } }[beat.voStyle ?? 'neutral'];
    splitSentences(beat.vo).forEach((text, si) => {
      const voice = beat.voice ?? 'en-GB-RyanNeural';
      const rate = -4 + (style.rate ?? 0);
      const key = lineKey(voice, rate, style.pitch ?? 0, text);
      const json = path.join(CACHE, `${key}.json`);
      if (!fs.existsSync(json)) return;
      const meta = JSON.parse(fs.readFileSync(json, 'utf-8'));
      manifest.lines[`${ci}-${bi}-${si}`] = { key, durationMs: Math.round((meta.estDuration ?? 3) * 1000), words: meta.words };
    });
  });
});
const tl = buildTimeline(manifest, 30);
// U-12 feeders — the report names the three vertical feeders for THIS film:
// the $50k arithmetic, the 97/17 contrast, the four doors; each ends on the
// film's question. (pickShortMoments targets the previous film's scene
// types, so the specs are built directly from this film's beats; these
// scenes have no native 9:16 drawer, so drawShortFrame uses its safe inset
// crop — the shipped fallback for spans outside the native moments.)
const beatOf = (key) => tl.beats.find((b) => b.beat.scene.sceneKey === key);
const feederSpecs = [];
{
  const b50 = beatOf('hook-50k');
  if (b50) feederSpecs.push({
    startMs: b50.startMs, durMs: 11000,
    title: 'The invoice your statements never show: $50,000 a year',
    hooks: ['half a point, priced in dollars', 'arithmetic, not a benchmark'],
    cropX: 0.05, native: 'stats',
  });
  const bGap = beatOf('hook-wwr');
  if (bGap) feederSpecs.push({
    startMs: bGap.startMs, durMs: 13000,
    title: '97% segment you. 17% call it seamless.',
    hooks: ['two numbers, one industry', 'enough assets is not evidence'],
    cropX: 0.05, native: 'bars',
  });
  const bDoors = beatOf('c7-doors');
  if (bDoors) feederSpecs.push({
    startMs: bDoors.startMs, durMs: 15000,
    title: 'Renew, renegotiate, restructure — or replace?',
    hooks: ['one of four decisions', 'the decision is the film'],
    cropX: 0.05, native: 'text',
  });
}
const shorts = feederSpecs;
const feederManifest = [];
const offscreen = createCanvas(1920, 1080);   // the native scratch the drawer crops from
for (const s of shorts) {
  const canvas = createCanvas(1080, 1920);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  try {
    shortsMod.drawShortFrame(ctx, offscreen, tl, s, (s.startMs ?? 0) + 1200, { captions: 'karaoke', channelName: 'The Private-Wealth Review', nextVideoTitle: NEXT_VIDEO_DEFAULT, watermark: true, progressBar: false });
  } catch (e) {
    console.warn('short frame draw failed:', String(e).slice(0, 120));
  }
  const name = `feeder-${String(s.title ?? 'short').toLowerCase().replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}.png`;
  fs.writeFileSync(path.join(OUT, 'shorts', name), canvas.toBuffer('image/png'));
  feederManifest.push({ name, spec: s });
  console.log('feeder ✓', name);
}

// ── 3. THE LOOP CONTRACT (cadence + retention loop) ────────────────────────
const loop = {
  packaging: testCompare,
  feeders: feederManifest.map((f) => f.name),
  cadence: 'one film every 2-3 weeks at 13-15 minutes (the niche rewards consistency over volume)',
  retentionLoop: [
    'ship the film with two title/thumbnail pairs (Test & Compare)',
    'cut the three vertical feeders and publish them the week BEFORE the long-form; each ends on the film\'s question',
    'wait 14 days, then run: node scripts/ingest-analytics.mjs <retention.csv>',
    'cut the TWO lowest-retention beat classes from the NEXT film\'s cut map (docs/cut-map.md)',
  ],
  generatedAt: new Date().toISOString(),
};
fs.writeFileSync(path.join(OUT, 'publishing-loop.json'), JSON.stringify(loop, null, 1));
console.log('\npublishing loop wired ✓ — see', path.join(OUT, 'publishing-loop.json'));
