/**
 * regen-frame-manifest.mjs — U10 (visual review 2026-12): regenerate
 * kaggle/frame-manifest.json from the CURRENT TTS cache and the CURRENT
 * engine, so the Kaggle determinism baseline describes the film that ships
 * today (QC-1's stale-baseline class). manifestKey uses the notebook's own
 * algorithm (sha1 over the sorted TTS-cache word counts); first/mid/last
 * are single-frame renders through the production path
 * (render-clip-premium.mjs — the full film's x264 settings) extracted with
 * the notebook's ffmpeg method and md5'd.
 *
 *   node tools/regen-frame-manifest.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(REPO, 'kaggle', 'frame-manifest.json');
const require = createRequire(import.meta.url);
const BUILD = path.join(REPO, '.render-check-build');
const CACHE = path.join(REPO, '.render-assets', 'tts');

// manifestKey — the notebook's exact algorithm
const rows = [];
for (const f of fs.readdirSync(CACHE).sort()) {
  if (f.endsWith('.json')) {
    const m = JSON.parse(fs.readFileSync(path.join(CACHE, f)));
    rows.push(f + ':' + (m.words ? m.words.length : 0));
  }
}
const manifestKey = crypto.createHash('sha1').update(rows.join('|')).digest('hex');

// the production timeline (measured durations, same build as the render)
const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
const lineKey = (voice, rate, pitch, text) =>
  crypto.createHash('sha1').update(`${voice}|${rate}|${pitch}|${text}`).digest('hex').slice(0, 24);
const mp3DurationMs = (file) =>
  Math.floor(execSync(`ffmpeg -v error -i "${file}" -ac 1 -ar 48000 -f s16le -`, { maxBuffer: 64 * 1024 * 1024 }).length / 2) / 48;
const VO_STYLE = {
  neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 },
  urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 },
};
const manifest = { lines: {} };
let miss = 0;
SCRIPT.forEach((chapter, ci) => {
  chapter.beats.forEach((beat, bi) => {
    const style = VO_STYLE[beat.voStyle ?? 'neutral'] ?? VO_STYLE.neutral;
    splitSentences(beat.vo).forEach((text, si) => {
      const voice = beat.voice ?? 'en-GB-RyanNeural';
      const rate = -4 + (style.rate ?? 0);
      const pitch = (style.pitch ?? 0);
      const key = lineKey(voice, rate, pitch, text);
      const mp3 = path.join(CACHE, `${key}.mp3`);
      const meta = path.join(CACHE, `${key}.json`);
      if (fs.existsSync(mp3) && fs.existsSync(meta)) {
        const m = JSON.parse(fs.readFileSync(meta, 'utf-8'));
        manifest.lines[`${ci}-${bi}-${si}`] = { key, durationMs: Math.round(mp3DurationMs(mp3)), words: m.words };
      } else miss++;
    });
  });
});
if (miss > 0) { console.error(`TTS cache incomplete (${miss} missing) — refusing to re-base`); process.exit(3); }
const tl = buildTimeline(manifest, 30);
const durMs = tl.durationMs;
const frames = tl.totalFrames;

// first/mid/last single-frame probes through the PRODUCTION path
const probes = { first: 0, mid: Math.round(durMs / 2), last: Math.max(0, durMs - 200) };
const hashes = { manifestKey };
for (const [k, tMs] of Object.entries(probes)) {
  const clip = `/tmp/fm-probe-${k}.mp4`;
  execSync(`node scripts/render-clip-premium.mjs --from ${tMs} --to ${tMs + 40} --no-audio --out ${clip}`,
    { cwd: REPO, stdio: 'pipe' });
  const png = execSync(`ffmpeg -v error -ss 0 -i "${clip}" -frames:v 1 -f image2 -`, { maxBuffer: 32 * 1024 * 1024 });
  hashes[k] = crypto.createHash('md5').update(png).digest('hex');
  fs.unlinkSync(clip);
}

const prev = JSON.parse(fs.readFileSync(OUT, 'utf-8'));
const doc = {
  manifestKey,
  source: `re-based from the current TTS cache (${Object.keys(manifest.lines).length} voiced lines) + current engine, film 1920x1080@30, ${frames} frames / ${(durMs / 1000).toFixed(1)}s — visual-review 2026-12 baseline`,
  note: 're-based automatically when the TTS cache differs (see kaggle/render-film.ipynb cell 3)',
  ...hashes,
  prevSource: prev.source,
};
fs.writeFileSync(OUT, JSON.stringify(doc, null, 1));
console.log('frame-manifest re-based:', doc.source);
console.log('  manifestKey', manifestKey, '\n  first', hashes.first, '\n  mid', hashes.mid, '\n  last', hashes.last);
