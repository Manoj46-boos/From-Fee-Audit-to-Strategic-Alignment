/**
 * tools/fixpack-probe.cjs — the fix-pack guard probes (rubric D2/D4).
 *
 *   node tools/fixpack-probe.cjs --guard     # caption-zone + contact-edge sweep
 *   node tools/fixpack-probe.cjs --determinism
 *
 * --guard: renders the convicted scenes (the four caption-band layouts +
 * moneyFlow's trucked host) under the collision guard at several sampled
 * camera states and prints every violation the sweep finds. Locates beats
 * by scene TYPE + local offset, so the probe works on the timeline before
 * AND after the pacing changes (U5).
 *
 * --determinism: renders one frame twice, >1.1s of wall clock apart, and
 * prints the number of differing pixels (the D2/U7 Date.now() pin check).
 */
const path = require('node:path');
const fs = require('node:fs');
const { execSync } = require('node:child_process');

const REPO = path.resolve(__dirname, '..');
const BUILD = path.join(REPO, '.render-check-build');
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
const collisionGuard = require(path.join(BUILD, 'collision.js')).collisionGuard;
const crypto = require('node:crypto');

const CACHE = path.join(REPO, '.render-assets', 'tts');
const MANIFEST = path.join(REPO, '.render-assets', 'manifest.json');
function mp3DurationMs(file) {
  const out = execSync(`ffmpeg -v error -i "${file}" -ac 1 -ar 48000 -f s16le -`, { maxBuffer: 64 * 1024 * 1024 });
  return Math.floor(out.length / 2 / 48);
}
const manifest = fs.existsSync(MANIFEST)
  ? JSON.parse(fs.readFileSync(MANIFEST, 'utf-8'))
  : (() => {
      const m = { lines: {} };
      const VS = { neutral: { rate: 0, pitch: 0 }, calm: { rate: -6, pitch: 0 }, urgent: { rate: 6, pitch: 1 }, reveal: { rate: -10, pitch: -2 }, quote: { rate: -2, pitch: 3 } };
      SCRIPT.forEach((c, ci) => c.beats.forEach((b, bi) => {
        const st = VS[b.voStyle ?? 'neutral'] ?? VS.neutral;
        splitSentences(b.vo).forEach((t, si) => {
          const v = b.voice ?? 'en-GB-RyanNeural';
          const r = -4 + st.rate; const p = st.pitch;
          const k = crypto.createHash('sha1').update(`${v}|${r}|${p}|${t}`).digest('hex').slice(0, 24);
          m.lines[`${ci}-${bi}-${si}`] = { key: k, durationMs: mp3DurationMs(path.join(CACHE, k + '.mp3')), words: JSON.parse(fs.readFileSync(path.join(CACHE, k + '.json'))).words };
        });
      }));
      fs.writeFileSync(MANIFEST, JSON.stringify(m));
      return m;
    })();
const tl = buildTimeline(manifest, 30);

const OPTS = {
  captions: 'karaoke',
  channelName: 'The Private-Wealth Review',
  nextVideoTitle: require(path.join(BUILD, 'script-data.js')).NEXT_VIDEO_DEFAULT,
  watermark: true,
  progressBar: true,
};

const args = process.argv.slice(2);
const W = 1920, H = 1080;
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.imageSmoothingQuality = 'high';

function beatByType(type) {
  return tl.beats.find((b) => b.beat.scene.type === type) || null;
}

