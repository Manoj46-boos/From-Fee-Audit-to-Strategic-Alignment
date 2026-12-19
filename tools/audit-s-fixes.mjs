/**
 * audit-s-fixes — renders the Market-Standard Visual Audit ("The Counsellor
 * Film") S1-S10 BEFORE/AFTER evidence set + the numeric probes the audit is
 * gated on. Run it twice — once on the shipped engine (--prefix BEFORE) and
 * once on the fixed engine (--prefix AFTER) — the two runs must use the same
 * synthetic manifest, poses, rigs, seeds and clocks so every pair is a
 * controlled A/B.
 *
 * Geometry probes read the collision registry (guardRects/guardCamera — the
 * design-space rects the scenes themselves register: rows, cards, contact
 * hands, pointAt fingertips), so they measure the STAGING, independent of the
 * camera state. Ink probes measure the rendered pixels. Both print and save
 * to <prefix>_probes.txt.
 *
 * Evidence cards (PNG, named <prefix>_S<finding>_<slug>.png):
 *   S1_staging_*   — the Suite's edge-anchored host stagings (a clipped
 *                    presenter is a composition bug class, not a style).
 *   S2_contact_*   — the contact verbs wired or idle (the fingertip parks in
 *                    the panel's 40-60px clearance band when wired).
 *   S3_plates_*    — the hero plates filled or hollow.
 *   S4_build_*     — the multi-beat builds at the beat seams (the reset).
 *   S5_notezone    — statPlate's arithmetic caveat vs the figure's head zone.
 *   S6_seal        — endScreen's seal vs the teaser title.
 *   S7_doors_*     — fourDoors / moneyFlow scanned across the beat (clipping).
 *   S8_staging_grid— the 25 host beats' staging grid.
 *   S9_halo        — the key-light pool on a data scene.
 *   S10_motion_*   — a host beat's body-motion strip.
 *
 * Usage: node tools/audit-s-fixes.mjs --prefix BEFORE --out <abs dir> [--rebuild]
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
const arg = (n, d = undefined) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const flag = (n) => process.argv.includes(`--${n}`);
const PREFIX = arg('prefix', 'BEFORE');
const OUTDIR = arg('out', '/tmp/audit-s-evidence');
fs.mkdirSync(OUTDIR, { recursive: true });

const engineSrc = [
  'theme', 'easing', 'effects', 'score', 'audio', 'sf2', 'beds', 'particles', 'stickman', 'stickman-v2', 'charts', 'textfx',
  'collision', 'scene-context', 'scene-props', 'scenes-suite', 'scenes-audit',
  'analytics', 'script-data', 'timeline', 'director', 'thumbnail', 'shorts',
].map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts')).filter((f) => fs.existsSync(f));
const buildStamp = path.join(BUILD, 'director.js');
const srcNewest = Math.max(...engineSrc.map((f) => fs.statSync(f).mtimeMs));
const buildStale = !fs.existsSync(buildStamp) || fs.statSync(buildStamp).mtimeMs < srcNewest;
if (flag('rebuild') || buildStale) {
  execSync(['node_modules/.bin/tsc', ...engineSrc,
    '--outDir', BUILD, '--module', 'commonjs', '--moduleResolution', 'node',
    '--target', 'es2022', '--skipLibCheck', '--esModuleInterop', '--resolveJsonModule'].join(' '),
    { stdio: 'inherit', cwd: REPO });
  // the compiled director's mtime must exceed the newest source mtime, or the
  // next run in this same second re-triggers a rebuild
  const now = Date.now() / 1000 + 5;
  fs.utimesSync(buildStamp, now, now);
}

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
const guard = require(path.join(BUILD, 'collision.js'));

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
SCRIPT.forEach((chapter, ci) => chapter.beats.forEach((beat, bi) => {
  splitSentences(beat.vo).forEach((text, si) => {
    const { words, durMs } = estWords(text);
    manifest.lines[`${ci}-${bi}-${si}`] = { key: `s-${ci}-${bi}-${si}`, durationMs: durMs, words };
  });
}));
const tl = buildTimeline(manifest, 30);
const OPTS = { captions: 'karaoke', channelName: 'The Private-Wealth Review', nextVideoTitle: 'The Fee Map: The Five Questions to Ask Before Your Next Review', watermark: true, progressBar: true };
const W = 1920, H = 1080;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');

const probe = [];
function say(s) { probe.push(s); console.log(s); }
function save(name) {
  const p = path.join(OUTDIR, `${PREFIX}_${name}.png`);
  fs.writeFileSync(p, canvas.toBuffer('image/png'));
  console.log('saved', `${PREFIX}_${name}.png`);
  return p;
}

/** Draw one frame with the guard registry armed (so probes read the scenes'
 *  own registered rects), then grab the pixels. */
