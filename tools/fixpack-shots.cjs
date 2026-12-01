/**
 * tools/fixpack-shots.cjs — the fix-pack evidence harness.
 * Renders the BEFORE/AFTER evidence shots (full frames + crops) for the
 * fix-pack rubric (docs/fixpack-rubric.md) at identical scene+timestamps.
 *
 *   node tools/fixpack-shots.cjs --pack before --out <dir> [--only name,name]
 *
 * Frames come from drawFrame() — the same function the offline film render
 * and the browser studio use — so the evidence is the shipped pixels.
 */
const path = require('node:path');
const fs = require('node:fs');
const { execSync } = require('node:child_process');
const { createRequire } = require('node:module');

const REPO = path.resolve(__dirname, '..');
const BUILD = path.join(REPO, '.render-check-build');
const CACHE = path.join(REPO, '.render-assets', 'tts');
const MANIFEST = path.join(REPO, '.render-assets', 'manifest.json');

if (!fs.existsSync(path.join(BUILD, 'director.js'))) {
  const files = ['theme', 'easing', 'effects', 'particles', 'stickman', 'stickman-v2', 'charts', 'textfx',
    'scene-context', 'scene-props', 'scale-law', 'scenes-suite', 'scenes-audit',
    'analytics', 'script-data', 'timeline', 'director', 'thumbnail', 'shorts', 'beds', 'audio']
    .map((f) => path.join(REPO, 'src', 'lib', 'engine', f + '.ts'));
  execSync(['node_modules/.bin/tsc', ...files, '--outDir', BUILD, '--module', 'commonjs',
    '--moduleResolution', 'node', '--target', 'es2022', '--skipLibCheck', '--esModuleInterop',
    '--resolveJsonModule'].join(' '), { stdio: 'inherit', cwd: REPO });
}
globalThis.document = { createElement: () => createCanvas(192, 192) };
globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w || 192, h || 192); } };

const { createCanvas, registerFont } = require(path.join(REPO, 'node_modules', 'canvas'));
for (const [f, family, weight] of [
  ['Manrope-400.ttf', 'Manrope', 400], ['Manrope-500.ttf', 'Manrope', 500],
  ['Manrope-600.ttf', 'Manrope', 600], ['Manrope-700.ttf', 'Manrope', 700],
  ['Manrope-800.ttf', 'Manrope', 800],
  ['PlayfairDisplay-400.ttf', 'Playfair Display', 400],
  ['PlayfairDisplay-600.ttf', 'Playfair Display', 600],
  ['PlayfairDisplay-700.ttf', 'Playfair Display', 700],
  ['PlayfairDisplay-800.ttf', 'Playfair Display', 800],
  ['PlayfairDisplay-900.ttf', 'Playfair Display', 900],
]) registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });

const { SCRIPT } = require(path.join(BUILD, 'script-data.js'));
const { splitSentences } = require(path.join(BUILD, 'easing.js'));
const { buildTimeline } = require(path.join(BUILD, 'timeline.js'));
const { drawFrame } = require(path.join(BUILD, 'director.js'));
const crypto = require('node:crypto');

// ── manifest (cached; identical construction to render-clip.mjs) ──
function mp3DurationMs(file) {
  const out = execSync(`ffmpeg -v error -i "${file}" -ac 1 -ar 48000 -f s16le -`, { maxBuffer: 64 * 1024 * 1024 });
  return Math.floor(out.length / 2 / 48);
}
function buildManifest() {
  const manifest = { lines: {} };
  const VO_STYLE_DELTAS = { neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 }, urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 } };
  SCRIPT.forEach((chapter, ci) => {
    chapter.beats.forEach((beat, bi) => {
      const style = VO_STYLE_DELTAS[beat.voStyle ?? 'neutral'] ?? VO_STYLE_DELTAS.neutral;
      splitSentences(beat.vo).forEach((text, si) => {
        const voice = beat.voice ?? 'en-GB-RyanNeural';
        const rate = -4 + (style.rate ?? 0);
        const pitch = (style.pitch ?? 0);
        const key = crypto.createHash('sha1').update(`${voice}|${rate}|${pitch}|${text}`).digest('hex').slice(0, 24);
        const json = path.join(CACHE, `${key}.json`);
        const mp3 = path.join(CACHE, `${key}.mp3`);
        if (!fs.existsSync(mp3) || !fs.existsSync(json)) throw new Error(`MISSING TTS ${ci}-${bi}-${si}`);
        const meta = JSON.parse(fs.readFileSync(json, 'utf-8'));
        manifest.lines[`${ci}-${bi}-${si}`] = { key, durationMs: mp3DurationMs(mp3), words: meta.words };
      });
    });
  });
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest));
  return manifest;
}
const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf-8')) : buildManifest();
const tl = buildTimeline(manifest, 30);
console.log(`timeline: ${(tl.durationMs / 60000).toFixed(2)} min · ${tl.totalFrames} frames`);

