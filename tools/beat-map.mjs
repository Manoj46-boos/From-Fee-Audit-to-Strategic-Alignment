/**
 * beat-map.mjs — dump the estimated-timing beat map (scene key, type,
 * start/end seconds, group index) so evidence frames can target the exact
 * audit timestamps. Read-only harness; renders nothing.
 */
import path from 'node:path';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCanvas } from 'canvas';

const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');

if (!fs.existsSync(path.join(BUILD, 'director.js'))) {
  const files = ['theme', 'easing', 'effects', 'score', 'audio', 'sf2', 'beds', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'collision', 'scene-context', 'scene-props', 'scenes-suite', 'scenes-audit',
    'analytics', 'script-data', 'timeline', 'director']
    .map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'))
    .filter((f) => fs.existsSync(f));
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop',
    '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}
globalThis.document = { createElement: () => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));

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
const manifest = { lines: {} };
SCRIPT.forEach((chapter, ci) => {
  chapter.beats.forEach((beat, bi) => {
    splitSentences(beat.vo).forEach((text, si) => {
      const { words, durMs } = estWords(text);
      manifest.lines[`${ci}-${bi}-${si}`] = { key: `s-${ci}-${bi}-${si}`, durationMs: durMs, words };
    });
  });
});
const tl = buildTimeline(manifest, 30);
console.log(`total: ${(tl.durationMs / 60000).toFixed(2)} min · ${tl.beats.length} beats`);
for (const b of tl.beats) {
  const s = b.beat.scene;
  console.log(
    `${(b.startMs / 1000).toFixed(1)}s→${(b.endMs / 1000).toFixed(1)}s ` +
    `(${((b.endMs - b.startMs) / 1000).toFixed(1)}s) ` +
    `type=${s.type} key=${s.sceneKey ?? s.key ?? '-'} beat=${b.beat.key ?? '-'}`
  );
}
