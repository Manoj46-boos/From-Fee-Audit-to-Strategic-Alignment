/**
 * scripts/render-clip.mjs — render a real test clip of the Suite film in
 * Node: the compiled engine draws every frame with node-canvas, the real
 * Edge-TTS voiceover + the Marble Hall score mix through renderMix, and
 * ffmpeg encodes the H.264 + muxes the audio. This is the offline judge
 * the studio's WebCodecs path mirrors frame-for-frame.
 *
 *   node scripts/render-clip.mjs --from 0 --to 12000 --out clip.mp4
 *   node scripts/render-clip.mjs --scene moneyFlow --pad 4000 --out clip.mp4
 *
 * Frames come from drawFrame() — the SAME function the browser renders —
 * so what you judge here is what YouTube will show.
 */
import path from 'node:path';
import fs from 'node:fs';
import { execSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createCanvas, registerFont } from 'canvas';

const require = createRequire(import.meta.url);
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');
const CACHE = path.join(REPO, '.render-assets', 'tts');

// ── engine compile (cached) ──
if (!fs.existsSync(path.join(BUILD, 'director.js'))) {
  const files = ['theme', 'easing', 'effects', 'score', 'audio', 'sf2', 'beds', 'particles', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'scene-context', 'scene-props', 'scale-law', 'scenes-suite', 'scenes-audit',
    'analytics', 'script-data', 'timeline', 'director', 'thumbnail', 'shorts', 'beds', 'audio']
    .map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'));
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop',
    '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}

// ── fonts ──
for (const [f, family, weight] of [
  ['Manrope-400.ttf', 'Manrope', 400], ['Manrope-500.ttf', 'Manrope', 500],
  ['Manrope-600.ttf', 'Manrope', 600], ['Manrope-700.ttf', 'Manrope', 700],
  ['Manrope-800.ttf', 'Manrope', 800],
  ['PlayfairDisplay-400.ttf', 'Playfair Display', 400],
  ['PlayfairDisplay-600.ttf', 'Playfair Display', 600],
  ['PlayfairDisplay-700.ttf', 'Playfair Display', 700],
  ['PlayfairDisplay-800.ttf', 'Playfair Display', 800],
  ['PlayfairDisplay-900.ttf', 'Playfair Display', 900],
]) {
  registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });
}

// ── browser shims ──
globalThis.document = { createElement: (tag) => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };
globalThis.AudioContext = class {
  constructor() { this.sampleRate = 48000; }
  createBuffer(ch, len, rate) {
    const chans = Array.from({ length: ch }, () => new Float32Array(len));
    let calls = 0;
    return {
      length: len,
      sampleRate: rate,
      getChannelData: (c) => chans[c] ?? new Float32Array(len),
      duration: len / rate,
    };
  }
  createGain() { return { gain: { value: 1 }, connect() {} }; }
  get destination() { return {}; }
};

const easing = require(path.join(BUILD, 'easing.js'));
const scriptData = require(path.join(BUILD, 'script-data.js'));
const timeline = require(path.join(BUILD, 'timeline.js'));
const director = require(path.join(BUILD, 'director.js'));

const audio = require(path.join(BUILD, 'audio.js'));
const beds = require(path.join(BUILD, 'beds.js'));
const effects = require(path.join(BUILD, 'effects.js'));

// ── U-04 + U-05 + U-13: THE GATES RIDE THE PRODUCTION RENDER ────────────────
// The audit's process bug: the type floor warned and shipped (F-02), the
// collision guard ran only in the QA harness (F-06), the runtime contract
// warned and shipped (F-10). Market-standard pipelines run the gates INSIDE
// the render so an un-checked frame cannot physically exist:
//   U-04 'throw' — a sub-floor font request stops the render.
//   U-05 guard  — every frame's layout registers with the guard; violations
//                 fail the render (exit 2) instead of shipping.
//   F-10 gate   — the timeline itself throws past the 16-minute band.
const { setTypeFloorMode, setTruncationMode } = require(path.join(BUILD, 'theme.js'));
const collisionMod = require(path.join(BUILD, 'collision.js'));
const { collisionGuard, collectViolations } = collisionMod;
setTypeFloorMode('throw');
setTruncationMode('throw');                    // U3: a truncated string fails the render
collisionGuard.enabled = true;                 // the judge rides along now

