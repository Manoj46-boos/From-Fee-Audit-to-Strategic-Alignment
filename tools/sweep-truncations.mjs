/**
 * sweep-truncations.mjs — U3 verification: render every scene key's mid
 * frame with the truncation gate in 'throw' mode and report any scene that
 * still ellipsizes or throws. The gate's law: no string ships clipped.
 *
 *   node tools/sweep-truncations.mjs
 */
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCanvas } from 'canvas';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');
const require = createRequire(import.meta.url);

// compile the engine (cached — rerun after any engine edit)
if (!fs.existsSync(path.join(BUILD, 'director.js'))) {
  const { execSync } = await import('node:child_process');
  const files = [
    'theme', 'easing', 'effects', 'score', 'audio', 'sf2', 'beds', 'particles', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'scene-context', 'scene-props', 'scale-law', 'scenes-suite', 'scenes-audit',
    'analytics', 'script-data', 'timeline', 'director', 'thumbnail', 'shorts',
  ].map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'));
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop',
    '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}

globalThis.document = { createElement: () => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

const scriptData = require(path.join(BUILD, 'script-data.js'));
const easing = require(path.join(BUILD, 'easing.js'));
const timelineMod = require(path.join(BUILD, 'timeline.js'));
const director = require(path.join(BUILD, 'director.js'));
const theme = require(path.join(BUILD, 'theme.js'));
theme.setTruncationMode('throw');

const { SCRIPT } = scriptData;
const { splitSentences } = easing;
const { buildTimeline } = timelineMod;
function estWords(text) {
  const words = text.split(/\s+/).filter(Boolean);
  const out = []; let t = 0;
  for (const w of words) { const d = Math.min(650, 180 + w.length * 38); out.push({ t: Math.round(t), d: Math.round(d), w }); t += d + 45; }
  return { words: out, durMs: Math.round(t) };
}
const manifest = { lines: {} };
SCRIPT.forEach((ch, ci) => ch.beats.forEach((beat, bi) => {
  splitSentences(beat.vo).forEach((text, si) => {
    const { words, durMs } = estWords(text);
    manifest.lines[`${ci}-${bi}-${si}`] = { key: `s-${ci}-${bi}-${si}`, durationMs: durMs, words };
  });
}));
const tl = buildTimeline(manifest, 30);

const seen = new Set();
const errs = [];
for (const b of tl.beats) {
  const key = `${b.beat.scene.type}:${b.beat.scene.sceneKey}`;
  if (seen.has(key)) continue;
  seen.add(key);
  const t = Math.round(b.startMs + (b.endMs - b.startMs) * 0.55);
  const cc = createCanvas(1920, 1080);
  director.sceneRenderErrors.length = 0;
  try {
    director.drawFrame(cc.getContext('2d'), tl, t, { captions: 'karaoke', channelName: 'x', nextVideoTitle: 'x', watermark: true });
  } catch (e) {
    errs.push(`${key} HARD: ${String(e.message).slice(0, 140)}`);
    continue;
  }
  for (const e of director.sceneRenderErrors) errs.push(`${e.scene}: ${e.message.slice(0, 140)}`);
}
console.log(`scene keys probed: ${seen.size}`);
console.log(errs.length ? errs.join('\n') : 'NO TRUNCATIONS / NO SCENE ERRORS anywhere in the sweep');
