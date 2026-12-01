/** tools/fixpack-recrop.cjs — crop saved full frames and stack before/after. */
const path = require('node:path');
const fs = require('node:fs');
const { createCanvas, loadImage } = require(path.resolve(__dirname, '..', 'node_modules', 'canvas'));

const jobs = [
  // [outName, cropRect, sourceBase]
  ['RECROP_F7_host', [330, 60, 700, 1000], 'F7_hostHero'],
  ['RECROP_F13_face', [400, 80, 400, 340], 'F7_hostHero'],
  ['RECROP_F10_hand', [420, 250, 480, 420], 'F7_hostHero'],
  ['RECROP_F11_pocket', [420, 320, 380, 380], 'F7_hostHero'],
  ['RECROP_F12_shoe', [400, 780, 460, 240], 'F7_hostHero'],
  ['RECROP_F14_ground', [360, 820, 640, 240], 'F7_hostHero'],
];
(async () => {
  const ev = '/home/z/my-project/evidence';
  for (const [name, [cx, cy, cw, ch], base] of jobs) {
    const fa = path.join(ev, 'before', 'BEFORE_' + base + '.png');
    const fb = path.join(ev, 'after', 'AFTER_' + base + '.png');
    if (!fs.existsSync(fa) || !fs.existsSync(fb)) { console.log('missing ' + base); continue; }
    const [a, b] = await Promise.all([loadImage(fa), loadImage(fb)]);
    const c = createCanvas(cw, ch * 2 + 6);
    const x = c.getContext('2d');
    x.fillStyle = '#301810';
    x.fillRect(0, 0, cw, ch * 2 + 6);
    x.drawImage(a, cx, cy, cw, ch, 0, 0, cw, ch);
    x.drawImage(b, cx, cy, cw, ch, 0, ch + 6, cw, ch);
    fs.writeFileSync(path.join(ev, 'comp', name + '.png'), c.toBuffer('image/png'));
    console.log('✓ ' + name);
  }
})();