const { SCRIPT } = scriptData;
const { splitSentences } = easing;
const { buildTimeline } = timeline;
const { drawFrame } = director;
const { renderMix, VO_STYLE_DELTAS } = audio;
const { decodeWavPcm16, encodeWavPcm16, setBedLoader } = beds;

// ── rebuild the manifest from the TTS cache (exact durations via ffmpeg) ──
const VO_STYLE = {
  neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 },
  urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 },
};
function lineKey(voice, rate, pitch, text) {
  return require('node:crypto').createHash('sha1')
    .update(`${voice}|${rate}|${pitch}|${text}`).digest('hex').slice(0, 24);
}

function mp3Pcm(file) {
  // decode to headerless 16-bit mono PCM at 48k — the streaming WAV header
  // breaks the RIFF size parser, so we skip the container entirely
  const out = execSync(`ffmpeg -v error -i "${file}" -ac 1 -ar 48000 -f s16le -`, { maxBuffer: 64 * 1024 * 1024 });
  const samples = Math.floor(out.length / 2);
  const f32 = new Float32Array(samples);
  for (let i = 0; i < samples; i++) {
    const v = (out[i * 2] | (out[i * 2 + 1] << 8)) << 16 >> 16;
    f32[i] = v / 32768;
  }
  return f32;
}

function mp3DurationMs(file) {
  return mp3Pcm(file).length / 48; // 16-bit mono samples @48k → ms
}

// ── args ── (parsed BEFORE the manifest build: the P-3 gate reads --allow-estimated)
const args = process.argv.slice(2);
const argOf = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : dflt;
};

const manifest = { lines: {} };
const voFiles = new Map(); // lineId → mp3 path
let missing = 0;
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
      if (!fs.existsSync(mp3) || !fs.existsSync(json)) {
        missing++;
        console.warn(`MISSING TTS ${ci}-${bi}-${si}`);
        // P-3 (Market-Standard Visual Audit — THE SILENTLY-WRONG FILM): the
        // builder used to warn-and-continue; with an empty manifest the
        // timeline collapsed to pause-only beats and the render produced a
        // wrong film that still passed to upload. Offline preview renders
        // (--allow-estimated) fill the gap with the audit's estimated word
        // timings; every production render fails fast instead.
        if (args.includes('--allow-estimated')) {
          const { words, durMs } = estWords(text);
          manifest.lines[`${ci}-${bi}-${si}`] = { key: `est-${ci}-${bi}-${si}`, durationMs: durMs, words };
        }
        return;
      }
      const meta = JSON.parse(fs.readFileSync(json, 'utf-8'));
      const durMs = Math.round(mp3DurationMs(mp3));
      manifest.lines[`${ci}-${bi}-${si}`] = { key, durationMs: durMs, words: meta.words };
      voFiles.set(`${ci}-${bi}-${si}`, mp3);
    });
  });
});

// P-3 + P-5 (Market-Standard Visual Audit — FAIL FAST, BEFORE FRAME 0):
// the manifest must be completeness-gated and the final runtime computed
// BEFORE the ffmpeg spawn — a slower voice or longer prosody must stop the
// render in seconds, not at hour 2-3 with no fallback.
let expected = 0;
SCRIPT.forEach((chapter) => chapter.beats.forEach((beat) => {
  expected += splitSentences(beat.vo).length;
}));
const found = Object.keys(manifest.lines).length;
if (found < expected && !args.includes('--allow-estimated')) {
  console.error(`[manifest] ${expected - found}/${expected} voice lines missing - ` +
    'run scripts/tts-node.mjs first; refusing to render a wrong film');
  process.exit(3);
}