function frame(tMs) {
  guard.collisionGuard.enabled = true;
  drawFrame(ctx, tl, Math.round(tMs), OPTS);
  return ctx.getImageData(0, 0, W, H);
}

// ── registry helpers (design-space, exact) ──────────────────────────────────
const rects = () => guard.guardRects();
function camXform(x, y) {
  const cam = guard.guardCamera();
  if (!cam) return { x, y, s: 1 };
  return { x: (x - 960) * cam.scale + 960 + cam.dx, y: (y - 540) * cam.scale + 540 + cam.dy, s: cam.scale };
}
function findRect(prefix) {
  return rects().find((r) => r.id.startsWith(prefix)) ?? null;
}
function unionRects(prefix) {
  const rs = rects().filter((r) => r.id.startsWith(prefix));
  if (!rs.length) return null;
  const x0 = Math.min(...rs.map((r) => r.x));
  const y0 = Math.min(...rs.map((r) => r.y));
  const x1 = Math.max(...rs.map((r) => r.x + r.w));
  const y1 = Math.max(...rs.map((r) => r.y + r.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
/** the side/main figure's design-space anchor, parsed from its feet band */
function figurePos() {
  const r = findRect('hostBody@') ?? findRect('stickman@');
  if (!r) return null;
  const m = r.id.match(/@(-?\d+),(-?\d+)/);
  return m ? { x: +m[1], y: +m[2] } : null;
}
/** the contact/pointAt hand's design-space anchor, parsed from its rect */
function fingertip() {
  const r = findRect('point@') ?? findRect('contact@');
  if (!r) return null;
  const m = r.id.match(/@(-?\d+),(-?\d+)/);
  return m ? { x: +m[1], y: +m[2], rect: r } : null;
}

// ── pixel detectors ─────────────────────────────────────────────────────────
const isIvory = (r, g, b) => r > 228 && g > 220 && b > 200 && (r - b) > 8 && (r - b) < 42 && Math.abs(r - g) < 16;
const isGold = (r, g, b) => r > 180 && g > 140 && b < 185 && (r - b) > 40;
const isNoteInk = (r, g, b) => r > 92 && r < 170 && g > 105 && g < 180 && b > 118 && b < 195 && (b - r) > 8;
const lum = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];

function countInk(d, px0, py0, pred) {
  let n = 0;
  for (let yy = 0; yy < d.height; yy++) {
    for (let xx = 0; xx < d.width; xx++) {
      const i = (yy * d.width + xx) * 4;
      if (pred(d.data[i], d.data[i + 1], d.data[i + 2])) n++;
    }
  }
  void px0; void py0;
  return n;
}
function screenBand(d, x0, y0, x1, y1) {
  // crop a design-space band out of the full-frame pixels via the camera
  const p0 = camXform(x0, y0), p1 = camXform(x1, y1);
  const cx0 = Math.max(0, Math.round(Math.min(p0.x, p1.x))), cy0 = Math.max(0, Math.round(Math.min(p0.y, p1.y)));
  const cx1 = Math.min(W, Math.round(Math.max(p0.x, p1.x))), cy1 = Math.min(H, Math.round(Math.max(p0.y, p1.y)));
  const out = { data: new Uint8ClampedArray((cy1 - cy0) * (cx1 - cx0) * 4), width: cx1 - cx0, height: cy1 - cy0 };
  for (let yy = 0; yy < out.height; yy++) {
    for (let xx = 0; xx < out.width; xx++) {
      const si = ((cy0 + yy) * W + (cx0 + xx)) * 4;
      const di = (yy * out.width + xx) * 4;
      out.data[di] = d.data[si]; out.data[di + 1] = d.data[si + 1]; out.data[di + 2] = d.data[si + 2]; out.data[di + 3] = d.data[si + 3];
    }
  }
  return out;
}

// ═══ S1 — THE EDGE-ANCHORED STAGING LAW ═════════════════════════════════════
say('── S1 STAGING — the presenter fully inside the frame ──');
const S1_SHOTS = [
  ['S1_staging_c2stack', 195000],
  ['S1_staging_hook50k', 42000],
  ['S1_staging_hookspine', 145000],
  ['S1_staging_c2feebase', 252000],
];
for (const [name, t] of S1_SHOTS) {
  const d = frame(t);
  save(name);
  const fig = figurePos();
  // screen-space: rightmost strong-ivory ink on the frame's right half
  let mx = -1;
  for (let yy = 240; yy < 820; yy++) {
    for (let xx = Math.round(W * 0.5); xx < W; xx++) {
      const i = (yy * W + xx) * 4;
      if (isIvory(d.data[i], d.data[i + 1], d.data[i + 2])) mx = Math.max(mx, xx);
    }
  }
  const air = mx >= 0 ? W - mx : -1;
  say(`${name}: host anchor x=${fig ? fig.x : '?'} (design), figure ink right edge screen x=${mx}, air=${air}px ${air >= 0 && air < 3 ? '  <-- CLIPPED BY THE FRAME EDGE' : air < 60 ? '  <-- NO AIR (the gesture leans past the safe edge)' : ''}`);
}

// ═══ S2 — THE CONTACT VERBS ═════════════════════════════════════════════════
say('── S2 CONTACT — the hand lands on the presented panel ──');
const S2_SHOTS = [
  ['S2_contact_c2stack', 195000, 'row:'],
  ['S2_contact_c2feebase', 252000, 'check-'],
  ['S2_contact_hookinvoice', 28000, 'ledger'],
  ['S2_contact_c3flow', 394000, 'flow-'],
];
for (const [name, t, panelPrefix] of S2_SHOTS) {
  frame(t);
  save(name);
  const panel = unionRects(panelPrefix);
  const tip = fingertip();
  const fig = figurePos();
  if (!panel) { say(`${name}: panel rects not registered — SKIPPED`); continue; }
  if (!tip) {
    say(`${name}: NO contact/pointAt rect on frame  ${panelPrefix ? 'panel @ ' + Math.round(panel.x) + '..' + Math.round(panel.x + panel.w) : ''}  <-- NO CONTACT VERB (the gesture never lands on the panel)`);
    continue;
  }
  // gap from the fingertip to the panel's near edge (design space)
  const nearEdge = tip.x > panel.x + panel.w / 2 ? panel.x + panel.w : panel.x;
  const gap = Math.abs(tip.x - nearEdge);
  const inBand = gap >= 8 && gap <= 78;
  say(`${name}: fingertip x=${tip.x} vs panel near edge x=${Math.round(nearEdge)} — gap ${Math.round(gap)}px ${inBand ? '  (contact verb live, in the 40-60px clearance band ±pad)' : '  <-- OUT OF THE CLEARANCE BAND'}`);
  void fig;
}

// ═══ S3 — THE HERO PLATES ═══════════════════════════════════════════════════
say('── S3 PLATES — the hero objects own their interiors ──');
{
  const t = 28000;
  const d = frame(t);
  save('S3_plates_ledger');
  const plate = findRect('ledger');
  if (plate) {
    // the columns' interior band: below the two label lines, above the weight word
    const band = screenBand(d, plate.x + 20, plate.y + 205, plate.x + plate.w - 20, plate.y + 335);
    const n = countInk(band, 0, 0, (r, g, b) => isIvory(r, g, b) || isGold(r, g, b));
    say(`S3_plates_ledger: structured ink (numbers/line-items) inside the columns' interior band: ${n}px ${n < 1000 ? '  <-- HOLLOW HERO PLATE (area without content)' : '  (the plate carries evidence)'}`);
  } else say('S3_plates_ledger: ledger rect not registered — SKIPPED');
}
{
  const t = 394000;
  const d = frame(t);
  const f0 = findRect('flow-0'), f1 = findRect('flow-1');
  save('S3_plates_moneyflow');
  if (f0 && f1) {
    const gx0 = f0.x + f0.w + 3, gx1 = f1.x - 3;
    const band = screenBand(d, gx0, f0.y + f0.h * 0.3, gx1, f0.y + f0.h * 0.7);
    const n = countInk(band, 0, 0, isGold);
    say(`S3_plates_moneyflow: connector gold in the node1→node2 gap: ${n}px ${n < 60 ? '  <-- NO CONNECTORS, NO FLOW (cards float in the room)' : '  (the chain flows)'}`);
  } else say('S3_plates_moneyflow: flow rects not registered — SKIPPED');
}

// ═══ S4 — THE BUILD THAT RESETS ═════════════════════════════════════════════
say('── S4 BUILD — one continuous build across the scene run ──');
// rows standing = the row's label band carries ink on screen (alpha≈1 labels);
// ledgerRow registers its rect only while drawing (a > 0.01), so registered
// rows + strong ink together = "standing".
function rowsStanding(tMs) {
  const d = frame(tMs);
  const rows = rects().filter((r) => r.id.startsWith('row:'));
  let standing = 0;
  for (const r of rows) {
    const band = screenBand(d, r.x + 20, r.y + r.h * 0.25, r.x + r.w * 0.55, r.y + r.h * 0.75);
    const n = countInk(band, 0, 0, isIvory);
    if (n > 50) standing++;
  }
  return standing;
}
{
  const bounds = [181267, 193835, 202481, 217960];
  const seamCounts = [];
  for (const b of bounds) {
    const t = b + 350;
    const n = rowsStanding(t);
    seamCounts.push(n);
    say(`S4_build @ beat seam ${b}+350ms: rows standing = ${n}/5`);
    if (b === 193835) { frame(t); save('S4_build_beat3_seam'); }
    if (b === 202481) { frame(t); save('S4_build_beat4_seam'); }
  }
  // S4's law: the build is CONTINUOUS — every seam keeps the rows the run
  // has already introduced (counts never fall, never reset to zero). The
  // shipped beat-local clock reset the build to 0 at every seam.
  let resets = 0;
  for (let i = 1; i < seamCounts.length; i++) {
    if (seamCounts[i] < seamCounts[i - 1]) resets++;
  }
  if (seamCounts[0] === 0) resets++;
  say(`S4_build seam continuity: ${seamCounts.join(' → ')} — build resets at seams = ${resets} ${resets > 0 ? '  <-- THE BUILD RESETS AT THE SEAMS' : '  (continuous: every seam keeps the rows the run introduced)'}`);
  if (seamCounts[0] <= 1) { frame(bounds[0] + 350); save('S4_build_beat2_seam'); }
  let minRows = 5, drops = 0, prev = null;
  for (let t = 171000; t < 228000; t += 700) {
    const n = rowsStanding(t);
    if (prev !== null && n < prev) drops++;
    minRows = Math.min(minRows, n);
    prev = n;
  }
  say(`S4_build run scan (700ms steps, exit window excluded): min rows standing = ${minRows}/5, visible-row drops = ${drops} ${drops > 1 ? '  <-- THE SCENE REBUILDS MID-RUN' : ''}`);
}
{
  const t = 19604 + 350;
  const d = frame(t);
  save('S4_build_hook_seam');
  const plate = findRect('ledger');
  if (plate) {
    const band = screenBand(d, plate.x + 20, plate.y + 90, plate.x + plate.w - 20, plate.y + 180);
    const n = countInk(band, 0, 0, isIvory);
    say(`S4_build hook-invoice @ beat-3 seam+350ms: column label ink = ${n}px ${n < 900 ? '  <-- THE COLD OPEN REPLAYS ITS BUILD AT EVERY SEAM' : ''}`);
  }
}

// ═══ S5 — TEXT STAGED INTO THE FIGURE ═══════════════════════════════════════
say('── S5 NOTE ZONE — the arithmetic caveat clears the figure ──');
{
  const t = 42000;
  const d = frame(t);
  save('S5_notezone');
  const note = findRect('stat-note');
  const fig = figurePos();
  if (note && fig) {
    // the figure's head band (analytic, design space): rig 1.55, ground H*0.665
    const rig = 1.55;
    const gy = Math.round(H * 0.665);
    const headTop = gy - 258 * rig, headBot = gy - 150 * rig;
    // the collision is EXACT: the note rect ∩ the head zone (design space)
    const ix0 = Math.max(note.x, fig.x - 150);
    const ix1 = Math.min(note.x + note.w, fig.x + 150);
    const iy0 = Math.max(note.y, headTop);
    const iy1 = Math.min(note.y + note.h, headBot);
    const overlap = Math.max(0, ix1 - ix0) * Math.max(0, iy1 - iy0);
    let n = 0;
    if (overlap > 0) {
      const band = screenBand(d, ix0, iy0, ix1, iy1);
      n = countInk(band, 0, 0, isNoteInk);
    }
    say(`S5_notezone: note rect x=${Math.round(note.x)}..${Math.round(note.x + note.w)} vs head zone x=${fig.x - 150}..${fig.x + 150} — overlap ${Math.round(overlap)}px²; note ink inside the overlap ${n}px ${overlap > 800 ? '  <-- TEXT STAGED INTO THE FIGURE' : '  (clear)'}`);
  } else say(`S5_notezone: note rect ${note ? 'ok' : 'missing'}, figure ${fig ? 'ok' : 'missing'} — SKIPPED`);
}

// ═══ S6 — THE SEAL ON THE TITLE ═════════════════════════════════════════════
say('── S6 SEAL — the brand mark never parks on the card text ──');
{
  const t = 1250000;
  const d = frame(t);
  save('S6_seal_endcard');
  const card = findRect('end-card');
  if (card) {
    // the title block: the clamp guarantees ≤ 3 wrapped lines (the S6 fix),
    // so the text band ends at cardY+150+3·52 — the seal's zone below stays
    // text-free at every title length
    const band = screenBand(d, card.x + 26, card.y + 118, card.x + card.w - 26, card.y + 150 + 3 * 52);
    const n = countInk(band, 0, 0, isGold);
    say(`S6_seal: gold seal pixels inside the teaser title band: ${n}px ${n > 20 ? '  <-- THE SEAL SITS ON THE CARD TEXT' : '  (clear)'}`);
  } else say('S6_seal: end-card rect not registered — SKIPPED');
}

// ═══ S7 — THE FOURTH DOOR ═══════════════════════════════════════════════════
say('── S7 DOORS — every option inside the frame at every camera state ──');
function rightmostInk(d, y0, y1) {
  // CONTENT ink only: bright card faces, ivory labels, gold/garnet bars — the
  // vignette's darkening must never read as clipped content.
  let mx = -1;
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = Math.round(W * 0.55); xx < W; xx++) {
      const i = (yy * W + xx) * 4;
      const r = d.data[i], g = d.data[i + 1], b = d.data[i + 2];
      const bright = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (bright > 108 || isGold(r, g, b)) mx = Math.max(mx, xx);
    }
  }
  return mx;
}
{
  // the scan skips the chapter-entry shutter (the gilded kWipe sweeps gold
  // over the whole frame for the beat's first ~900ms — transient chrome,
  // not staged content)
  let clipped = 0, worst = -1, worstT = 0;
  for (let t = 1128100; t < 1156400; t += 1000) {
    const mx = rightmostInk(frame(t), 240, 700);
    if (mx >= W - 3) clipped++;
    if (mx > worst) { worst = mx; worstT = t; }
  }
  say(`S7_doors: samples with door ink within 3px of the frame edge = ${clipped}/28, max rightmost ink x=${worst} (t=${worstT}) ${clipped > 0 ? '  <-- THE PAYOFF OPTIONS CLIP AT THE FRAME EDGE' : ''}`);
  frame(worstT); save('S7_doors_worst');
  clipped = 0; worst = -1; worstT = 0;
  for (let t = 386100; t < 402200; t += 900) {
    const mx = rightmostInk(frame(t), 300, 600);
    if (mx >= W - 3) clipped++;
    if (mx > worst) { worst = mx; worstT = t; }
  }
  say(`S7_flow: samples with node ink within 3px of the frame edge = ${clipped}/18, max rightmost ink x=${worst} (t=${worstT}) ${clipped > 0 ? '  <-- THE CHAIN CLIPS (the last node rides off-frame)' : ''}`);
  frame(worstT); save('S7_flow_worst');
}