// ── the shot list — SCENE-RELATIVE (type, occurrence index, local ms), so
// the same shots render on the timeline before AND after the pacing changes ──
const C = (name, x, y, w, h) => ({ name, x, y, w, h });
const SHOTS = [
  { name: 'F1_siloedAdvisers', scene: 'siloedAdvisers', idx: 0, local: 6000, crops: [C('row', 60, 320, 1860, 360)] },
  { name: 'F2_commentPrompt', scene: 'commentPrompt', idx: 0, local: 6500, crops: [C('chips', 60, 500, 1860, 340)] },
  { name: 'F3_moneyFlow_a', scene: 'moneyFlow', idx: 0, local: 840, crops: [C('hostzone', 1200, 60, 720, 620), C('source', 1000, 880, 920, 140)] },
  { name: 'F3_moneyFlow_b', scene: 'moneyFlow', idx: 0, local: 3840, crops: [C('hostzone', 1200, 60, 720, 620), C('source', 1000, 880, 920, 140)] },
  { name: 'F3_moneyFlow_c', scene: 'moneyFlow', idx: 0, local: 6840, crops: [C('hostzone', 1200, 60, 720, 620), C('source', 1000, 880, 920, 140)] },
  { name: 'F3_moneyFlow_d', scene: 'moneyFlow', idx: 0, local: 9840, crops: [C('hostzone', 1200, 60, 720, 620), C('source', 1000, 880, 920, 140)] },
  { name: 'F4_auditSpine', scene: 'auditSpine', idx: 0, local: 6200, crops: [C('band', 80, 480, 1100, 600)] },
  { name: 'F4_caseFile', scene: 'caseFile', idx: 0, local: 16000, crops: [C('band', 80, 380, 1400, 700)] },
  { name: 'F4_constraintMap', scene: 'constraintMap', idx: 0, local: 7400, crops: [C('band', 60, 480, 1860, 600)] },
  { name: 'F4_continuityMap', scene: 'continuityMap', idx: 0, local: 8800, crops: [C('band', 200, 380, 1520, 700)] },
  { name: 'F5_statPlate', scene: 'statPlate', idx: 0, local: 1600, crops: [C('plate', 40, 170, 1150, 720)] },
  { name: 'F5_statPlate_late', scene: 'statPlate', idx: 0, local: 10600, crops: [C('plate', 40, 170, 1150, 720)] },
  { name: 'F6_fourDoors_a', scene: 'fourDoors', idx: 0, local: 9600, crops: [C('row', 240, 200, 1440, 560)] },
  { name: 'F6_fourDoors_b', scene: 'fourDoors', idx: 0, local: 18600, crops: [C('row', 240, 200, 1440, 560)] },
  { name: 'F6_fourDoors_c', scene: 'fourDoors', idx: 0, local: 26600, crops: [C('row', 240, 200, 1440, 560)] },
  { name: 'F7_hostHero', scene: 'host', idx: 0, local: 4000, crops: [C('host', 1050, 120, 870, 940)] },
  { name: 'F8_tie', scene: 'host', idx: 0, local: 4000, crops: [C('chest', 1150, 300, 500, 400)] },
  { name: 'F9_contour', scene: 'host', idx: 0, local: 4000, crops: [C('body', 1050, 120, 870, 940)] },
  { name: 'F10_hand', scene: 'host', idx: 0, local: 4000, crops: [C('hand', 1150, 120, 620, 520)] },
  { name: 'F11_pocket', scene: 'host', idx: 0, local: 4000, crops: [C('torso', 1100, 250, 620, 520)] },
  { name: 'F12_shoe', scene: 'host', idx: 0, local: 4000, crops: [C('feet', 1100, 780, 640, 260)] },
  { name: 'F13_hair', scene: 'host', idx: 0, local: 4000, crops: [C('face', 1180, 100, 480, 380)] },
  { name: 'F14_ground', scene: 'host', idx: 0, local: 4000, crops: [C('ground', 1000, 800, 760, 260)] },
  { name: 'F15_reaction_50k', scene: 'statPlate', idx: 0, local: 4400, crops: [C('face', 150, 120, 900, 620)] },
  { name: 'F15_reaction_flow', scene: 'moneyFlow', idx: 0, local: 7740, crops: [C('face', 1300, 100, 620, 560)] },
  { name: 'D1_attribBars', scene: 'attributionBars', idx: 0, local: 13300, crops: [C('chart', 60, 220, 1400, 680)] },
  { name: 'D1_noteAnatomy', scene: 'noteAnatomy', idx: 0, local: 12400, crops: [C('panel', 60, 180, 1800, 720)] },
  { name: 'D1_costStack', scene: 'costStack', idx: 1, local: 12000, crops: [C('note', 1150, 80, 700, 400), C('rows', 60, 180, 1300, 700)] },
  { name: 'D3_commentPrompt', scene: 'commentPrompt', idx: 0, local: 6500, crops: [C('seal', 240, 240, 640, 560)] },
  { name: 'D3_endScreen', scene: 'endScreen', idx: 0, local: 11800, crops: [C('card', 60, 200, 900, 700)] },
  { name: 'D8_chapterCard2', card: 1, local: 400, crops: [] },
  { name: 'D8_chapterCard5', card: 4, local: 400, crops: [] },
  { name: 'D9_perch', scene: 'host', idx: 1, local: 4400, crops: [C('sit', 400, 200, 1100, 860)] },
  { name: 'D10_room_ch4', scene: 'constraintMap', idx: 0, local: 7400, crops: [C('room', 1500, 850, 420, 220)] },
  { name: 'D10_room_ch6', scene: 'fourDoors', idx: 0, local: 9600, crops: [C('room', 1500, 850, 420, 220)] },
  { name: 'D5_costStack_early', scene: 'costStack', idx: 0, local: 6200, crops: [C('host', 1100, 200, 820, 860)] },
  { name: 'D5_costStack_late', scene: 'costStack', idx: 1, local: 3800, crops: [C('host', 1100, 200, 820, 860)] },
  { name: 'D5_auditSpine', scene: 'auditSpine', idx: 0, local: 6200, crops: [C('host', 1050, 200, 870, 860)] },
  { name: 'U3d_renewalBrief', scene: 'renewalBrief', idx: 0, local: 8800, crops: [C('cards', 60, 200, 1860, 700)] },
  { name: 'U3d_renewalBrief2', scene: 'renewalBrief', idx: 0, local: 17800, crops: [C('cards', 60, 200, 1860, 700)] },
  { name: 'U3d_checklist', scene: 'checklistPlate', idx: 0, local: 7800, crops: [C('rows', 60, 200, 1300, 700)] },
  { name: 'U3d_checklist2', scene: 'checklistPlate', idx: 0, local: 17800, crops: [C('rows', 60, 200, 1300, 700)] },
  { name: 'U3d_waterfall', scene: 'waterfall', idx: 0, local: 10600, crops: [C('rows', 60, 200, 1400, 700)] },
  { name: 'U3d_waterfall2', scene: 'waterfall', idx: 0, local: 17600, crops: [C('rows', 60, 200, 1400, 700)] },
  { name: 'U3d_redFlags', scene: 'redFlags', idx: 0, local: 11700, crops: [C('rows', 60, 200, 1400, 700)] },
  { name: 'U3d_redFlags2', scene: 'redFlags', idx: 0, local: 21700, crops: [C('rows', 60, 200, 1400, 700)] },
  { name: 'U3d_greenFlags', scene: 'greenFlags', idx: 0, local: 11700, crops: [C('rows', 60, 200, 1860, 700)] },
  { name: 'U3d_greenFlags2', scene: 'greenFlags', idx: 0, local: 19700, crops: [C('rows', 60, 200, 1860, 700)] },
  { name: 'U3d_twrMwr', scene: 'twrMwr', idx: 0, local: 10900, crops: [C('cards', 60, 200, 1400, 700)] },
  { name: 'U3d_twrMwr2', scene: 'twrMwr', idx: 0, local: 17900, crops: [C('cards', 60, 200, 1400, 700)] },
  { name: 'U3d_attrib2', scene: 'attributionBars', idx: 0, local: 20300, crops: [C('chart', 60, 220, 1400, 680)] },
];

