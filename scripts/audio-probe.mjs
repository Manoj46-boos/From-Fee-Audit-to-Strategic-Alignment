/**
 * audio-probe.mjs — measured BEFORE/AFTER audio evidence for SD-1/SD-2/SD-3.
 * Reads a PCM16 stereo 48k WAV (the production mix) and measures:
 *   1. true peak (dBFS)                     — SD-3
 *   2. cue-time transient audibility        — SD-1 (RMS at cue vs local floor)
 *   3. loop-seam discontinuity              — SD-2 (max sample jump at seam vs control)
 * Usage: node scripts/audio-probe.mjs <mix.wav> <report.json>
 */
import fs from 'node:fs';

const [, , wavPath, outPath] = process.argv;
const buf = fs.readFileSync(wavPath);
// parse 44-byte canonical PCM16 stereo header written by render-clip-premium
const nSamples = Math.floor((buf.length - 44) / 4);
const L = new Float32Array(nSamples), R = new Float32Array(nSamples);
for (let i = 0; i < nSamples; i++) {
  L[i] = (buf.readInt16LE(44 + i * 4) | 0) / 32768;
  R[i] = (buf.readInt16LE(46 + i * 4) | 0) / 32768;
}
const SR = 48000;

// 1. true peak (sample peak, inter-sample overshoot ignored — same metric family)
let peak = 0;
for (let i = 0; i < nSamples; i++) {
  const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
  if (a > peak) peak = a;
}
const truePeakDb = 20 * Math.log10(peak);

// 2. cue audibility: RMS in a 90ms window at the cue vs the local 600ms floor
function rmsAt(tSec, winMs) {
  const n0 = Math.round(tSec * SR), n1 = Math.min(nSamples, n0 + Math.round(winMs / 1000 * SR));
  let s = 0, c = 0;
  for (let i = Math.max(0, n0); i < n1; i++) { const v = (L[i] + R[i]) * 0.5; s += v * v; c++; }
  return Math.sqrt(s / Math.max(1, c));
}
function localFloor(tSec, spanMs = 600, skipMs = 120) {
  // floor = min RMS over sliding 120ms windows in the ±span — the bed+VO level
  let min = 1;
  const half = Math.round(spanMs / 2000 * SR);
  const c0 = Math.round(tSec * SR);
  for (let o = -half; o < half; o += Math.round(skipMs / 1000 * SR / 2)) {
    const r = rmsAt((c0 + o) / SR, 90);
    if (r < min) min = r;
  }
  return min;
}
// penTick cues in the shipped mix: checklistPlate c6-check beat 2 sentence starts
const CUES = [
  { label: 'penTick@691.05 (c6-check sent2)', t: 691.05 },
  { label: 'penTick@695.204 (c6-check sent3)', t: 695.204 },
  { label: 'penTick@134.4? (c2-stack rows)', t: 134.411 },
];
const cueRows = CUES.map((c) => {
  const cue = rmsAt(c.t, 90);
  const floor = localFloor(c.t);
  return { ...c, cueRms: cue.toFixed(5), localFloor: floor.toFixed(5), cueDbAboveFloor: (20 * Math.log10(cue / floor)).toFixed(1) };
});

// 3. loop-seam discontinuity: max |x[n+1]-x[n]| in ±60ms around seams vs control
const LOOP = 14.1176; // LOOP_DUR (68 BPM, 4 bars)
const ch2Start = 112.599; // chapter 2 (contemplative) start
function jumpScore(tSec, winMs = 60) {
  const n0 = Math.round((tSec - winMs / 2000) * SR);
  const n1 = Math.min(nSamples - 1, n0 + Math.round(winMs / 1000 * SR));
  let mx = 0;
  for (let i = Math.max(1, n0); i < n1; i++) {
    const d = Math.abs((L[i] + R[i]) - (L[i - 1] + R[i - 1]));
    if (d > mx) mx = d;
  }
  return mx;
}
const seams = [1, 2, 3, 4].map((k) => ch2Start + k * LOOP + 0.05); // +0.05: duck ramps land off the exact seam
const controls = [130.0, 158.3, 187.1, 201.4];
const seamMax = Math.max(...seams.map((t) => jumpScore(t)));
const ctrlMax = Math.max(...controls.map((t) => jumpScore(t)));

// loudness proxy (RMS of the whole mix)
let sum = 0;
for (let i = 0; i < nSamples; i += 97) { const v = (L[i] + R[i]) * 0.5; sum += v * v; }
const rmsAll = Math.sqrt(sum / Math.ceil(nSamples / 97));

// 3b. loop self-similarity: envelope correlation between t and t+LOOP_DUR
// (the material the viewer hears across a long hold — SD-2's fatigue metric)
function envelope(t0Sec, durSec, bins = 400) {
  const out = new Float32Array(bins);
  const n0 = Math.round(t0Sec * SR);
  const per = Math.max(1, Math.floor(durSec * SR / bins));
  for (let b = 0; b < bins; b++) {
    let s = 0;
    for (let i = n0 + b * per; i < Math.min(nSamples, n0 + (b + 1) * per); i += 4) {
      const v = (L[i] + R[i]) * 0.5; s += v * v;
    }
    out[b] = Math.sqrt(s / per * 4);
  }
  return out;
}
function corr(a, b) {
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
  for (let i = 0; i < a.length; i++) { sa += a[i]; sb += b[i]; saa += a[i] * a[i]; sbb += b[i] * b[i]; sab += a[i] * b[i]; }
  const cov = sab / a.length - (sa / a.length) * (sb / a.length);
  const va = saa / a.length - (sa / a.length) ** 2;
  const vb = sbb / a.length - (sb / a.length) ** 2;
  return cov / Math.sqrt(Math.max(1e-12, va * vb));
}
// chapter 2 (contemplative) runs 112.6→255.0s: three consecutive loops
const eA = envelope(ch2Start + 2 * LOOP, LOOP);
const eB = envelope(ch2Start + 3 * LOOP, LOOP);
const eSame = corr(eA, envelope(ch2Start + 2 * LOOP, LOOP));      // identity sanity ≈1
const loopCorr = corr(eA, eB);                                     // consecutive-loop self-similarity

const report = {
  file: wavPath,
  durationS: (nSamples / SR).toFixed(1),
  truePeakDbfs: truePeakDb.toFixed(2),
  mixRms: rmsAll.toFixed(4),
  cueAudibility: cueRows,
  loopSeam: { loopDurS: LOOP, seamJumpMax: seamMax.toFixed(4), controlJumpMax: ctrlMax.toFixed(4), ratio: (seamMax / ctrlMax).toFixed(2), consecutiveLoopCorr: loopCorr.toFixed(3), identitySanity: eSame.toFixed(3) },
};
fs.writeFileSync(outPath, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