// ═══ S8 — THE STAGING VARIETY ═══════════════════════════════════════════════
say('── S8 STAGING — the presenter does more than stand at a mark ──');
{
  const hostBeats = tl.beats.filter((b) => b.beat.scene.type === 'host');
  const cols = 5, cw = 232, ch = 236;
  const grid = createCanvas(cols * cw, Math.ceil(hostBeats.length / cols) * (ch + 30));
  const gx = grid.getContext('2d');
  gx.fillStyle = '#0E1C2A'; gx.fillRect(0, 0, grid.width, grid.height);
  let perchBeats = 0, propBeats = 0;
  const anchors = new Set();
  hostBeats.forEach((b, i) => {
    const t = b.startMs + (b.endMs - b.startMs) * 0.62;
    const d = frame(t);
    const sx = 280, sy = 220, sw = 660, sh = 560;
    gx.drawImage(canvas, sx, sy, sw, sh, (i % cols) * cw, Math.floor(i / cols) * (ch + 30) + 24, cw, ch);
    gx.fillStyle = '#E4C78C'; gx.font = '600 13px Manrope';
    gx.fillText(`${b.beat.scene.sceneKey}`, (i % cols) * cw + 4, Math.floor(i / cols) * (ch + 30) + 14);
    // perch probe: the sitter's figure is SHORTER — head-top (design) to
    // ground < 645 at the 2.6 rig (stand 671, sit 617)
    const fig = figurePos();
    if (fig) {
      anchors.add(Math.round(fig.x / 45));
      // topmost ivory in the figure's own design band → inverse-camera to design y
      const band = screenBand(d, fig.x - 130, fig.y - 700, fig.x + 130, fig.y);
      let topScreen = -1;
      for (let yy = 0; yy < band.height && topScreen < 0; yy++) {
        for (let xx = 0; xx < band.width; xx += 2) {
          const k = (yy * band.width + xx) * 4;
          if (isIvory(band.data[k], band.data[k + 1], band.data[k + 2])) { topScreen = yy; break; }
        }
      }
      if (topScreen >= 0) {
        const cam = guard.guardCamera();
        const bandTopScreen = camXform(fig.x - 130, fig.y - 700).y;
        const headScreenY = bandTopScreen + topScreen;
        const designY = cam ? (headScreenY - 540 - cam.dy) / cam.scale + 540 : headScreenY;
        const figH = fig.y - designY;
        // the crest+contour offset shifts every crown ~50px down at this rig;
        // stands measure 606..632, sitters ~566..585 → the sit line is 598
        if (figH > 0 && figH < 598) perchBeats++;
      }
      // prop probe: the two staged prop zones, measured on the film's own
      // renders — the held card rides the raised hand overhead (dx +280,
      // dy −680, clear of the gold headline line at dy −320 by y), the coin
      // stack rides the warm gesture's palm (dx +120..160, dy −240..−280,
      // x-disjoint from the suit's own lapel gold at dx ≤ +80)
      const cardZone = screenBand(d, fig.x + 30, fig.y - 730, fig.x + 430, fig.y - 560);
      const stackZone = screenBand(d, fig.x + 95, fig.y - 330, fig.x + 220, fig.y - 200);
      const gold = countInk(cardZone, 0, 0, isGold) + countInk(stackZone, 0, 0, isGold);
      if (gold > 600) propBeats++;
    }
  });
  const p = path.join(OUTDIR, `${PREFIX}_S8_staging_grid.png`);
  fs.writeFileSync(p, grid.toBuffer('image/png'));
  console.log('saved', `${PREFIX}_S8_staging_grid.png`);
  say(`S8_staging: ${hostBeats.length} host beats — perch(sit) beats ${perchBeats}, prop beats ${propBeats}, distinct figure anchors ${anchors.size} ${perchBeats === 0 && propBeats === 0 ? '  <-- ONE STAGING STATE FOR THE WHOLE FILM' : ''}`);
}

