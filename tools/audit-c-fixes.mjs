/**
 * audit-c-fixes — renders the Market-Standard Visual Audit ("The Counsellor
 * Film") C1-C10 BEFORE/AFTER evidence set + the numeric probes the audit is
 * gated on. Run it twice: once on the shipped engine (--prefix before) and
 * once on the fixed engine (--prefix after) — the two runs must use the same
 * poses, rigs, seeds and clocks so every pair is a controlled A/B.
 *
 * Evidence cards (PNG, named <prefix>_C<finding>_<slug>.png):
 *   C1_suit        — full body, hero 2.6 + working 1.25 (sleeves / trousers)
 *   C2_face        — hero head crop (face contrast floors)
 *   C3_proportions — working full body + measured head-to-figure ratio
 *   C4_hands       — glyph sheet: mitten/fist @2.6, default/grip/point @1.3
 *   C5_crest       — head crops at hero 2.6 + working 1.3 (the signature crest)
 *   C6_collar      — hero collar crop (the five-gold fusion)
 *   C7_jacket      — hero torso crop (jacket architecture)
 *   C8_value       — hero full body + measured per-zone luma hierarchy
 *   C9_ground      — hero feet crop + measured shoe dark-mass
 *   C10_lifeclocks — blink-moment eye tiles for two seeds + measured periods
 *
 * Probes (printed and saved to <prefix>_probes.txt):
 *   head ratio      — ivory-run measurement of the drawn figure (C3 gate ≤ 0.26)
 *   value ladder    — mean luma of face / torso / forearm / shin / shoe (C8:
 *                     face must lead, extremities must trail)
 *   shoe mass       — dark-pixel count + vertical extent in the foot band (C9)
 *   blink periods   — measured per seed from the eye whiteness signal (C10:
 *                     the shipped metronome is one period for every seed)
 *
 * Usage: node tools/audit-c-fixes.mjs --prefix before --out <abs dir> [--rebuild]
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
const PREFIX = arg('prefix', 'before');
const OUTDIR = arg('out', '/tmp/audit-evidence');
fs.mkdirSync(OUTDIR, { recursive: true });

if (flag('rebuild') || !fs.existsSync(path.join(BUILD, 'stickman-v2.js'))) {
  const files = [
    'theme', 'easing', 'effects', 'score', 'audio', 'sf2', 'beds', 'particles', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'collision', 'scene-context', 'scene-props', 'scenes-suite', 'scenes-audit',
    'analytics', 'script-data', 'timeline', 'director', 'thumbnail', 'shorts',
  ].map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'));
  const list = files.filter((f) => fs.existsSync(f));
  execSync(['node_modules/.bin/tsc', ...list,
    '--outDir', BUILD, '--module', 'commonjs', '--moduleResolution', 'node',
    '--target', 'es2022', '--skipLibCheck', '--esModuleInterop', '--resolveJsonModule'].join(' '),
    { stdio: 'inherit', cwd: REPO });
}

for (const [f, family, weight] of [
  ['Manrope-700.ttf', 'Manrope', '700'], ['Manrope-400.ttf', 'Manrope', '400'],
]) registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });
globalThis.document = { createElement: () => createCanvas(64, 64) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } };

const { drawStickmanV2, handGlyph, limb2 } = require(path.join(BUILD, 'stickman-v2.js'));
const { POSES } = require(path.join(BUILD, 'stickman.js'));

const ROOM = '#17293B';          // the Suite's room tone — flat for probe honesty
const T = 1200;                  // one fixed clock moment for every draw

const probe = [];
function say(s) { probe.push(s); console.log(s); }

function newCanvas(w, h) {
  const c = createCanvas(w, h);
  const x = c.getContext('2d');
  x.fillStyle = ROOM;
  x.fillRect(0, 0, w, h);
  return { c, x };
}
function label(x, text, lx = 36, ly = 46) {
  x.fillStyle = '#E4C78C';
  x.font = '700 30px Manrope';
  x.fillText(text, lx, ly);
}
function save(c, slug) {
  const name = `${PREFIX}_${slug}.png`;
  fs.writeFileSync(path.join(OUTDIR, name), c.toBuffer('image/png'));
  console.log('saved', name);
}

/** Draw a figure with the audit's fixed clock. */
function figure(x, cx, groundY, scale, poseName, seed, extra = {}) {
  drawStickmanV2(x, cx, groundY, scale, T, {
    pose: POSES[poseName], alpha: 1, look: 0, ...extra,
  }, seed);
}

