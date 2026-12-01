/** tools/fresh-timeline.cjs — the FRESH timeline from the current script-data
 *  + the content-keyed TTS cache (identical construction to render-clip).
 *  Never trusts a cached manifest.json. Prints totals + a JSON scene map. */
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { execSync } = require('node:child_process');
const REPO = path.resolve(__dirname, '..');
const B = path.join(REPO, '.render-check-build');
if (!fs.existsSync(path.join(B, 'timeline.js'))) {
  const files = ['theme', 'easing', 'effects', 'particles', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'scene-context', 'scene-props', 'scale-law', 'scenes-suite', 'scenes-audit',
    'analytics', 'script-data', 'timeline', 'director', 'thumbnail', 'shorts', 'beds', 'audio']
    .map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'));
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', B, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop',
    '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}
global.document = { createElement: () => null };
global.OffscreenCanvas = class { constructor() {} };
const { SCRIPT } = require(path.join(B, 'script-data.js'));
const { splitSentences } = require(path.join(B, 'easing.js'));
const { buildTimeline } = require(path.join(B, 'timeline.js'));
const VS = { neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 }, urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 } };
const lines = {};
const beats = [];
SCRIPT.forEach((c, ci) => c.beats.forEach((b, bi) => {
  const st = VS[b.voStyle ?? 'neutral'] ?? VS.neutral;
  const sent = [];
  splitSentences(b.vo).forEach((t, si) => {
    const v = b.voice ?? 'en-GB-RyanNeural';
    const r = -4 + st.rate;
    const p = st.pitch;
    const k = crypto.createHash('sha1').update(`${v}|${r}|${p}|${t}`).digest('hex').slice(0, 24);
    const mp3 = path.join(REPO, '.render-assets', 'tts', k + '.mp3');
    if (!fs.existsSync(mp3)) throw new Error('missing TTS ' + ci + '-' + bi + '-' + si);
    const d = Math.round(parseFloat(execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 "${mp3}"`).toString().trim()) * 1000);
    lines[`${ci}-${bi}-${si}`] = { durationMs: d, words: [] };
    sent.push(d);
  });
  beats.push({ i: beats.length, scene: b.scene.type, key: b.scene.sceneKey, sentences: sent.length });
}));
const tl = buildTimeline({ lines }, 30);
console.log(`fresh: ${(tl.durationMs / 60000).toFixed(2)} min · ${tl.beats.length} beats · ${tl.totalFrames} frames`);
const map = tl.beats.map((b, i) => ({ i, scene: b.beat.scene.type, key: b.beat.scene.sceneKey, startMs: Math.round(b.startMs), endMs: Math.round(b.endMs) }));
fs.writeFileSync(path.join(REPO, '.render-assets', 'scene-map.json'), JSON.stringify({ durationMs: tl.durationMs, totalFrames: tl.totalFrames, chapterCards: tl.chapterCards, beats: map }, null, 1));
if (process.argv.includes('--seconds')) { console.log(Math.ceil(tl.durationMs / 1000)); return; }
if (process.argv.includes('--json-only')) return;
map.forEach((b) => {
  if (['costStack', 'auditSpine', 'statPlate', 'fourDoors', 'moneyFlow', 'commentPrompt', 'siloedAdvisers'].includes(b.scene)) console.log(b.i, b.scene, b.startMs, b.endMs);
});
