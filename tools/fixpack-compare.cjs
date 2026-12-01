/**
 * tools/fixpack-compare.cjs — stack the BEFORE/AFTER evidence pairs into
 * single review images: BEFORE on top, AFTER below, with a divider.
 *   node tools/fixpack-compare.cjs --pairs F1_siloedAdvisers_row,F2_commentPrompt_chips,... --out dir
 */
const path = require('node:path');
const fs = require('node:fs');
const { createCanvas, loadImage } = require(path.resolve(__dirname, '..', 'node_modules', 'canvas'));

const args = process.argv.slice(2);
const argOf = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const pairDir = path.resolve(argOf('--pairs', '/home/z/my-project/evidence'));
const outDir = path.resolve(argOf('--out', '/home/z/my-project/evidence/comp'));
const names = argOf('--names', '').split(',').filter(Boolean);
fs.mkdirSync(outDir, { recursive: true });

async function stack(fileA, fileB, outFile, maxWidth = 1400) {
  if (!fs.existsSync(fileA) || !fs.existsSync(fileB)) { console.log('missing pair for ' + outFile); return; }
  const [a, b] = await Promise.all([loadImage(fileA), loadImage(fileB)]);
  const scale = Math.min(1, maxWidth / a.width, maxWidth / b.width);
  const w = Math.round(Math.max(a.width, b.width) * scale);
  const ha = Math.round(a.height * scale);
  const hb = Math.round(b.height * scale);
  const c = createCanvas(w, ha + hb + 6);
  const x = c.getContext('2d');
  x.fillStyle = '#301810';
  x.fillRect(0, 0, w, ha + hb + 6);
  x.drawImage(a, 0, 0, w, ha);
  x.drawImage(b, 0, ha + 6, w, hb);
  fs.writeFileSync(outFile, c.toBuffer('image/png'));
  console.log('✓ ' + path.basename(outFile));
}

(async () => {
  for (const n of names) {
    const fa = path.join(pairDir, 'before', 'BEFORE_' + n + '.png');
    const fb = path.join(pairDir, 'after', 'AFTER_' + n + '.png');
    await stack(fa, fb, path.join(outDir, 'CMP_' + n + '.png'));
  }
})();