// the estimated-word-timing fallback (the audit's 13.8-min clock) — used
// only by --allow-estimated preview renders and the offline evidence path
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

const FPS = 30;
const tl = buildTimeline(manifest, FPS);

// ── PREMIUM PASS (retention & signature layer) ──────────────────────────────
// PP-1 audit-spine tracker · PP-2 receipt chip · PP-3 statement bloom ·
// PP-4 hold tick. Wraps the exported SCENES registry; no engine edit needed
// for the pass itself (the U3 sentence-settle rides in scenes-audit.ts).
// U2 (visual review 2026-12 — THE HEARTBEAT & SET-DRESSING PASS) rides the
// production chain: the review's own one-line install after the shipped
// pass — frieze rail, corner light shafts, floor inlay pulse, chain dots,
// row caret — the same layer the Kaggle notebook renders through.
const { installPremiumPass } = await import('./premium-pass.mjs');
installPremiumPass(BUILD, { require, path, chapterStarts: tl.chapters.map((c) => c.startMs) });
const { installPremiumPassV2 } = await import('./premium-pass-v2.mjs');
installPremiumPassV2(BUILD, { require, path });

console.log('chapter cards:', tl.chapterCards.map((c) => c.startMs).join(', '));
console.log(`timeline: ${(tl.durationMs / 60000).toFixed(2)} min · ${tl.beats.length} beats · ${tl.totalFrames} frames · ${Object.keys(manifest.lines).length} voiced lines`);
// P-5: the runtime gate, computed BEFORE frame 0 — the 16-minute throw can
// never fire at render hour 2-3 again.
if (tl.durationMs > 16 * 60_000) {
  console.error(`[runtime] projected ${(tl.durationMs / 60000).toFixed(1)} min crosses the 16-min gate - shorten the script before rendering`);
  process.exit(4);
}

// ── args (the canonical parse lives above the manifest builder) ──
let fromMs = parseInt(argOf('--from', '0'), 10);
let toMs = parseInt(argOf('--to', '12000'), 10);
const outArg = argOf('--out', 'clip.mp4');
const sceneArg = argOf('--scene', null);
if (sceneArg) {
  const hits = tl.beats.filter((b) => b.beat.scene.type === sceneArg);
  const b0 = hits[0];
  if (!b0) { console.error('no beat for scene ' + sceneArg); process.exit(1); }
  fromMs = Math.max(0, b0.startMs - 1200);
  const end = hits[hits.length - 1].endMs;
  toMs = end + 1500;
}
const W = parseInt(argOf('--w', '1920'), 10);
const H = parseInt(argOf('--h', '1080'), 10);
const noAudio = args.includes('--no-audio');
const mixOnly = args.includes('--mix-only');
const MIX_CACHE = path.join(REPO, '.render-assets', 'full-mix.wav');

const opts = {
  captions: 'karaoke',
  channelName: 'The Private-Wealth Review',
  nextVideoTitle: scriptData.NEXT_VIDEO_DEFAULT,
  watermark: true,
  progressBar: true,
};

const startFrame = Math.floor(fromMs / 1000 * FPS);
const endFrame = Math.min(tl.totalFrames, Math.ceil(toMs / 1000 * FPS));
const nFrames = endFrame - startFrame;
console.log(`render: ${nFrames} frames (${(fromMs / 1000).toFixed(1)}s → ${(toMs / 1000).toFixed(1)}s) · ${W}×${H}`);

