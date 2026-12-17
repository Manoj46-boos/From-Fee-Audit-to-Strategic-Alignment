/**
 * tools/run-audit.mjs — which sceneKey runs exceed the 12s group cap?
 * Prints every run (consecutive beats sharing a sceneKey) whose duration
 * crosses SCENE_CAP_MS = 12000: those are the runs whose groups RE-SPLIT
 * at sentence seams, i.e. the drawers whose builds keyed on the group
 * clock g.t wipe their finished content mid-run (the self-erase class).
 * Evidence for Upgrade 2 (run-clock discipline) of the visual review.
 *
 *   node tools/run-audit.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');
const CACHE = path.join(REPO, '.render-assets', 'tts');
const require = createRequire(import.meta.url);

const easing = require(path.join(BUILD, 'easing.js'));
const scriptData = require(path.join(BUILD, 'script-data.js'));
const timeline = require(path.join(BUILD, 'timeline.js'));

const { SCRIPT } = scriptData;
const { splitSentences } = easing;
const { buildTimeline } = timeline;

const manifest = { lines: {} };
const VO_STYLE = {
  neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 },
  urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 },
};
const lineKey = (voice, rate, pitch, text) =>
  require('node:crypto').createHash('sha1').update(`${voice}|${rate}|${pitch}|${text}`).digest('hex').slice(0, 24);
const mp3DurationMs = (file) =>
  Math.floor(execSync(`ffmpeg -v error -i "${file}" -ac 1 -ar 48000 -f s16le -`, { maxBuffer: 64 * 1024 * 1024 }).length / 2) / 48;

SCRIPT.forEach((chapter, ci) => {
  chapter.beats.forEach((beat, bi) => {
    const style = VO_STYLE[beat.voStyle ?? 'neutral'] ?? VO_STYLE.neutral;
    splitSentences(beat.vo).forEach((text, si) => {
      const voice = beat.voice ?? 'en-GB-RyanNeural';
      const rate = -4 + (style.rate ?? 0);
      const pitch = (style.pitch ?? 0);
      const key = lineKey(voice, rate, pitch, text);
      const mp3 = path.join(CACHE, `${key}.mp3`);
      const json = path.join(CACHE, `${key}.json`);
      if (!fs.existsSync(mp3) || !fs.existsSync(json)) return;
      const meta = JSON.parse(fs.readFileSync(json, 'utf-8'));
      manifest.lines[`${ci}-${bi}-${si}`] = { key, durationMs: Math.round(mp3DurationMs(mp3)), words: meta.words };
    });
  });
});

const FPS = 30;
const tl = buildTimeline(manifest, FPS);

// walk consecutive beats sharing a sceneKey → runs
const runs = [];
let i = 0;
while (i < tl.beats.length) {
  const key = tl.beats[i].beat.scene.sceneKey;
  const type = tl.beats[i].beat.scene.type;
  let end = i;
  while (end + 1 < tl.beats.length && tl.beats[end + 1].beat.scene.sceneKey === key) end++;
  const startMs = tl.beats[i].startMs;
  const endMs = tl.beats[end].endMs;
  runs.push({ key, type, startMs, endMs, durMs: endMs - startMs, beats: end - i + 1 });
  i = end + 1;
}

const long = runs.filter((r) => r.durMs > 12000).sort((a, b) => b.durMs - a.durMs);
console.log(`timeline ${tl.beats.length} beats · ${(tl.durationMs / 60000).toFixed(2)} min · ${runs.length} runs`);
console.log(`\nRuns > 12s (${long.length}) — g.t-keyed builds self-erase inside these:`);
for (const r of long) {
  const t0 = new Date(r.startMs).toISOString().substring(14, 22);
  const t1 = new Date(r.endMs).toISOString().substring(14, 22);
  console.log(`  ${r.key.padEnd(22)} type=${String(r.type).padEnd(16)} ${t0}→${t1}  ${(r.durMs / 1000).toFixed(1)}s  (${r.beats} beats)`);
}
console.log(`\nAll run durations (s): ${runs.map((r) => (r.durMs / 1000).toFixed(1)).join(' ')}`);