// ═══ S9 — THE LIGHT POOL ════════════════════════════════════════════════════
say('── S9 KEY LIGHT — the pool lands on what is presented ──');
{
  const t = 252000;
  const d = frame(t);
  save('S9_halo_c2feebase');
  const obj = unionRects('check-');
  if (obj) {
    // the panel's face luma lift vs a room reference strip at the same heights
    let objLum = 0, objN = 0, refLum = 0, refN = 0;
    const o = camXform(obj.x + obj.w * 0.25, obj.y), o1 = camXform(obj.x + obj.w * 0.95, obj.y + obj.h);
    for (let yy = Math.round(o.y); yy < Math.round(o1.y); yy += 2) {
      for (let xx = Math.round(o.x); xx < Math.round(o1.x); xx += 2) {
        const i = (yy * W + xx) * 4; objLum += lum(d.data, i); objN++;
      }
    }
    const r0 = camXform(40, obj.y), r1 = camXform(130, obj.y + obj.h);
    for (let yy = Math.round(r0.y); yy < Math.round(r1.y); yy += 2) {
      for (let xx = Math.round(r0.x); xx < Math.round(r1.x); xx += 2) {
        const i = (yy * W + xx) * 4; refLum += lum(d.data, i); refN++;
      }
    }
    const lift = objLum / Math.max(1, objN) - refLum / Math.max(1, refN);
    say(`S9_halo: luma lift on the presented panel's face = ${lift.toFixed(1)} ${lift < 6 ? '  <-- THE SPOTLIGHT IS WALLPAPER (the light never reaches the data)' : '  (the light lands on the plate)'}`);
  } else say('S9_halo: check rects not registered — SKIPPED');
}

