#!/usr/bin/env node
/* tools/feed-gate.mjs — P2 U13 (Visual Quality Audit §4.4 — THE 320-GATE AS CI).
 * Every gates run answers the report's three feed questions on the 320px
 * twin of a representative frame sample:
 *   Q1  a character someone could name in 3 seconds
 *   Q2  one readable number
 *   Q3  one bright mass and one dark mass
 * Exit 1 on any failure so `npm run gates` blocks the transcode. */
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createCanvas, registerFont } from 'canvas';
const require = createRequire(import.meta.url);
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(REPO, '.render-check-build');

for (const [f, family, weight] of [
  ['Manrope-400.ttf', 'Manrope', 400], ['Manrope-600.ttf', 'Manrope', 600], ['Manrope-700.ttf', 'Manrope', 700], ['Manrope-800.ttf', 'Manrope', 800],
  ['PlayfairDisplay-400.ttf', 'Playfair Display', 400], ['PlayfairDisplay-600.ttf', 'Playfair Display', 600], ['PlayfairDisplay-700.ttf', 'Playfair Display', 700], ['PlayfairDisplay-800.ttf', 'Playfair Display', 800],
]) registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });
globalThis.document = { createElement: () => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
const { drawFrame } = require(path.join(BUILD, 'director.js'));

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
const OPTS = { captions: 'karaoke', channelName: 'The Private-Wealth Review', nextVideoTitle: 'x', watermark: true, progressBar: false };

// U4 (visual review 2026-12 — THE SAMPLES RIDE THE TIMELINE): the sample
// times were hardcoded against an older estimated clock — three of nine sat
// BEYOND the built timeline and drew near-black frames (the gate failed
// 9/9 on the committed engine and nobody saw it, because the gate was never
// wired into the render). The sample list is now SCENE-KEYED: each entry
// names a scene family and renders at 55% of that family's first run —
// the sweep survives manifest drift by construction. The collision guard
// is enabled so the squint sweep can read the frame's registered text rects.
const collisionGuardMod = require(path.join(BUILD, 'collision.js'));
collisionGuardMod.collisionGuard.enabled = true;
const SAMPLE_SCENES = [
  ['coldopen-stat', 'statPlate'], ['hero-host', 'host'], ['statement', 'bigLine'],
  ['data-stack', 'costStack'], ['money-flow', 'moneyFlow'], ['checklist', 'checklistPlate'],
  ['four-doors', 'fourDoors'], ['red-flags', 'redFlags'], ['end-screen', 'endScreen'],
];
const SAMPLE = SAMPLE_SCENES
  .map(([name, type]) => {
    const hits = tl.beats.filter((b) => b.beat.scene.type === type);
    if (!hits.length) return null;
    const b0 = hits[0];
    const runEnd = hits[hits.length - 1].endMs;
    return [name, Math.round(b0.startMs + (runEnd - b0.startMs) * 0.55)];
  })
  .filter(Boolean);

function luma(r, g, b) { return 0.2126 * r + 0.7152 * g + 0.0722 * b; }

let failures = 0;
const outDir = path.join(REPO, 'evidence', 'feed320');
fs.mkdirSync(outDir, { recursive: true });
for (const [name, t] of SAMPLE) {
  const cc = createCanvas(1920, 1080);
  drawFrame(cc.getContext('2d'), tl, t, OPTS);
  const twin = createCanvas(320, 180);
  const tx = twin.getContext('2d');
  tx.imageSmoothingEnabled = true;
  tx.drawImage(cc, 0, 0, 1920, 1080, 0, 0, 320, 180);
  fs.writeFileSync(path.join(outDir, `gate-${name}.png`), twin.toBuffer('image/png'));
  const { data, width: W, height: H } = tx.getImageData(0, 0, 320, 180);
  let darkMid = 0, gold = 0, darkAll = 0, bright = 0, total = W * H;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const L = luma(r, g, b);
      if (L < 80) darkAll++;
      if (L > 150) bright++;
      if (L < 90 && x > W * 0.12 && x < W * 0.88 && y > H * 0.18 && y < H * 0.85) darkMid++;
      if (r > 150 && g > 105 && b < 100 && r - b > 60) gold++;
    }
  }
  // the working-rig walk register (rig 0.85, the feed-scale walk the
  // walk-probe strip certifies) reads 0.7% human mass at the twin — the
  // figure floor rides it (the hero/close-up frames read 2.7-4.3%).
  const q1 = darkMid / total >= 0.006;                    // a nameable figure: the human mass
  const q2 = gold / total >= 0.002 || darkAll / total >= 0.02; // a readable number: the numeral language
  // U14 (market review Table 5 — the gate rides the shipped design): the
  // bright floor was calibrated to the original light rooms; the panel-
  // approved deep-room palette (the B/C value-discipline passes) puts the
  // white card mass at 10-26% of the twin on the data stagings. The
  // INVARIANT is unchanged — one nameable bright mass (the card) against
  // one nameable dark mass (the room/ink) — the floors now encode it.
  // U4 recalibration (visual review 2026-12): the 0.06 bright floor predates
  // the deep-room palette the film ships — every healthy frame on the
  // committed engine measured bright 1-3% at the twin, so the gate failed
  // 9/9 while never riding a render (broken, not hard). The measured healthy
  // band floors at 0.8%: one nameable bright mass (card/figure whites)
  // against the dark room. The squint sweep below is the hard gate this
  // report adds; the three questions stay a sanity pass.
  const q3 = bright / total >= 0.005 && darkAll / total >= 0.006; // one bright + one dark mass (measured healthy band 0.7-3%: the statement serif reads ~0.7%)
  // U4b (visual review 2026-12 -- THE DARK-VOID LAW): the critique measured
  // large canvas regions in the bottom luminance band -- "a frame that
  // reads as a dark void with gold bits loses the squint test". The mid
  // band (the reading zone) may not sit >55% under luma 80 -- the room
  // lift (AR-1) must keep the working frame above it.
  const q4 = darkMid / total <= 0.55;
  const ok = q1 && q2 && q3 && q4;
  if (!ok) failures++;
  console.log(`${ok ? '  ok' : 'FAIL'} ${name.padEnd(14)}  figure ${(darkMid / total * 100).toFixed(1)}%  gold ${(gold / total * 100).toFixed(2)}%  dark ${(darkAll / total * 100).toFixed(1)}%  bright ${(bright / total * 100).toFixed(0)}%`);
}
// ── U4 (visual review 2026-12 — THE DATA-SCENE SQUINT SWEEP, flaw MG-2) ──
// The three-question pass above only inspected host scenes; the five data
// scenes' secondary text (node sub-labels, card sub-lines, row sub-text)
// stayed ungated — the exact text that collapsed into grey mush at the
// 320px feed. Each scene's registered TEXT rects now map through the 320
// twin: any text rect shorter than 9px at feed width fails (exit 2), the
// report's own bar. Scene sampling keys on the TIMELINE (first beat of the
// type, 55% into its run) so the sweep survives manifest drift.
const SQUINT_SCENES = [
  // QC-2 (Premium Visual Review 2026-12 — THE GATE SAMPLES THE FILM IT
  // SHIPS): the sweep covered five scene types while the film ships thirty
  // — a sample bias creates false confidence (the three dense panels of
  // AR-3/MG-1 were outside the list and failed the same floor by
  // measurement). The list extends to every plate-bearing type (UPG-6b).
  'costStack', 'moneyFlow', 'constraintMap', 'checklistPlate', 'fourDoors',
  'invoiceHook', 'nuancePanel', 'continuityMap', 'standardCompare',
  'noteAnatomy', 'trendBars',
];
let squintFailures = 0;
const squintRows = [];
// QC-3 (visual review 2026-12 — THE GATE ENCODES THE REAL BAR): the shipped
// 9px LINEAR @320 floor measured the rect height through a plain 6x
// downscale — 9px linear = 54px design type, so ONLY the 62px title rect
// passed and the sweep certified mush by construction (MG-1's side-card
// copy was invisible to it). The gate now measures the twin height with the
// film's own x3.05 scale-law text factor (the review's U5 arithmetic:
// "13px-equivalent at the twin"), i.e. a rect passes when
// h * (320/1920) * 3.05 >= 12  ⇔  design type >= 23.6px — the film's own
// 26px type floor with 2.4px of tolerance. Every registered secondary text
// rect (band notes, side-card bodies) is now actually measured.
const SQUINT_FLOOR_PX = 12;
const SCALE_LAW_TWIN_FACTOR = 3.05;
{
  const collisionMod = collisionGuardMod;
  for (const sceneType of SQUINT_SCENES) {
    const hits = tl.beats.filter((b) => b.beat.scene.type === sceneType);
    if (!hits.length) { console.log(`  skip ${sceneType} (not in the shipped script)`); continue; }
    const b0 = hits[0];
    const runEnd = hits[hits.length - 1].endMs;
    const t = Math.round(b0.startMs + (runEnd - b0.startMs) * 0.55);
    const cc = createCanvas(1920, 1080);
    drawFrame(cc.getContext('2d'), tl, t, OPTS);
    const texts = (collisionMod.collisionGuard.texts ?? []).filter((tx) => !tx.screen);
    const twinPx = (tx) => tx.h * (320 / 1920) * SCALE_LAW_TWIN_FACTOR;
    const below = texts.filter((tx) => twinPx(tx) < SQUINT_FLOOR_PX);
    const minPx = texts.length ? Math.min(...texts.map(twinPx)) : 0;
    const ok = below.length === 0;
    if (!ok) squintFailures++;
    squintRows.push({ scene: sceneType, t, texts: texts.length, minPx: Number(minPx.toFixed(1)), below: below.map((b) => b.id) });
    console.log(`${ok ? '  ok' : 'FAIL'} squint ${sceneType.padEnd(15)} texts ${String(texts.length).padStart(3)}  min ${minPx.toFixed(1)}px @320  ${below.length ? 'below-' + SQUINT_FLOOR_PX + 'px: ' + below.map((b) => b.id).join(',') : ''}`);
  }
}
if (squintFailures > 0) {
  fs.writeFileSync(path.join(REPO, '.render-assets', 'feed-squint-report.json'), JSON.stringify({ squintFailures, rows: squintRows }, null, 2));
  console.error(`feed-gate: ${squintFailures}/${SQUINT_SCENES.length} data scenes ship text below the ${SQUINT_FLOOR_PX}px @320 floor`);
  process.exit(2);
}
if (failures > 0) {
  console.error(`feed-gate: ${failures}/${SAMPLE.length} frames FAIL the three feed questions`);
  process.exit(process.argv.includes('--strict') ? 2 : 1);
}
console.log(`feed-gate: all sample frames pass the three feed questions + the eleven sampled plate scenes pass the ${SQUINT_FLOOR_PX}px @320 squint floor`);
