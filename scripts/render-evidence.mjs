/**
 * scripts/render-evidence.mjs — render the BEFORE/AFTER evidence pairs for
 * the visual-audit remediation. One full-resolution 1920x1080 frame (or a
 * short timed strip) per item, from the repo's own engine, at the same
 * scene + scene-relative timestamp before and after the change.
 *
 *   node scripts/render-evidence.mjs --spec spec.json --tag BEFORE --out dir
 *
 * spec.json: [{ "id": "F-01", "scene": "invoiceHook", "t": 26000,
 *               "strip": { "from": 797200, "step": 100, "count": 8 } }]
 * t is absolute ms; strips render count frames at step ms.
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
const CACHE = path.join(REPO, '.render-assets', 'tts');

// ── engine compile (cached; force with --rebuild) ──
const rebuild = process.argv.includes('--rebuild');
if (rebuild || !fs.existsSync(path.join(BUILD, 'director.js'))) {
  if (rebuild) fs.rmSync(BUILD, { recursive: true, force: true });
  const files = ['theme', 'easing', 'effects', 'score', 'audio', 'sf2', 'beds', 'particles', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'scene-context', 'scene-props', 'scale-law', 'scenes-suite', 'scenes-audit',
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

const easing = require(path.join(BUILD, 'easing.js'));
const scriptData = require(path.join(BUILD, 'script-data.js'));
const timeline = require(path.join(BUILD, 'timeline.js'));
const director = require(path.join(BUILD, 'director.js'));
// U-04/U-05: evidence frames run under the SAME gates as the film — a
// sub-floor font or a guard violation fails the evidence render too.
const { setTypeFloorMode } = require(path.join(BUILD, 'theme.js'));
const { collisionGuard, collectViolations } = require(path.join(BUILD, 'collision.js'));
setTypeFloorMode('throw');
collisionGuard.enabled = true;
const { SCRIPT } = scriptData;
const { splitSentences } = easing;
const { buildTimeline, beatAt } = timeline;
const { drawFrame } = director;

function lineKey(voice, rate, pitch, text) {
  return require('node:crypto').createHash('sha1').update(`${voice}|${rate}|${pitch}|${text}`).digest('hex').slice(0, 24);
}
const manifest = { lines: {} };
SCRIPT.forEach((chapter, ci) => {
  chapter.beats.forEach((beat, bi) => {
    const style = { neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 }, urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 } }[beat.voStyle ?? 'neutral'];
    splitSentences(beat.vo).forEach((text, si) => {
      const voice = beat.voice ?? 'en-GB-RyanNeural';
      const rate = -4 + (style.rate ?? 0);
      const pitch = style.pitch ?? 0;
      const key = lineKey(voice, rate, pitch, text);
      const json = path.join(CACHE, `${key}.json`);
      if (!fs.existsSync(json)) return;
      const meta = JSON.parse(fs.readFileSync(json, 'utf-8'));
      const mp3 = path.join(CACHE, `${key}.mp3`);
      const out = execSync(`ffmpeg -v error -i "${mp3}" -ac 1 -ar 48000 -f s16le -`, { maxBuffer: 64 * 1024 * 1024 });
      manifest.lines[`${ci}-${bi}-${si}`] = { key, durationMs: Math.round(out.length / 2 / 48), words: meta.words };
    });
  });
});
const FPS = 30;
const tl = buildTimeline(manifest, FPS);
console.log(`timeline ${(tl.durationMs / 60000).toFixed(2)} min · ${tl.totalFrames} frames · ${tl.beats.length} beats · ${Object.keys(manifest.lines).length} lines`);
console.log('chapter cards:', tl.chapterCards.map((c) => `${(c.startMs / 1000).toFixed(1)}s`).join(' '));

const opts = {
  captions: 'karaoke',
  channelName: 'The Private-Wealth Review',
  nextVideoTitle: scriptData.NEXT_VIDEO_DEFAULT,
  watermark: true,
  progressBar: true,
};

const canvas = createCanvas(1920, 1080);
const ctx = canvas.getContext('2d');
ctx.imageSmoothingQuality = 'high';

const argOf = (name, dflt) => {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : dflt;
};
const specPath = argOf('--spec', null);
const tag = argOf('--tag', 'BEFORE');
const outDir = argOf('--out', '/home/z/my-project/download/evidence');
fs.mkdirSync(outDir, { recursive: true });

const spec = JSON.parse(fs.readFileSync(specPath, 'utf-8'));
for (const item of spec) {
  const sceneSlug = (item.scene ?? 'film').replace(/[^a-zA-Z0-9]+/g, '');
  if (item.strip) {
    const { from, step, count } = item.strip;
    for (let i = 0; i < count; i++) {
      const t = from + i * step;
      drawFrame(ctx, tl, t, opts);
      const name = `${tag}_${item.id}_${sceneSlug}_t${t}.png`;
      fs.writeFileSync(path.join(outDir, name), canvas.toBuffer('image/png'));
    }
    console.log(`${tag}_${item.id}_${sceneSlug} strip×${count} ✓`);
  } else {
    const t = item.t;
    drawFrame(ctx, tl, t, opts);
    const name = `${tag}_${item.id}_${sceneSlug}_t${t}.png`;
    fs.writeFileSync(path.join(outDir, name), canvas.toBuffer('image/png'));
    console.log(`${tag}_${item.id}_${sceneSlug} t=${t} ✓`);
  }
}
// always emit the runtime facts for F-10 / F-20 evidence
fs.writeFileSync(path.join(outDir, `${tag}_F-10_F-20_timeline.json`), JSON.stringify({
  durationMs: tl.durationMs,
  minutes: +(tl.durationMs / 60000).toFixed(2),
  totalFrames: tl.totalFrames,
  beats: tl.beats.length,
  chapterCards: tl.chapterCards.length,
  voicedLines: Object.keys(manifest.lines).length,
  sceneRuns: [...new Set(tl.beats.map((b) => b.beat.scene.sceneKey))].length,
  guardViolations: collectViolations().length,
}, null, 1));
console.log('timeline facts ✓');