// ═══ S10 — THE BODY MOTION BUDGET ═══════════════════════════════════════════
say('── S10 MOTION — the body earns its own motion budget ──');
{
  // hook-promise — one of the film's plan-STATIC host beats (no boundary
  // move, no mid-sentence walks, 8.5s on one block)
  const t0 = 150159, t1 = 150159 + 8000;
  const samples = 6;
  // the body band, ANCHOR-ALIGNED: each sample crops around the figure's own
  // feet anchor, so the camera drift cancels and the residual motion IS the
  // body (pose springs vs walks vs a statue)
  const BW = 340, BH = 580;
  const strips = [];
  const anchors = [];
  for (let k = 0; k < samples; k++) {
    const t = t0 + 1400 + ((t1 - t0 - 2800) * k) / (samples - 1);
    frame(t);
    const fig = figurePos();
    const scr = fig ? camXform(fig.x, fig.y) : { x: 600, y: 780 };
    anchors.push(fig ? fig.x : -1);
    const img = ctx.getImageData(Math.round(scr.x - BW / 2), Math.round(scr.y - BH + 40), BW, BH);
    strips.push({ t, img });
  }
  const diffs = [];
  const centroids = [];
  for (let k = 1; k < samples; k++) {
    const a = strips[k - 1].img.data, b2 = strips[k].img.data;
    let strong = 0, n = 0;
    for (let i = 0; i < a.length; i += 4 * 5) {
      n++;
      if (Math.abs(lum(a, i) - lum(b2, i)) > 30) strong++;
    }
    diffs.push({ t: strips[k].t, strong, share: strong / n });
  }
  // the figure's own ivory ink (head + hands): its centroid drift per interval
  for (const s of strips) {
    let sx2 = 0, n2 = 0;
    for (let yy = 0; yy < s.img.height; yy += 2) {
      for (let xx = 0; xx < s.img.width; xx += 2) {
        const i = (yy * s.img.width + xx) * 4;
        if (isIvory(s.img.data[i], s.img.data[i + 1], s.img.data[i + 2])) { sx2 += xx; n2++; }
      }
    }
    centroids.push(n2 > 40 ? sx2 / n2 : -1);
  }
  const centroidShifts = [];
  for (let k = 1; k < centroids.length; k++) {
    if (centroids[k] >= 0 && centroids[k - 1] >= 0) centroidShifts.push(Math.abs(centroids[k] - centroids[k - 1]));
  }
  const cw = 232, ch = 258;
  const strip = createCanvas(samples * cw, ch + 26);
  const sx = strip.getContext('2d');
  sx.fillStyle = '#0E1C2A'; sx.fillRect(0, 0, strip.width, strip.height);
  strips.forEach((s, i) => {
    sx.drawImage(canvas, Math.round(s.img.x ?? 0), 0, 1, 1, 0, 0, 1, 1); // (kept canvas warm)
    sx.fillStyle = '#E4C78C'; sx.font = '600 12px Manrope';
  });
  // draw the anchor-aligned crops from the stored pixels instead
  strips.forEach((s, i) => {
    const tmp = createCanvas(s.img.width, s.img.height);
    tmp.getContext('2d').putImageData(s.img, 0, 0);
    sx.drawImage(tmp, 0, 0, s.img.width, s.img.height, i * cw, 22, cw, ch);
    sx.fillStyle = '#E4C78C'; sx.font = '600 12px Manrope';
    const rel = ((s.t - t0) / 1000).toFixed(1);
    sx.fillText(`${rel}s${diffs[i - 1] ? '  Δ' + diffs[i - 1].share.toFixed(3) : ''}`, i * cw + 4, 14);
  });
  const p = path.join(OUTDIR, `${PREFIX}_S10_motion_strip.png`);
  fs.writeFileSync(p, strip.toBuffer('image/png'));
  console.log('saved', `${PREFIX}_S10_motion_strip.png`);
  const post = diffs.slice(2);
  const meanShare = post.reduce((a, dd) => a + dd.share, 0) / Math.max(1, post.length);
  const maxD = post.reduce((a, dd) => (dd.share > a.share ? dd : a), post[0] ?? { share: 0, t: 0 });
  const anchorMoves = anchors.slice(1).filter((x, i) => Math.abs(x - anchors[i]) > 18).length;
  const maxCent = Math.max(0, ...centroidShifts);
  say(`S10_motion: anchor moves = ${anchorMoves}, max ivory-centroid shift = ${maxCent.toFixed(0)}px (pose-spring floor), body-band strong-motion share max = ${maxD.share.toFixed(3)} (t=${Math.round(maxD.t)}) ${anchorMoves === 0 ? '  <-- A MOVING PHOTOGRAPH OF A STANDING MAN (no body event between the entrance and the seam)' : ''}`);
}

fs.writeFileSync(path.join(OUTDIR, `${PREFIX}_probes.txt`), probe.join('\n') + '\n');
console.log(`\nprobes written to ${path.join(OUTDIR, `${PREFIX}_probes.txt`)}`);
