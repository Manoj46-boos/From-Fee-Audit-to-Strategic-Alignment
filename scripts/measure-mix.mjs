/**
 * measure-mix.mjs — U-8 (fix-run 2026-12): render the film's MUSIC MATERIAL
 * (the Marble Hall beds, no VO — the TTS cache is not present in this
 * environment) through the production renderMix path, and write it out for
 * loudness measurement (ffmpeg ebur128 → integrated LUFS + LRA).
 *
 * This is the same mix the production render assembles (same bed loader,
 * same tiler, same ducking grid); only the voice events are absent, which
 * is exactly the "material" measurement the review ran (beds material
 * -14.4 LUFS / LRA 1.7). Usage:
 *
 *   node scripts/measure-mix.mjs --out /tmp/mix-before.wav
 */
import path from 'node:path';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = arg('out', '/tmp/mix.wav');

// the browser shims the mix needs (same class of shim render-clip-premium.mjs installs)
globalThis.AudioContext = class {
  constructor() { this.sampleRate = 48000; }
  createBuffer(ch, frames, rate) {
    const self = this;
    return {
      length: frames, sampleRate: rate, duration: frames / rate,
      getChannelData: (c) => {
        this._ch = this._ch || {};
        if (!this._ch[c]) this._ch[c] = new Float32Array(frames);
        return this._ch[c];
      },
    };
  }
};
globalThis.OffscreenCanvas = class { constructor(w, h) {} };
globalThis.document = { createElement: () => ({}) };

if (!fs.existsSync(path.join(BUILD, 'audio.js'))) {
  const files = ['audio', 'sf2', 'midi-export', 'beds', 'score', 'script-data', 'timeline', 'easing', 'analytics']
    .map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts')).filter((f) => fs.existsSync(f));
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop',
    '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}
// the timeline build needs the scene modules too (buildTimeline pulls beat data)
if (!fs.existsSync(path.join(BUILD, 'director.js'))) {
  const files = ['theme', 'easing', 'effects', 'score', 'audio', 'sf2', 'beds', 'particles', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'scene-context', 'scene-props', 'scale-law', 'scenes-suite', 'scenes-audit',
    'analytics', 'script-data', 'timeline', 'director', 'thumbnail', 'shorts', 'beds', 'audio']
    .map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts')).filter((f) => fs.existsSync(f));
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop',
    '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}

const bedsMod = await import(path.join(BUILD, 'beds.js'));
const audioMod = await import(path.join(BUILD, 'audio.js'));
const scriptMod = await import(path.join(BUILD, 'script-data.js'));
const easingMod = await import(path.join(BUILD, 'easing.js'));
const timelineMod = await import(path.join(BUILD, 'timeline.js'));

// the beds loader — the committed SF2 renders (same files the production mix loads)
bedsMod.setBedLoader(async (name) => {
  const f = path.join(REPO, 'public', 'beds', `${name}.wav`);
  if (!fs.existsSync(f)) return null;
  const raw = fs.readFileSync(f);
  return bedsMod.decodeWavPcm16(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
});

// the synthetic manifest (the harness's estimator — the same one the offline
// QA chain runs; word timings for the ducking grid)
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
scriptMod.SCRIPT.forEach((chapter, ci) => {
  chapter.beats.forEach((beat, bi) => {
    easingMod.splitSentences(beat.vo).forEach((text, si) => {
      const { words, durMs } = estWords(text);
      manifest.lines[`${ci}-${bi}-${si}`] = { key: `synthetic-${ci}-${bi}-${si}`, durationMs: durMs, words };
    });
  });
});
const tl = timelineMod.buildTimeline(manifest, 30);
console.log(`timeline: ${(tl.durationMs / 60000).toFixed(1)} min — mixing the material (no VO)…`);

const mix = await audioMod.renderMix({
  timeline: tl,
  voBuffers: new Map(), // the material measurement: no voice events
  bgmVolume: 0.55,
  voVolume: 0.95,
  onProgress: (f, label) => { if (Math.abs(f * 100 - Math.round(f * 100)) < 0.5) process.stdout.write(`  ${(f * 100).toFixed(0)}% ${label}\n`); },
});
const L = mix.getChannelData(0);
const R = mix.getChannelData(1);
fs.writeFileSync(OUT, Buffer.from(bedsMod.encodeWavPcm16(L, R, 48000)));
console.log(`written ${OUT} (${(L.length / 48000).toFixed(1)}s)`);
