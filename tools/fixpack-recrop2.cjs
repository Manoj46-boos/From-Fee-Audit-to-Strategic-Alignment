/** tools/fixpack-recrop2.cjs — corrected evidence crops + D10 room luminance. */
const path = require('node:path');
const fs = require('node:fs');
const { createCanvas, loadImage } = require(path.resolve(__dirname, '..', 'node_modules', 'canvas'));
(async () => {
  const ev = '/home/z/my-project/evidence';
  // F3: FULL frames (no crop) — the fist/source are inside the frame; the
  // old hostzone crop cut the host at the crop's own left edge.
  for (const base of ['F3_moneyFlow_d']) {
    const a = await loadImage(path.join(ev, 'before', 'BEFORE_' + base + '.png'));
    const b = await loadImage(path.join(ev, 'after', 'AFTER_' + base + '.png'));
    const w = 1500, ha = 844, hb = 844;
    const c = createCanvas(w, ha + hb + 6);
    const x = c.getContext('2d');
    x.fillStyle = '#301810'; x.fillRect(0, 0, w, ha + hb + 6);
    x.drawImage(a, 210, 118, 1500, 844, 0, 0, w, ha);
    x.drawImage(b, 210, 118, 1500, 844, 0, ha + 6, w, hb);
    fs.writeFileSync(path.join(ev, 'comp', 'RECROP_F3_full.png'), c.toBuffer('image/png'));
    console.log('✓ RECROP_F3_full');
  }
  // F13 face + F14 ground, located from the host crop geometry
  // (host x≈595, head ≈ (500-700, 150-330), feet ≈ (480-720, 660-780))
  const jobs = [
    ['RECROP_F13_face2', 'F7_hostHero', 470, 130, 300, 240],
    ['RECROP_F14_ground2', 'F7_hostHero', 380, 600, 460, 220],
    ['RECROP_D5_rows', 'D5_costStack_late', 100, 200, 950, 560],
    ['RECROP_U5a_rows_beatA', 'D5_costStack_early', 100, 200, 950, 560],
  ];
  for (const [name, base, cx, cy, cw, ch] of jobs) {
    const a = await loadImage(path.join(ev, 'before', 'BEFORE_' + base + '.png'));
    const b = await loadImage(path.join(ev, 'after', 'AFTER_' + base + '.png'));
    const c = createCanvas(cw, ch * 2 + 6);
    const x = c.getContext('2d');
    x.fillStyle = '#301810'; x.fillRect(0, 0, cw, ch * 2 + 6);
    x.drawImage(a, cx, cy, cw, ch, 0, 0, cw, ch);
    x.drawImage(b, cx, cy, cw, ch, 0, ch + 6, cw, ch);
    fs.writeFileSync(path.join(ev, 'comp', name + '.png'), c.toBuffer('image/png'));
    console.log('✓ ' + name);
  }
  // D10: room luminance (bottom-right room patch) before vs after
  for (const [label, file] of [['ch4 constraintMap', 'D10_room_ch4'], ['ch6 fourDoors', 'D10_room_ch6']]) {
    for (const pack of ['before', 'after']) {
      const img = await loadImage(path.join(ev, pack, pack.toUpperCase() + '_' + file + '.png'));
      const c = createCanvas(img.width, img.height);
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0);
      const d = x.getImageData(1500, 850, 420, 220).data;
      let sum = 0, n = 0;
      for (let i = 0; i < d.length; i += 40) { sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; n++; }
      console.log(label, pack, 'room luminance:', (sum / n).toFixed(1));
    }
  }
})();
