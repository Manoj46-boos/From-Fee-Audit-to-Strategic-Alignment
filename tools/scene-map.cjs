/**
 * tools/scene-map.cjs — print the timeline's beat/scene map with global ms,
 * plus duration stats. Usage: node tools/scene-map.cjs [--json out.json]
 */
const path = require('node:path');
const fs = require('node:fs');
const { execSync } = require('node:child_process');

const REPO = path.resolve(__dirname, '..');
const BUILD = path.join(REPO, '.render-check-build');
if (!fs.existsSync(path.join(BUILD, 'director.js'))) {
  const files = ['theme', 'easing', 'effects', 'particles', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'scene-context', 'scene-props', 'scale-law', 'scenes-suite', 'scenes-audit',
    'analytics', 'script-data', 'timeline', 'director', 'thumbnail', 'shorts', 'beds', 'audio']
    .map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'));
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop',
    '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}
globalThis.document = { createElement: () => null };
globalThis.OffscreenCanvas = class { constructor() {} };
const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));

const manifest = { lines: {} };
const crypto = require('node:crypto');
const VO_STYLE_DELTAS = { neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 }, urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 } };
const CACHE = path.join(REPO, '.render-assets', 'tts');
SCRIPT.forEach((chapter, ci) => {
  chapter.beats.forEach((beat, bi) => {
    const style = VO_STYLE_DELTAS[beat.voStyle ?? 'neutral'] ?? VO_STYLE_DELTAS.neutral;
    splitSentences(beat.vo).forEach((text, si) => {
      const voice = beat.voice ?? 'en-GB-RyanNeural';
      const rate = -4 + (style.rate ?? 0);
      const pitch = (style.pitch ?? 0);
      const key = crypto.createHash('sha1').update(`${voice}|${rate}|${pitch}|${text}`).digest('hex').slice(0, 24);
      const json = path.join(CACHE, `${key}.json`);
      if (!fs.existsSync(json)) { console.error(`MISSING TTS ${ci}-${bi}-${si}`); return; }
      const meta = JSON.parse(fs.readFileSync(json, 'utf-8'));
      const mp3 = path.join(CACHE, `${key}.mp3`);
      const dur = Math.round(parseFloat(execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${mp3}"`).toString().trim()) * 1000);
      manifest.lines[`${ci}-${bi}-${si}`] = { key, durationMs: dur, words: meta.words };
    });
  });
});
const FPS = 30;
const tl = buildTimeline(manifest, FPS);
console.log(`timeline: ${(tl.durationMs / 60000).toFixed(2)} min · ${tl.beats.length} beats · ${tl.totalFrames} frames · ${Object.keys(manifest.lines).length} lines`);
const rows = [];
tl.beats.forEach((b, idx) => {
  const r = { i: idx, chapter: b.beat.chapterIdx ?? '', scene: b.beat.scene.type, startMs: Math.round(b.startMs), endMs: Math.round(b.endMs), durMs: Math.round(b.endMs - b.startMs), label: (b.beat.vo || '').slice(0, 60) };
  rows.push(r);
  console.log(`#${String(r.i).padStart(3)} ch${String(r.chapter).padStart(2)} ${r.scene.padEnd(16)} ${String(r.startMs).padStart(7)}→${String(r.endMs).padStart(7)} ${String(r.durMs).padStart(6)}ms  ${r.label}`);
});
console.log('chapter cards:', JSON.stringify(tl.chapterCards));
if (process.argv.includes('--json')) {
  const out = path.join(REPO, '.render-assets', 'scene-map.json');
  fs.writeFileSync(out, JSON.stringify({ durationMs: tl.durationMs, totalFrames: tl.totalFrames, chapterCards: tl.chapterCards, beats: rows }, null, 1));
  console.log('scene map → ' + out);
}
