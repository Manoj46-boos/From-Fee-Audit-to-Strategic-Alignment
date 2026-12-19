/**
 * guard-rects.mjs — dump the collision guard's REGISTERED rects for one
 * frame, replacing pixel-crop estimates with the guard's own numbers.
 *
 * The crops told us a fingertip sat near a row edge; only the registry can
 * SAY it. This tool renders one frame with the guard live (same build and
 * fonts as frame-dump.mjs) and prints:
 *   1. every 'contact' rect — the contact-verb palm (`contact@…`) and the
 *      pointAt fingertip pad (`point@…`, ±13·scale around the solved hand),
 *   2. for each contact rect: the nearest content rects with the EDGE GAPS
 *      (dx to the left/right edge, dy to top/bottom, straight-line distance
 *      from the pad edge to the rect edge — design-grid px, camera-exact),
 *   3. any hand-vs-text intersection under the guard's own criteria
 *      (≥8px depth / ≥300px², declared contacts exempt) — zero is the pass,
 *   4. the full registered-rect list (content/host/contact) for reference.
 *
 * Usage:
 *   node tools/guard-rects.mjs --scene costStack --nth 0 --frac 0.55
 *   node tools/guard-rects.mjs --at 176000
 *   node tools/guard-rects.mjs --scene moneyFlow --frac 0.7 --json out.json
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

const arg = (name, def = undefined) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
};
const flag = (name) => process.argv.includes(`--${name}`);

if (!fs.existsSync(path.join(BUILD, 'director.js'))) {
  const files = [
    'theme', 'easing', 'effects', 'score', 'audio', 'sf2', 'beds', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'collision', 'scene-context', 'scene-props', 'scenes-suite', 'scenes-audit',
    'analytics', 'script-data', 'timeline', 'director', 'thumbnail', 'shorts',
    'stage', 'composition', 'perception',
  ].map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'));
  execSync(
    ['node_modules/.bin/tsc', ...files.filter((f) => fs.existsSync(f)),
     '--outDir', BUILD, '--module', 'commonjs', '--moduleResolution', 'node',
     '--target', 'es2022', '--skipLibCheck', '--esModuleInterop', '--resolveJsonModule'].join(' '),
    { stdio: 'inherit', cwd: REPO }
  );
}

for (const [f, family, weight] of [
  ['Manrope-400.ttf', 'Manrope', 400], ['Manrope-600.ttf', 'Manrope', 600], ['Manrope-700.ttf', 'Manrope', 700], ['Manrope-800.ttf', 'Manrope', 800],
  ['PlayfairDisplay-400.ttf', 'Playfair Display', 400], ['PlayfairDisplay-600.ttf', 'Playfair Display', 600], ['PlayfairDisplay-700.ttf', 'Playfair Display', 700], ['PlayfairDisplay-800.ttf', 'Playfair Display', 800],
]) {
  registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });
}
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
SCRIPT.forEach((chapter, ci) => {
  chapter.beats.forEach((beat, bi) => {
    splitSentences(beat.vo).forEach((text, si) => {
      const { words, durMs } = estWords(text);
      manifest.lines[`${ci}-${bi}-${si}`] = { key: `s-${ci}-${bi}-${si}`, durationMs: durMs, words };
    });
  });
});
const tl = buildTimeline(manifest, 30);
const OPTS = {
  captions: 'karaoke', channelName: 'The Private-Wealth Review',
  nextVideoTitle: 'The 7 Companies That ARE the Market',
  watermark: true, progressBar: true,
};

const canvas = createCanvas(1920, 1080);
const ctx = canvas.getContext('2d');
ctx.imageSmoothingQuality = 'high';

// resolve the requested time — absolute (--at) or scene-relative
let tMs;
if (flag('at')) {
  tMs = Number(arg('at'));
} else {
  const type = arg('scene', 'host');
  const nth = Number(arg('nth', 0));
  const frac = Number(arg('frac', 0.55));
  const hits = tl.beats.filter((b) => b.beat.scene.type === type);
  const b = hits[Math.min(nth, hits.length - 1)];
  if (!b) {
    console.error(`no beat of type ${type}`);
    process.exit(2);
  }
  tMs = b.startMs + (b.endMs - b.startMs) * frac;
  console.log(`scene ${type}#${nth} — beat ${b.startMs}..${b.endMs}ms, frac ${frac} → t=${Math.round(tMs)}ms`);
}

// render the frame with the guard live
guard.collisionGuard.enabled = true;
guard.resetGuard(`guard-rects@${Math.round(tMs)}ms`);
drawFrame(ctx, tl, tMs, OPTS);

const cam = guard.collisionGuard.camera;
const toScreen = (r0) =>
  cam && !r0.screen
    ? { x: (r0.x - 960) * cam.scale + 960 + cam.dx, y: (r0.y - 540) * cam.scale + 540 + cam.dy, w: r0.w * cam.scale, h: r0.h * cam.scale }
    : { x: r0.x, y: r0.y, w: r0.w, h: r0.h };

const rects = guard.guardRects();
const hands = rects.filter((r) => r.cls === 'contact');
const content = rects.filter((r) => r.cls === 'content');
const texts = guard.collisionGuard.texts;

const lines = [];
const P = (s) => { lines.push(s); console.log(s); };

P(`frame t=${Math.round(tMs)}ms · camera ${cam ? `dx=${cam.dx.toFixed(1)} dy=${cam.dy.toFixed(1)} scale=${cam.scale.toFixed(3)}` : 'identity'} · content=${content.length} contact=${hands.length} text=${texts.length}`);
P('');

// ── 1. the fingertip / palm pads and their nearest content edges ────────────
const edgeGap = (hnd, c) => {
  // straight-line gap between the two rects' edges (0 = touching/overlap)
  const dx = Math.max(c.x - (hnd.x + hnd.w), hnd.x - (c.x + c.w), 0);
  const dy = Math.max(c.y - (hnd.y + hnd.h), hnd.y - (c.y + c.h), 0);
  return { dx, dy, dist: Math.hypot(dx, dy) };
};
const overlaps = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0
  && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0;

let handTextHits = 0;
for (const hnd0 of hands) {
  const hnd = toScreen(hnd0);
  P(`HAND ${hnd0.id} [${hnd0.cls}] rect(${hnd0.x.toFixed(0)},${hnd0.y.toFixed(0)} ${hnd0.w.toFixed(0)}x${hnd0.h.toFixed(0)}) screen(${hnd.x.toFixed(0)},${hnd.y.toFixed(0)} ${hnd.w.toFixed(0)}x${hnd.h.toFixed(0)})`);
  const ranked = content
    .filter((c) => c.id !== hnd0.id)
    .map((c) => ({ c, g: edgeGap(hnd, toScreen(c)), ov: overlaps(hnd, toScreen(c)) }))
    .sort((a, b) => (b.ov - a.ov) || (a.g.dist - b.g.dist));
  for (const { c, g, ov } of ranked.slice(0, 4)) {
    P(`   ${ov ? '!!INSIDE' : '  gap'} ${g.dist.toFixed(1).padStart(7)}px  (dx ${g.dx.toFixed(1)}, dy ${g.dy.toFixed(1)})  ${c.id} (${c.x.toFixed(0)},${c.y.toFixed(0)} ${c.w.toFixed(0)}x${c.h.toFixed(0)})`);
  }
  // the hand-vs-text pass, the guard's own criteria
  for (const t0 of texts) {
    if (guard.collisionGuard.contactIds.has(t0.id)) continue;
    const ts2 = toScreen(t0);
    const oxH = Math.min(hnd.x + hnd.w, ts2.x + ts2.w) - Math.max(hnd.x, ts2.x);
    const oyH = Math.min(hnd.y + hnd.h, ts2.y + ts2.h) - Math.max(hnd.y, ts2.y);
    if (oxH > 0 && oyH > 0 && Math.min(oxH, oyH) >= 8 && oxH * oyH >= 300) {
      handTextHits++;
      P(`   !!TEXT ${hnd0.id} ⇄ ${t0.id} — depth ${Math.round(Math.min(oxH, oyH))}px, area ${Math.round(oxH * oyH)}px²`);
    }
  }
  P('');
}

// ── 2. the full registry, grouped ────────────────────────────────────────────
const byCls = { contact: [], content: [], host: [] };
for (const r of rects) (byCls[r.cls] || (byCls[r.cls] = [])).push(r);
for (const cls of ['contact', 'host', 'content']) {
  for (const r of byCls[cls] || []) {
    P(`${cls.padEnd(7)} ${r.id}  (${r.x.toFixed(0)},${r.y.toFixed(0)} ${r.w.toFixed(0)}x${r.h.toFixed(0)})`);
  }
}
P('');
P(`READING TEXT (${texts.length}):`);
for (const t of texts) {
  const s = toScreen(t);
  P(`   ${t.id}  (${s.x.toFixed(0)},${s.y.toFixed(0)} ${s.w.toFixed(0)}x${s.h.toFixed(0)})${t.screen ? ' [screen]' : ''}`);
}
P('');
P(handTextHits === 0 ? 'hand-vs-text: CLEAN' : `hand-vs-text: ${handTextHits} HITS`);

if (arg('json')) fs.writeFileSync(arg('json'), lines.join('\n'));
process.exit(handTextHits === 0 ? 0 : 1);