// ── audio first (mix → wav, cached for every later clip) ──
if (!noAudio && !fs.existsSync(MIX_CACHE)) {
  console.log('mixing the FULL film audio once (cached to .render-assets/full-mix.wav)…');
  const voBuffers = new Map();
  for (const [lineId, mp3] of voFiles) {
    const f32 = mp3Pcm(mp3);
    voBuffers.set(lineId, {
      length: f32.length,
      sampleRate: 48000,
      getChannelData: (c) => (c === 0 ? f32 : f32),
      duration: f32.length / 48000,
    });
  }
  // the Suite's beds — none committed yet, the DSP fallback scores it
  setBedLoader(async (name) => {
    const f = path.join(REPO, 'public', 'beds', `${name}.wav`);
    if (!fs.existsSync(f)) return null;
    const raw = fs.readFileSync(f);
    return decodeWavPcm16(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  });
  // slice the mix to the clip window: mix the full film once (it's cheap at
  // 24k beds), then cut — audio stays sample-locked to the video
  const mix = await renderMix({
    timeline: tl,
    voBuffers,
    bgmVolume: 0.55,
    voVolume: 0.95,
    onProgress: (f, label) => { if (Math.abs(f * 100 - Math.round(f * 100)) < 0.005) process.stdout.write(`  mix ${(f * 100).toFixed(0)}% ${label}\n`); },
  });
  const L = mix.getChannelData(0);
  const R = mix.getChannelData(1);
  const wavBytes = encodeWavPcm16(L, R, 48000);
  fs.writeFileSync(MIX_CACHE, Buffer.from(wavBytes));
  console.log('full mix cached ✓');
}

// ── mix-only mode: cache the mix and exit ──
if (mixOnly) {
  console.log('mix-only: done');
  process.exit(0);
}

// ── video: drawFrame → raw RGB → ffmpeg ──
let canvas = createCanvas(W, H);
let ctx = canvas.getContext('2d');
ctx.imageSmoothingQuality = 'high';

const vOut = outArg.replace(/\.mp4$/, '.video.mp4');
const ff = spawn('ffmpeg', [
  '-y', '-v', 'error',
  '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(FPS),
  '-i', '-',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart',
  vOut,
], { stdio: ['pipe', 'inherit', 'inherit'] });

let drawn = 0;
let titleEdgeViolations = [];
// UPGRADE P10 (visual audit — THE GUARD THAT ACTUALLY GUARDS): the shipped
// verdict ran collectViolations() ONCE after the loop — it judged exactly
// ONE frame of 27,168 ("an un-checked frame cannot ship" was true of the
// last frame only). The registry now drains INSIDE the loop, every frame,
// tagged with its frame index; the post-loop verdict asserts the whole
// film. Per-kind budgets absorb the envelope false-positive classes
// (logged with their first 20 entries); a real contact class fails the
// render.
let allViolations = [];
const TITLE_EDGE_MIN_X = 40;   // the reading column's floor at the exact camera
const t0 = Date.now();
for (let f = startFrame; f < endFrame; f++) {
  drawFrame(ctx, tl, (f / FPS) * 1000, opts);
  // ── 4.4 TITLE-EDGE GATE (Market-Standard Visual Audit) ──
  // The audit's S-01/S-02 class: the kicker/headline column cropped at the
  // left frame edge by the reaction push + whip/drift stack — the shipped
  // guard EXEMPTED reaction windows from its exact-camera pass, so the
  // crop class slipped every sweep. This gate measures the registered
  // 'scene-title'/'scene-kicker' rects through the frame's EXACT camera
  // (effects.camState — published after the reaction block) and counts a
  // violation when the reading column maps left of x=40. The U1 amplitude
  // caps + the -80 clamp prove themselves here, per frame, every render.
  {
    const cam = effects.camState;
    if (cam && typeof cam.dx === 'number') {
      // camState.dx publishes camX*scale (the guard's convention); the
      // scene transform translates by camX unscaled, so recover camX first
      const camX = cam.scale ? cam.dx / cam.scale : cam.dx;
      for (const t of (collisionMod.collisionGuard.texts ?? [])) {
        if (t.screen) continue;
        if (t.id !== 'scene-title' && t.id !== 'scene-kicker') continue;
        const x0 = (t.x - 960) * cam.scale + 960 + camX;
        if (x0 < TITLE_EDGE_MIN_X) {
          titleEdgeViolations.push({ f, t: Math.round((f / FPS) * 1000), id: t.id, x0: Math.round(x0) });
        }
      }
    }
  }
  let buf = canvas.toBuffer('raw');
  if (buf.length !== W * H * 4) {
    // the canvas surface reset under memory pressure — recreate, redraw once
    canvas = createCanvas(W, H);
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    drawFrame(ctx, tl, (f / FPS) * 1000, opts);
    buf = canvas.toBuffer('raw');
  }
  // node-canvas raw buffer is BGRA premultiplied — convert to RGB
  const px = buf.length / 4;
  const rgb = Buffer.allocUnsafe(px * 3);
  for (let i = 0; i < px; i++) {
    rgb[i * 3] = buf[i * 4 + 2];
    rgb[i * 3 + 1] = buf[i * 4 + 1];
    rgb[i * 3 + 2] = buf[i * 4];
  }
  ff.stdin.write(rgb);
  // P10: drain the frame's guard registry BEFORE the next resetGuard —
  // this is the frame the violation belongs to, not the film's last frame.
  for (const v of collectViolations()) allViolations.push({ ...v, frame: f });
  // backpressure: ffmpeg encodes slower than we render — wait for the pipe
  // to drain or node's write queue balloons into an OOM kill (~frame 500)
  if (ff.stdin.writableNeedDrain) {
    await new Promise((res) => ff.stdin.once('drain', res));
  }
  drawn++;
  if (drawn % 30 === 0) {
    const rate = drawn / ((Date.now() - t0) / 1000);
    process.stdout.write(`\r  frame ${drawn}/${nFrames} · ${rate.toFixed(1)} fps · eta ${(((nFrames - drawn) / rate) / 60).toFixed(1)} min   `);
  }
}
await new Promise((res) => ff.stdin.end(res));
await new Promise((res) => ff.on('close', res));
console.log(`\nvideo ✓ (${drawn} frames in ${((Date.now() - t0) / 1000 / 60).toFixed(1)} min)`);

// ── U-05/U-13/P10: the guard's verdict — fail the render, not the viewer ──
{
  // P10: the per-frame sweep is the verdict now. Two residual classes ride
  // budgets (logged, not fatal): the ±149px WALKING-BAND envelope grazing
  // nearby content at shallow depth (the band models the leg-swing zone —
  // at rest the ink is ±50), and the same band's worst-case-camera edge
  // entries. A DEEP host overlap (>= 40px — a body genuinely on content,
  // the F5 class the negative test measured at depth 73) has no budget and
  // fails the render. Non-envelope edge entries (reading columns) also
  // fail — the title-edge gate owns those separately.
  // U-7c (fix-run 2026-12 — THE HARDER RULE): 40 -> 12. A body genuinely
  // ON content counts from 12px of depth — the F5 class the negative test
  // measured at 73. Safe to harden now that the figure envelopes register
  // the DRAWN torso (56 rig units) instead of the ±88 budget band: the
  // phantom grazes the old depth hid are gone, so what remains at >=12px
  // is real contact.
  const hostHardDepth = 12;
  const byKind = {};
  const hard = [];
  for (const v of allViolations) {
    const k = String(v.kind ?? v.rule ?? 'other');
    byKind[k] = (byKind[k] ?? 0) + 1;
    const env = String(v.id ?? '').startsWith('hostBody') || String(v.id ?? '').startsWith('stickman@');
    if (k === 'host' && v.depth < hostHardDepth) continue;       // envelope graze class
    if (k === 'host' && String(v.id ?? '').startsWith('hostBodyWalk')) continue; // the exit/entry stride transit (the walker fades as it crosses)
    if (k === 'edge' && env) continue;                            // walking band at the camera worst case
    if (k === 'edge' && ['headline', 'scene-title', 'scene-kicker'].includes(String(v.id ?? ''))) continue; // the title-edge gate owns the reading column (own threshold + exit 6)
    hard.push(v);
  }
  if (hard.length) {
    fs.writeFileSync(outArg.replace(/\.mp4$/, '.violations.json'), JSON.stringify({
      total: allViolations.length,
      byKind,
      hard: hard.slice(0, 20),
      budgets: { hostShallowDepth: hostHardDepth, envelopeEdge: 'budgeted' },
    }, null, 1));
    console.error(`[guard] ${hard.length} hard violations (${allViolations.length} raw, byKind ${JSON.stringify(byKind)}) - see .violations.json`);
    process.exitCode = 2;                        // fail the render, not the viewer
  } else if (allViolations.length) {
    console.log(`[guard] per-frame sweep: ${allViolations.length} raw entries, all inside the envelope-graze budgets (${JSON.stringify(byKind)})`);
  } else {
    console.log('[guard] per-frame sweep: 0 violations across the film');
  }
}

// ── 4.4 TITLE-EDGE GATE verdict (Market-Standard Visual Audit §4.4) ──────
{
  if (titleEdgeViolations.length) {
    fs.writeFileSync(outArg.replace(/\.mp4$/, '.title-edge.json'), JSON.stringify(titleEdgeViolations, null, 1));
    console.error(`[title-edge] ${titleEdgeViolations.length} frame(s) mapped the reading column left of x=${TITLE_EDGE_MIN_X} - see .title-edge.json`);
    process.exitCode = 6;                        // the title-edge gate
  } else if (endFrame - startFrame > 300) {
    console.log('[title-edge] clean - the reading column held x >= 40 at the exact camera');
  }
}

// ── 4.3 NOVELTY GATE (Market-Standard Visual Audit §4.3) ─────────────────
// The retention pacing upgrade: the novelty audit runs as a HARD gate on
// the full render (not as an advisory tool) — a >=3s static window fails
// the upload path exactly like the collision guard does (exit 7).
{
  const coveredAll = fromMs === 0 && endFrame >= tl.totalFrames - 2;
  if (coveredAll && !args.includes('--skip-novelty')) {
    console.log('novelty gate: auditing the rendered timeline (3s static window = fail)…');
    try {
      execSync('node tools/novelty-audit.mjs --out .render-assets/novelty-report.json',
        { stdio: 'inherit', cwd: REPO });
      console.log('novelty gate: clean');
    } catch {
      console.error('[novelty] dead windows found - the upload path fails (exit 7)');
      process.exitCode = 7;
    }
  }
}

// ── U4 (visual review 2026-12 — THE 320PX SQUINT GATE RIDES PRODUCTION) ──
// MG-2's class: secondary text legible at 1080p, grey mush at the 320px
// feed where most impressions happen. The gate sweeps the five data
// scenes' registered text rects and fails (exit 8) when any maps below
// 9px at the 320 twin — the same bar the studio pass runs, now on every
// production render, next to the novelty gate. Full renders only (the
// novelty gate's own condition): a clip render is not a film verdict.
{
  const coveredAll = fromMs === 0 && endFrame >= tl.totalFrames - 2;
  if (coveredAll) {
    try {
      execSync('node tools/feed-gate.mjs --strict', { stdio: 'inherit', cwd: REPO });
    } catch {
      console.error('[feed] 320px squint gate failed');
      process.exitCode = process.exitCode || 8;
    }
  }
}

// ── UPG-5 (Premium Visual Review 2026-12 — THE PACING GATE AS A HARD
// RENDER GATE): the pixel-measured pacing audit rides every full production
// render, exactly like the novelty gate — a beat below the motion floor
// (SOFT < 2.5 mean delta, DEAD < 1.2) fails the upload path (exit 9). The
// audit builds the production timeline (real TTS durations) itself and
// measures through the premium-pass pixel path.
{
  const coveredAll = fromMs === 0 && endFrame >= tl.totalFrames - 2;
  if (coveredAll) {
    console.log('pacing gate: auditing the rendered timeline (beat motion floor)…');
    try {
      execSync('node tools/pacing-audit.mjs .render-assets/pacing-report.csv',
        { stdio: 'inherit', cwd: REPO });
      console.log('pacing gate: clean');
    } catch {
      console.error('[pacing] a beat fell below the motion floor - the upload path fails (exit 9)');
      process.exitCode = 9;
    }
  }
}

// ── R-10 (market-standard visual audit): THE GATE THAT CATCHES SILENT SCENES ─
// director.ts counts every scene drawer that threw and fell back to a bare
// background (PANEL-9 R5), but nothing FAILED the render on it — a whole
// scene could render as a bare room for 25,020 frames and still ship with
// exit 0. The clip runner now lists the silent scenes and fails with exit 5:
// a film can never again ship a scene the viewer never saw.
{
  const errs = director.sceneRenderErrors ?? [];
  if (errs.length) {
    console.error(`[scenes] ${errs.length} scene(s) fell back to a bare background:`);
    for (const e of errs) console.error(`  - ${e.scene}: ${String(e.message).slice(0, 160)}`);
    process.exitCode = 5;                        // the silent-scene gate
  }
}

// ── QC-1 (Premium Visual Review 2026-12 — A FAILED RENDER NEVER MUXES):
// the guard verdict sets exit 2 AFTER the ffmpeg loop and the mux still ran
// — a flagged render encoded, muxed and saved as film.mp4 ("gates that warn
// are gates that get ignored at midnight"). Any gate failure now aborts
// BEFORE the mux: no film file is written from a failed render.
// --gate-drill: the fire drill — forces the guard-failure branch so the
// abort-before-mux path is verifiable without waiting for a real violation.
if (args.includes('--gate-drill')) {
  console.error('[guard] drill: 1 hard violation injected (fire drill)');
  process.exitCode = 2;
}
if (process.exitCode !== undefined && process.exitCode !== 0) {
  console.error(`[mux] a gate failed (exit ${process.exitCode}) - the render aborts before mux; no film file is written`);
  try { fs.unlinkSync(vOut); } catch { /* the video-only intermediate may not exist */ }
  process.exit(process.exitCode);
}

// ── mux (audio sliced from the cached full mix) ──
const wavPath = outArg.replace(/\.mp4$/, '.wav');
if (!noAudio && fs.existsSync(MIX_CACHE)) {
  // slice the cached mix to the clip window: 44-byte WAV header + PCM16
  const mixBytes = fs.readFileSync(MIX_CACHE);
  const s0 = 44 + Math.floor(fromMs / 1000 * 48000) * 4;
  const s1 = 44 + Math.min(mixBytes.length - 44, Math.ceil(toMs / 1000 * 48000) * 4);
  const dataLen = s1 - s0;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataLen, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(2, 22); // stereo
  header.writeUInt32LE(48000, 24);
  header.writeUInt32LE(48000 * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataLen, 40);
  fs.writeFileSync(wavPath, Buffer.concat([header, mixBytes.subarray(s0, s1)]));
}
if (!noAudio && fs.existsSync(wavPath)) {
  execSync(`ffmpeg -y -v error -i "${vOut}" -i "${wavPath}" -c:v copy -c:a aac -b:a 256k -shortest "${outArg}"`);
  fs.unlinkSync(vOut);
  fs.unlinkSync(wavPath);
  console.log(`✓ ${outArg}`);
} else {
  fs.renameSync(vOut, outArg);
  console.log(`✓ ${outArg} (no audio)`);
}