const args = process.argv.slice(2);
const argOf = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const pack = argOf('--pack', 'before');
const outDir = path.resolve(argOf('--out', path.join(REPO, '.render-assets', 'fixpack', pack)));
const only = argOf('--only', null);
fs.mkdirSync(outDir, { recursive: true });

const W = 1920, H = 1080;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.imageSmoothingQuality = 'high';

const opts = {
  captions: 'karaoke',
  channelName: 'The Private-Wealth Review',
  nextVideoTitle: require(path.join(BUILD, 'script-data.js')).NEXT_VIDEO_DEFAULT,
  watermark: true,
  progressBar: true,
};

let done = 0;
const nthBeat = (type, idx) => tl.beats.filter((b) => b.beat.scene.type === type)[idx] || null;
for (const shot of SHOTS) {
  if (only && !only.split(',').includes(shot.name)) continue;
  let t;
  if (shot.card !== undefined) {
    const cc = tl.chapterCards[shot.card];
    if (!cc) continue;
    t = cc.startMs + shot.local;
  } else {
    const b = nthBeat(shot.scene, shot.idx);
    if (!b) { console.log(`skip ${shot.name}: no beat`); continue; }
    t = Math.min(b.startMs + shot.local, b.endMs - 200);
  }
  drawFrame(ctx, tl, t, opts);
  fs.writeFileSync(path.join(outDir, `${pack.toUpperCase()}_${shot.name}.png`), canvas.toBuffer('image/png'));
  for (const cr of shot.crops) {
    const cc = createCanvas(cr.w, cr.h);
    const cctx = cc.getContext('2d');
    cctx.imageSmoothingEnabled = false;
    cctx.drawImage(canvas, cr.x, cr.y, cr.w, cr.h, 0, 0, cr.w, cr.h);
    fs.writeFileSync(path.join(outDir, `${pack.toUpperCase()}_${shot.name}_${cr.name}.png`), cc.toBuffer('image/png'));
  }
  done++;
  process.stdout.write(`  ${done}/${SHOTS.length} ${shot.name}\n`);
}
console.log(`✓ ${done} shots → ${outDir}`);