if (args.includes('--guard')) {
  collisionGuard.enabled = true;
  const PROBES = [
    { scene: 'auditSpine', offsets: [3500, 6500, 9500] },
    { scene: 'caseFile', offsets: [4000, 12000, 22000] },
    { scene: 'constraintMap', offsets: [3000, 7000, 10500] },
    { scene: 'continuityMap', offsets: [3000, 8000, 13000] },
    { scene: 'moneyFlow', offsets: [1000, 4000, 7000, 10000, 13000, 16000] },
    { scene: 'siloedAdvisers', offsets: [4000, 12000, 22000] },
    { scene: 'commentPrompt', offsets: [3000, 9000, 15000] },
    { scene: 'statPlate', offsets: [2000, 6000, 11000] },
    { scene: 'fourDoors', offsets: [3000, 12000, 25000] },
  ];
  let total = 0;
  for (const pr of PROBES) {
    const b = beatByType(pr.scene);
    if (!b) { console.log(`probe: no beat for ${pr.scene}`); continue; }
    for (const off of pr.offsets) {
      const t = b.startMs + off;
      if (t >= b.endMs) continue;
      drawFrame(ctx, tl, t, OPTS);
      const v = collisionGuard.violations || [];
      const interesting = v.filter((x) => ['captionZone', 'edge', 'captionClearance', 'hand'].includes(x.kind));
      for (const x of interesting) {
        total++;
        console.log(`GUARD ${pr.scene} @+${off}ms [${x.kind}] ${x.id} depth ${x.depth}px rect(${Math.round(x.rect.x)},${Math.round(x.rect.y)},${Math.round(x.rect.w)},${Math.round(x.rect.h)})`);
      }
      if (!interesting.length) console.log(`guard ${pr.scene} @+${off}ms: clean`);
    }
  }
  console.log(total === 0 ? 'GUARD SWEEP CLEAN ✓' : `GUARD SWEEP: ${total} violation(s) ✗`);
  process.exit(0);
}

if (args.includes('--determinism')) {
  // (1) the render-path scan: any Date.now() in the compiled engine is a
  // wall-clock leak (the breathe phase decouples from the film).
  const engineFiles = ['theme.js', 'director.js', 'effects.js', 'textfx.js', 'charts.js', 'scenes-audit.js', 'scenes-suite.js', 'stickman-v2.js'];
  const leaks = engineFiles
    .filter((f) => {
      if (!fs.existsSync(path.join(BUILD, f))) return false;
      // ignore comment lines (tsc keeps doc comments in the JS output)
      return fs.readFileSync(path.join(BUILD, f), 'utf-8')
        .split('\n')
        .some((ln) => !/^\s*(\/\/|\*|\/\*)/.test(ln) && /Date\.now\s*\(/.test(ln));
    })
    .map((f) => f);
  console.log(leaks.length ? `RENDER-PATH SCAN: Date.now() found in ${leaks.join(', ')} ✗` : 'RENDER-PATH SCAN: no Date.now() in the compiled engine ✓');
  // (2) the pixel re-draw: two draws ~2.0s of wall clock apart (the breathe
  // period is 4s — a 2s gap is a half-period, the max-contrast sample).
  const b = beatByType('statPlate');
  const t = (b ? b.startMs : 34000) + 3000;
  drawFrame(ctx, tl, t, OPTS);
  const snapA = ctx.getImageData(0, 0, W, H).data.slice();
  const waitUntil = Date.now() + 2000;
  while (Date.now() < waitUntil) { /* hold the wall clock */ }
  drawFrame(ctx, tl, t, OPTS);
  const snapB = ctx.getImageData(0, 0, W, H).data;
  let diff = 0;
  for (let i = 0; i < snapA.length; i += 4) {
    if (Math.abs(snapA[i] - snapB[i]) > 0 || Math.abs(snapA[i + 1] - snapB[i + 1]) > 0 || Math.abs(snapA[i + 2] - snapB[i + 2]) > 0) diff++;
  }
  console.log(`RE-DRAW frame t=${t}: ${diff} differing pixels across two draws 2.0s apart`);
  console.log(diff === 0 && !leaks.length ? 'DETERMINISM ✓ (wall-clock-free render path)' : 'DETERMINISM ✗ (wall-clock leakage in the render path)');
  process.exit(0);
}

console.log('usage: node tools/fixpack-probe.cjs --guard | --determinism');
