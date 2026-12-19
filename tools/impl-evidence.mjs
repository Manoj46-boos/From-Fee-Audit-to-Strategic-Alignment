/**
 * impl-evidence.mjs — BEFORE/AFTER evidence renderer for the
 * Premium-Visual-Review fix pack (Part 2 flaws AD-1..QC-2 + Part 3 UPG-1..6).
 *
 * Runs the EXACT production path (real TTS manifest, premium passes, guard)
 * so every frame is timestamp-stable against the shipped film's 14.75-min
 * clock (tl-map.mjs and render-clip-premium.mjs agree on it).
 *
 *   node tools/impl-evidence.mjs --frame 192000,30000 --out-dir evidence/impl
 *   node tools/impl-evidence.mjs --strip 595500:8:500 --out-dir evidence/impl
 *   node tools/impl-evidence.mjs --thumbs --out-dir evidence/impl
 *   node tools/impl-evidence.mjs --probe c2-sbl --out-dir evidence/impl
 *
 * --strip t0:count:stepMs renders count frames at t0, t0+step, ... as
 * BEFORE_<tag>_<n>.png / AFTER_<tag>_<n>.png (tag via --tag).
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

if (!fs.existsSync(path.join(BUILD, 'director.js'))) {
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
  ['Manrope-600.ttf', 'Manrope', 600], ['Manrope-700.ttf', 'Manrope', 700], ['Manrope-800.ttf', 'Manrope', 800],
  ['PlayfairDisplay-400.ttf', 'Playfair Display', 400], ['PlayfairDisplay-600.ttf', 'Playfair Display', 600],
  ['PlayfairDisplay-700.ttf', 'Playfair Display', 700], ['PlayfairDisplay-800.ttf', 'Playfair Display', 800],
  ['PlayfairDisplay-900.ttf', 'Playfair Display', 900],
]) registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });
globalThis.document = { createElement: () => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

// the production gates ride along — same as render-clip-premium.mjs
const { setTypeFloorMode, setTruncationMode } = require(path.join(BUILD, 'theme.js'));
const collisionMod = require(path.join(BUILD, 'collision.js'));
setTypeFloorMode('throw');
setTruncationMode('throw');
collisionMod.collisionGuard.enabled = true;

const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
const { drawFrame } = require(path.join(BUILD, 'director.js'));
const { drawThumbnail, THUMB_VARIANTS } = require(path.join(BUILD, 'thumbnail.js'));
const scriptData = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));

// ── real manifest (identical to render-clip-premium.mjs) ──
const VO_STYLE = {
  neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 },
  urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 },
};
const lineKey = (voice, rate, pitch, text) =>
  require('node:crypto').createHash('sha1').update(`${voice}|${rate}|${pitch}|${text}`).digest('hex').slice(0, 24);
function mp3DurationMs(file) {
  const out = execSync(`ffmpeg -v error -i "${file}" -ac 1 -ar 48000 -f s16le -`, { maxBuffer: 64 * 1024 * 1024 });
  return out.length / 2 / 48;
}
const { SCRIPT } = scriptData;
const manifest = { lines: {} };
SCRIPT.forEach((chapter, ci) => chapter.beats.forEach((beat, bi) => {
  const style = VO_STYLE[beat.voStyle ?? 'neutral'] ?? VO_STYLE.neutral;
  splitSentences(beat.vo).forEach((text, si) => {
    const voice = beat.voice ?? 'en-GB-RyanNeural';
    const key = lineKey(voice, -4 + (style.rate ?? 0), style.pitch ?? 0, text);
    const mp3 = path.join(CACHE, `${key}.mp3`), json = path.join(CACHE, `${key}.json`);
    if (!fs.existsSync(mp3) || !fs.existsSync(json)) return;
    manifest.lines[`${ci}-${bi}-${si}`] = {
      key, durationMs: Math.round(mp3DurationMs(mp3)),
      words: JSON.parse(fs.readFileSync(json, 'utf-8')).words,
    };
  });
}));
const tl = buildTimeline(manifest, 30);

const { installPremiumPass } = await import('../scripts/premium-pass.mjs');
installPremiumPass(BUILD, { require, path, chapterStarts: tl.chapters.map((c) => c.startMs) });
const { installPremiumPassV2 } = await import('../scripts/premium-pass-v2.mjs');
installPremiumPassV2(BUILD, { require, path });

const argAll = (name) => {
  const out = [];
  const a = process.argv;
  for (let i = 2; i < a.length; i++) if (a[i] === `--${name}` && a[i + 1] !== undefined) out.push(a[i + 1]);
  return out;
};
const arg = (name, def = undefined) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : def;
};
const OUT = path.join(REPO, arg('out-dir', 'evidence/impl'));
fs.mkdirSync(OUT, { recursive: true });
const TAG = arg('tag', 'BEFORE');
const W = Number(arg('w', '1920')), H = Number(arg('h', '1080'));
const OPTS = {
  captions: 'karaoke', channelName: 'The Private-Wealth Review',
  nextVideoTitle: scriptData.NEXT_VIDEO_DEFAULT,
  watermark: true, progressBar: true,
};
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.imageSmoothingQuality = 'high';

function snap(tMs, file) {
  collisionMod.resetGuard?.();
  drawFrame(ctx, tl, tMs, OPTS);
  fs.writeFileSync(path.join(OUT, file), canvas.toBuffer('image/png'));
  console.log(`  ${file} @ ${(tMs / 1000).toFixed(1)}s`);
}

// --frame t1,t2,... → <TAG>_frame_<t>.png
if (arg('frame')) {
  for (const t of arg('frame').split(',').map(Number)) {
    snap(t, `${TAG}_frame_${Math.round(t)}ms.png`);
  }
}
// --strip t0:count:stepMs (repeatable) → <TAG>_strip_<t0>_<n>.png
for (const spec of argAll('strip')) {
  const [t0, count, step] = spec.split(':').map(Number);
  for (let i = 0; i < count; i++) {
    snap(t0 + i * step, `${TAG}_strip_${t0}_${String(i).padStart(2, '0')}.png`);
  }
}
// --thumbs → thumbnails of every variant at 1280x720
if (process.argv.includes('--thumbs')) {
  const tc = createCanvas(1280, 720);
  const tctx = tc.getContext('2d');
  for (let v = 0; v < THUMB_VARIANTS.length; v++) {
    tctx.clearRect(0, 0, 1280, 720);
    drawThumbnail(tctx, v);
    fs.writeFileSync(path.join(OUT, `${TAG}_thumb_v${v}.png`), tc.toBuffer('image/png'));
    console.log(`  thumb v${v} ✓`);
  }
}
// --probe key1,key2,... → sentence times + word times (for cue/touch windows)
if (arg('probe')) {
  for (const key of arg('probe').split(',')) {
    for (const b of tl.beats) {
      if (b.beat.scene.sceneKey !== key) continue;
      console.log(`BEAT ${key} ${b.startMs}→${b.endMs} type=${b.beat.scene.type}`);
      for (const s of b.sentences) {
        const end = s.startMs + (s.audioDurMs ?? 0);
        const words = s.words ?? [];
        const last = words[words.length - 1];
        console.log(`  sent ${s.startMs}→${end} wordsEnd=${last ? s.startMs + last.t + last.d : end} :: ${words.map((w) => w.w).join(' ').slice(0, 80)}`);
      }
    }
  }
}
console.log(`done → ${OUT}`);