/** Crop a region of a scratch canvas, zoomed, onto a card. */
function cropTo(x, scratch, bx, by, bw, bh, dx, dy, dw) {
  x.imageSmoothingEnabled = true;
  x.drawImage(scratch, bx, by, bw, bh, dx, dy, dw, dw * bh / bw);
}

const isIvory = (r, g, b) => r > 225 && g > 218 && b > 200 && (r - b) > 8 && (r - b) < 32 && r < 252;
// face-connecting: the white sclera splits the ivory run at the eye band —
// white counts toward the head's own span (the probe measures the HEAD, and
// the eyes live inside it)
const isFace = (r, g, b) => isIvory(r, g, b) || (r >= 238 && g >= 238 && b >= 232);

/**
 * C3 probe — the drawn head-to-figure ratio, measured on pixels (not on
 * constants): the head's SILHOUETTE (fill + dark features + contour +
 * crest, all non-background) from the figure top down to the neck gap;
 * figure span = first/last non-background row in the figure band.
 * The dark-ink face (C2) is part of the head mass — the probe measures
 * the silhouette, never the fill alone.
 */
function measureHeadRatio(scratch, cx, groundY, scale) {
  const W = scratch.width, H = scratch.height;
  const bandX0 = Math.max(0, Math.round(cx - 62 * scale));
  const bandX1 = Math.min(W - 1, Math.round(cx + 62 * scale));
  const wideX0 = Math.max(0, Math.round(cx - 85 * scale));
  const wideX1 = Math.min(W - 1, Math.round(cx + 85 * scale));
  const d = scratch.getContext('2d').getImageData(0, 0, W, H).data;
  const px = (xx, yy) => { const i = (yy * W + xx) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const bg = (xx, yy) => { const [r, g, b] = px(xx, yy); return Math.abs(r - 0x17) < 14 && Math.abs(g - 0x29) < 14 && Math.abs(b - 0x3B) < 14; };
  let figTop = -1, figBot = -1;
  for (let y = 0; y < H; y++) {
    let n = 0;
    for (let xx = wideX0; xx <= wideX1; xx += 2) if (!bg(xx, y)) n++;
    if (n >= 3) { if (figTop < 0) figTop = y; figBot = y; }
  }
  // per-row non-background width profile — the head's own silhouette
  const widths = [];
  for (let y = 0; y < H; y++) {
    let run = 0, best = 0;
    for (let xx = bandX0; xx <= bandX1; xx++) {
      if (!bg(xx, y)) { run++; if (run > best) best = run; } else run = 0;
    }
    widths.push(best);
  }
  const figH = figBot - figTop;
  // the head zone: a head can never own more than 45% of the figure (the
  // gate itself bounds the scan) — the torso lives below it
  const zoneEnd = figTop >= 0 ? Math.min(H - 1, figTop + Math.round(figH * 0.45)) : H - 1;
  let maxW = 0;
  for (let y = Math.max(0, figTop); y <= zoneEnd; y++) maxW = Math.max(maxW, widths[y]);
  const rowMin = Math.max(5, maxW * 0.25);
  // the head block: from the figure top to the NECK GAP (sub-threshold
  // rows), terminated early — the collar/torso never re-enters
  let chin = figTop, gap = 0;
  for (let y = Math.max(0, figTop); y <= zoneEnd; y++) {
    if (widths[y] >= rowMin) { chin = y; gap = 0; }
    else { gap++; if (gap > 6) break; }
  }
  const headFrac = figH > 0 && chin > figTop ? (chin - figTop) / figH : -1;
  say(`  [C3 probe] rig ${scale}: figure ${figH}px, head silhouette (crown→neck) ${chin - figTop}px → head owns ${(headFrac * 100).toFixed(1)}% of figure height (audit gate ≤ 26%)`);
  return headFrac;
}

/** C8 probe — the per-zone luma ladder (face must lead, extremities trail).
 *  Sampled on a CONTROLLED pose (arms straight out, legs straight down) so
 *  every zone box lands on its limb by construction, at every engine round. */
const PROBE_POSE = {
  rootY: 0, lean: 0, headTilt: 0,
  lAU: -90, lAL: -90, rAU: 90, rAL: 90,
  lLU: 2, lLL: -2, rLU: 0, rLL: 0,
  browRaise: 0, browAngle: 0, smile: 0,
  lLift: 0, rLift: 0, lToe: 0, rToe: 0,
  pelvisTilt: 0, shoulderTilt: 0,
  eyeL: 1, eyeR: 1, shoulderDrop: 0, headYaw: 0,
};
function measureValueLadder(scratch, cx, groundY, scale) {
  // controlled-pose joint math (body units; the rig constants)
  const zones = {
    face:   [0, -214, 9],
    torso:  [14, -150, 8],
    forearm:[89, -174, 7],
    shin:   [6, -23, 6],
    shoe:   [20, -4, 6],
  };
  const W = scratch.width;
  const d = scratch.getContext('2d').getImageData(0, 0, W, scratch.height).data;
  const out = {};
  for (const [name, [ux, uy, ur]] of Object.entries(zones)) {
    const x0 = Math.round(cx + ux * scale - ur * scale);
    const x1 = Math.round(cx + ux * scale + ur * scale);
    const y0 = Math.round(groundY + uy * scale - ur * scale);
    const y1 = Math.round(groundY + uy * scale + ur * scale);
    let sum = 0, n = 0;
    for (let yy = Math.max(0, y0); yy <= Math.min(scratch.height - 1, y1); yy++) {
      for (let xx = Math.max(0, x0); xx <= Math.min(W - 1, x1); xx++) {
        const i = (yy * W + xx) * 4;
        sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
        n++;
      }
    }
    out[name] = n ? sum / n : -1;
  }
  const order = Object.entries(out).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(2)}`);
  // the law: the face leads by a clear step; the garment values (torso,
  // sleeves) sit mid; the extremities trail. The sleeve's lit-edge spine
  // may ride a hair above the torso flat — the violation the audit
  // convicted was the INVERTED ladder (bright limbs over a dark torso).
  const passed = out.face - out.torso >= 0.12 && out.shoe <= out.torso
    && out.shin <= out.torso + 0.05 && out.forearm <= out.torso + 0.05;
  say(`  [C8 probe] zone luma (hero rig): ${order.join(' | ')}`);
  say(`  [C8 law] face > torso > extremities — ${passed ? 'ORDER HOLDS' : 'ORDER INVERTED (the C8 conviction)'}`);
  return out;
}

/** C9 probe — the dark shoe mass in the foot band. Threshold sits BELOW
 *  the room tone (0.15) and below the ambient shadow floor (0.072), so only
 *  true oxford-black leather counts; the band stops above the contact line
 *  (groundY+10) so the shadow line never impersonates the shoe. */
function measureShoeMass(scratch, cx, groundY, scale) {
  const W = scratch.width;
  const y0 = Math.max(0, Math.round(groundY - 20 * scale));
  const y1 = Math.min(scratch.height - 1, Math.round(groundY + 4 * scale));
  const x0 = Math.max(0, Math.round(cx - 80 * scale));
  const x1 = Math.min(W - 1, Math.round(cx + 80 * scale));
  const d = scratch.getContext('2d').getImageData(0, 0, W, scratch.height).data;
  let dark = 0, rows = new Set();
  for (let yy = y0; yy <= y1; yy++) {
    for (let xx = x0; xx <= x1; xx++) {
      const i = (yy * W + xx) * 4;
      const luma = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      if (luma < 0.07) { dark++; rows.add(yy); }
    }
  }
  const rowSpan = rows.size ? Math.max(...rows) - Math.min(...rows) + 1 : 0;
  say(`  [C9 probe] foot band: ${dark}px of oxford-black shoe mass, vertical extent ${rowSpan}px = ${(rowSpan / (244 * scale) * 100).toFixed(1)}% of figure height (premium band ≥ 4%)`);
  return { dark, shoePct: rowSpan / (244 * scale) * 100 };
}

/** C10 probe — measured blink periods per seed from the eye whiteness signal. */
function measureBlinkPeriod(seed) {
  const scale = 2.0, cx = 300, groundY = 640;
  const { c: scratch } = newCanvas(600, 700);
  const sctx = scratch.getContext('2d');
  const headCY = groundY - 214 * scale;
  const ex0 = Math.round(cx - 120), ex1 = Math.round(cx + 120);
  const ey0 = Math.round(headCY - 60), ey1 = Math.round(headCY + 40);
  const whites = [];
  const DT = 60, SPAN = 12600;
  for (let t = 0; t < SPAN; t += DT) {
    sctx.fillStyle = ROOM; sctx.fillRect(0, 0, 600, 700);
    drawStickmanV2(sctx, cx, groundY, scale, t, { pose: POSES.idle, alpha: 1, look: 0 }, seed);
    const d = sctx.getImageData(0, 0, 600, 700).data;
    let w = 0, n = 0;
    for (let yy = ey0; yy <= ey1; yy++) {
      for (let xx = ex0; xx <= ex1; xx++) {
        const i = (yy * 600 + xx) * 4;
        const m = Math.min(d[i], d[i + 1], d[i + 2]);
        n++; if (m >= 240) w++;
      }
    }
    whites.push(w / Math.max(1, n));
  }
  const sorted = [...whites].sort((a, b) => a - b);
  const med = sorted[Math.floor(sorted.length / 2)];
  const onsets = [];
  let inDip = false;
  for (let i = 0; i < whites.length; i++) {
    if (!inDip && whites[i] < med * 0.45) {
      onsets.push(i * DT); inDip = true;
    } else if (inDip && whites[i] > med * 0.6) inDip = false;
  }
  const periods = [];
  for (let i = 1; i < onsets.length; i++) periods.push(onsets[i] - onsets[i - 1]);
  periods.sort((a, b) => a - b);
  const medPeriod = periods.length ? periods[Math.floor(periods.length / 2)] : -1;
  say(`  [C10 probe] seed ${seed}: blink onsets at ${onsets.map((o) => (o / 1000).toFixed(1) + 's').join(', ')} → measured period ${medPeriod < 0 ? 'n/a' : (medPeriod / 1000).toFixed(2) + 's'}`);
  return { onsets, period: medPeriod };
}

// ── C1 — THE SUIT ────────────────────────────────────────────────────────────
function cardC1() {
  const { c, x } = newCanvas(2000, 1180);
  label(x, `${PREFIX.toUpperCase()} — C1 SUIT: sleeves + trousers (hero 2.6 | working 1.25)`);
  figure(x, 500, 1080, 2.6, 'present', 100);
  figure(x, 1520, 1080, 1.25, 'idle', 101);
  save(c, 'C1_suit');
}

// ── C2 — THE FACE ────────────────────────────────────────────────────────────
function cardC2() {
  const { c, x } = newCanvas(760, 700);
  label(x, `${PREFIX.toUpperCase()} — C2 FACE: feature contrast (hero crop)`, 30, 40);
  const { c: scratch } = newCanvas(1200, 1200);
  figure(scratch.getContext('2d'), 600, 1120, 2.6, 'present', 100);
  const headCY = 1120 - 214 * 2.6;
  cropTo(x, scratch, 600 - 165, headCY - 175, 330, 330, 80, 80, 600);
  save(c, 'C2_face');
}

// ── C3 — THE PROPORTION LOCK ────────────────────────────────────────────────
function cardC3() {
  const { c, x } = newCanvas(760, 860);
  label(x, `${PREFIX.toUpperCase()} — C3 PROPORTIONS (working 1.25)`);
  const scratch = createCanvas(760, 860);
  const sx = scratch.getContext('2d');
  sx.fillStyle = ROOM; sx.fillRect(0, 0, 760, 860);
  figure(sx, 380, 800, 1.25, 'idle', 101); // seed 101: the idle clock's neutral phase (no weight shift)
  x.drawImage(scratch, 0, 0);
  measureHeadRatio(scratch, 380, 800, 1.25);
  // the ratio must also HOLD at the hero rig — one proportion at every camera
  const { c: s2 } = newCanvas(1200, 1200);
  figure(s2.getContext('2d'), 600, 1120, 2.6, 'idle', 101);
  measureHeadRatio(s2, 600, 1120, 2.6);
  // and at the REACTION close-up — the shipped faceScale 1.45 window is
  // where the audit measured the 38-42% bobblehead read
  const { c: s3 } = newCanvas(1200, 1200);
  figure(s3.getContext('2d'), 600, 1120, 2.6, 'shock', 101, { faceScale: 1.45 });
  measureHeadRatio(s3, 600, 1120, 2.6);
  save(c, 'C3_proportions');
}

// ── C4 — THE HANDS ───────────────────────────────────────────────────────────
function cardC4() {
  const { c, x } = newCanvas(2260, 860);
  label(x, `${PREFIX.toUpperCase()} — C4 HANDS: mitten/fist @2.6 · default/grip/point @1.3 (5x)`);
  const tiles = [
    ['mitten @2.6', 2.6, undefined],
    ['fist @2.6', 2.6, 'fist'],
    ['default @1.3', 1.3, undefined],
    ['grip @1.3', 1.3, 'grip'],
    ['point @1.3', 1.3, 'point'],
  ];
  tiles.forEach(([name, rig, mode], i) => {
    const tx = 40 + i * 440, ty = 100;
    x.fillStyle = ROOM;
    x.fillRect(tx, ty, 400, 620);
    x.strokeStyle = '#33506B'; x.lineWidth = 2;
    x.strokeRect(tx, ty, 400, 620);
    x.fillStyle = '#E4C78C'; x.font = '700 24px Manrope';
    x.fillText(name, tx + 16, ty + 40);
    x.save();
    x.beginPath(); x.rect(tx, ty, 400, 620); x.clip();
    x.strokeStyle = '#F1ECE1';
    // the forearm reaches down-right and the glyph lands INSIDE the tile —
    // the sheet is a 5x CRAFT crop: hero tiles draw the glyph at s=78,
    // working tiles at s=54 (the palm alone spans ~100px on the card)
    const gs = rig >= 2 ? 78 : 54;
    const hp = limb2(x, tx + 70, ty + 95, 55, 62, 90, 80, 24, 28, 16, '#F1ECE1', 0, 0.92);
    handGlyph(x, hp.ex, hp.ey, 62, gs, '#F1ECE1', rig, mode, 1);
    x.restore();
  });
  save(c, 'C4_hands');
}

// ── C5 — THE CREST ───────────────────────────────────────────────────────────
function cardC5() {
  const { c, x } = newCanvas(1400, 700);
  label(x, `${PREFIX.toUpperCase()} — C5 CREST: hero 2.6 | working 1.3 (the signature read)`);
  const { c: s1 } = newCanvas(1200, 1200);
  figure(s1.getContext('2d'), 600, 1120, 2.6, 'present', 100);
  const h1 = 1120 - 214 * 2.6;
  cropTo(x, s1, 600 - 165, h1 - 190, 330, 330, 80, 90, 560);
  const { c: s2 } = newCanvas(760, 860);
  figure(s2.getContext('2d'), 380, 800, 1.3, 'idle', 103);
  const h2 = 800 - 214 * 1.3;
  cropTo(x, s2, 380 - 90, h2 - 100, 180, 180, 740, 90, 560);
  save(c, 'C5_crest');
}

// ── C6 — THE COLLAR ──────────────────────────────────────────────────────────
function cardC6() {
  const { c, x } = newCanvas(760, 700);
  label(x, `${PREFIX.toUpperCase()} — C6 COLLAR: the throat stack (hero crop)`, 30, 40);
  const { c: scratch } = newCanvas(1200, 1200);
  figure(scratch.getContext('2d'), 600, 1120, 2.6, 'present', 100);
  const neckY = 1120 - 176 * 2.6;
  cropTo(x, scratch, 600 - 120, neckY - 110, 240, 240, 90, 80, 580);
  save(c, 'C6_collar');
}

// ── C7 — THE JACKET ──────────────────────────────────────────────────────────
function cardC7() {
  const { c, x } = newCanvas(860, 760);
  label(x, `${PREFIX.toUpperCase()} — C7 JACKET: architecture (hero crop)`, 30, 40);
  const { c: scratch } = newCanvas(1200, 1200);
  figure(scratch.getContext('2d'), 600, 1120, 2.6, 'present', 100);
  const cy = 1120 - 136 * 2.6;
  cropTo(x, scratch, 600 - 145, cy - 150, 290, 290, 110, 80, 620);
  save(c, 'C7_jacket');
}

// ── C8 — THE VALUE HIERARCHY ────────────────────────────────────────────────
function cardC8() {
  const { c, x } = newCanvas(1100, 1180);
  label(x, `${PREFIX.toUpperCase()} — C8 VALUE: hero body (luma ladder probed)`);
  const scratch = createCanvas(1300, 1180);
  const sx = scratch.getContext('2d');
  sx.fillStyle = ROOM; sx.fillRect(0, 0, 1300, 1180);
  drawStickmanV2(sx, 550, 1080, 2.6, T, { pose: PROBE_POSE, alpha: 1, look: 0 }, 101);
  x.drawImage(scratch, 0, 0);
  measureValueLadder(scratch, 550, 1080, 2.6);
  save(c, 'C8_value');
}

// ── C9 — THE GROUND ──────────────────────────────────────────────────────────
function cardC9() {
  const { c, x } = newCanvas(900, 640);
  label(x, `${PREFIX.toUpperCase()} — C9 GROUND: feet + contact (hero crop)`, 30, 40);
  const scratch = createCanvas(1100, 1180);
  const sx = scratch.getContext('2d');
  sx.fillStyle = ROOM; sx.fillRect(0, 0, 1100, 1180);
  drawStickmanV2(sx, 550, 1080, 2.6, T, { pose: PROBE_POSE, alpha: 1, look: 0 }, 101);
  measureShoeMass(scratch, 550, 1080, 2.6);
  cropTo(x, scratch, 550 - 130, 1080 - 130, 260, 150, 140, 90, 620);
  save(c, 'C9_ground');
}

// ── C10 — THE LIFE CLOCKS ────────────────────────────────────────────────────
function cardC10() {
  say('== C10 probe — measured blink periods per seed ==');
  const r0 = measureBlinkPeriod(0);
  const r41 = measureBlinkPeriod(41);
  const lc = (() => { try { const m = require(path.join(BUILD, 'stickman-v2.js')); return m.lifeClocks ? [m.lifeClocks(0), m.lifeClocks(41)] : null; } catch { return null; } })();
  if (lc) {
    const f = (v) => (v / 1000).toFixed(2) + 's';
    say(`  [C10 clocks] seed 0: blink ${f(lc[0].blinkMs)} gaze ${f(lc[0].gazeMs)} breath ${f(lc[0].breathMs)} weight ${f(lc[0].weightMs)}`);
    say(`  [C10 clocks] seed 41: blink ${f(lc[1].blinkMs)} gaze ${f(lc[1].gazeMs)} breath ${f(lc[1].breathMs)} weight ${f(lc[1].weightMs)}`);
  } else {
    say('  [C10 clocks] lifeClocks() not exported in this build — the shipped engine runs the shared metronome constants.');
  }
  // blink-moment eye tiles — three per seed, rendered AT the measured closure
  const { c, x } = newCanvas(1900, 900);
  label(x, `${PREFIX.toUpperCase()} — C10 LIFE: blink moments, seed 0 (top) vs seed 41 (bottom)`);
  const rows = [[r0.onsets, 'seed 0', 40], [r41.onsets, 'seed 41', 40]];
  rows.forEach(([onsets, name], ri) => {
    const y0 = 90 + ri * 400;
    x.fillStyle = '#E4C78C'; x.font = '700 26px Manrope';
    x.fillText(`${name} — blink moments:`, 40, y0 + 210);
    onsets.slice(0, 3).forEach((on, ti) => {
      const scale = 2.0;
      const { c: scratch } = newCanvas(600, 700);
      const sctx = scratch.getContext('2d');
      drawStickmanV2(sctx, 300, 640, scale, on + 60, { pose: POSES.idle, alpha: 1, look: 0 }, rows[ri][0] === r0.onsets ? 0 : 41);
      const headCY = 640 - 214 * scale;
      const tx = 320 + ti * 500;
      x.fillStyle = ROOM; x.fillRect(tx - 10, y0 - 10, 440, 380);
      cropTo(x, scratch, 300 - 110, headCY - 70, 220, 130, tx, y0, 420);
      x.fillStyle = '#B9BFC6'; x.font = '400 22px Manrope';
      x.fillText(`t = ${((on + 60) / 1000).toFixed(2)}s`, tx, y0 + 360);
    });
  });
  save(c, 'C10_lifeclocks');
}

console.log(`== AUDIT EVIDENCE — prefix "${PREFIX}" → ${OUTDIR} ==`);
cardC1();
cardC2();
cardC3();
cardC4();
cardC5();
cardC6();
cardC7();
cardC8();
cardC9();
cardC10();
fs.writeFileSync(path.join(OUTDIR, `${PREFIX}_probes.txt`), probe.join('\n') + '\n');
console.log('done.');
