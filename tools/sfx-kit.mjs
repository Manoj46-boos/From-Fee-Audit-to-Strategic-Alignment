/**
 * tools/sfx-kit.mjs — UPG-6: the sound-effects cue layer.
 *
 * Zero assets: six premium UI SFX synthesized with pure math (44.1k mono
 * PCM16), cue-mapped to the scene types the film already has, mixed under
 * the voice (sidechain: -6 dB while VO is active — same duck floor the
 * score uses). Royalty-free by construction: the audio is generated, not
 * sampled, so monetization is clean.
 *
 *   node tools/sfx-kit.mjs --out /tmp/sfx --preview tick
 *   → writes <name>.wav files + cue-map.json
 */
import fs from 'node:fs';
import path from 'node:path';

const SR = 44100;
const env = (t, a, d) => Math.min(1, t / a) * Math.exp(-Math.max(0, t - a) / d);

const SYNTHS = {
  // pen tick — a 2.2kHz wood-core click with 60ms decay (checklist rows)
  penTick: () => Array.from({ length: 0.09 * SR }, (_, i) => {
    const t = i / SR;
    const f = 2200 - 1400 * t / 0.09;
    return 0.5 * env(t, 0.002, 0.028) * (Math.sin(2 * Math.PI * f * t) * 0.6 +
      (Math.random() * 2 - 1) * 0.12 * Math.exp(-t / 0.012));
  }),
  // soft door thunk — 90Hz body + 180Hz knock (fourDoors card lands)
  doorThunk: () => Array.from({ length: 0.22 * SR }, (_, i) => {
    const t = i / SR;
    return 0.6 * env(t, 0.004, 0.09) * (Math.sin(2 * Math.PI * 88 * t) * 0.7 +
      Math.sin(2 * Math.PI * 176 * t * (1 - 0.3 * t)) * 0.3);
  }),
  // paper slide — filtered noise swell with 140ms body (renewal brief)
  paperSlide: () => Array.from({ length: 0.34 * SR }, (_, i) => {
    const t = i / SR;
    const n = Math.random() * 2 - 1;
    let lp = 0;   // one-pole LP
    return 0.42 * env(t, 0.05, 0.16) * (lp = lp + 0.18 * (n - lp));
  }),
  // champagne shimmer — decaying 4-partial bell (reveal beats, seal)
  shimmer: () => Array.from({ length: 0.9 * SR }, (_, i) => {
    const t = i / SR;
    const partials = [1567, 2093, 2637, 3136];
    return 0.32 * env(t, 0.01, 0.34) * partials.reduce((a, f, k) =>
      a + Math.sin(2 * Math.PI * f * t) * (0.5 / (k + 1)), 0);
  }),
  // gilded shutter whoosh — band-passed noise sweep (chapter transitions)
  shutterWhoosh: () => Array.from({ length: 0.5 * SR }, (_, i) => {
    const t = i / SR, n = Math.random() * 2 - 1;
    let bp = 0, bp2 = 0;
    const f = 300 + 2200 * Math.sin(Math.PI * Math.min(1, t / 0.5));
    const k = 0.08 + 0.35 * (f / 2500);   // resonant band-pass
    bp2 += k * (bp - bp2) + k * (n - bp); bp = bp + k * (n - bp);
    return 0.5 * env(t, 0.08, 0.22) * bp2 * 2.4;
  }),
  // receipt pop — 660→880 two-tone chip (PP-2 receipt chip lands)
  receiptPop: () => Array.from({ length: 0.16 * SR }, (_, i) => {
    const t = i / SR;
    const f = t < 0.06 ? 660 : 880;
    return 0.4 * env(t, 0.003, 0.05) * Math.sin(2 * Math.PI * f * t);
  }),
};

// the cue map: which SFX rides which scene moment, at what gain, pre-ducked
const CUES = [
  { scene: 'checklistPlate', event: 'row-appear',  sfx: 'penTick',      gain: 0.5 },
  { scene: 'costStack',      event: 'row-appear',  sfx: 'penTick',      gain: 0.5 },
  { scene: 'fourDoors',      event: 'door-focus',  sfx: 'doorThunk',    gain: 0.6 },
  { scene: 'renewalBrief',   event: 'card-appear', sfx: 'paperSlide',   gain: 0.55 },
  { scene: 'statPlate',      event: 'land',        sfx: 'shimmer',      gain: 0.6 },
  { scene: 'chapterCard',    event: 'ceremony',    sfx: 'shutterWhoosh',gain: 0.45 },
  { scene: 'trendBars',      event: 'chip-land',   sfx: 'receiptPop',   gain: 0.5 },
  { scene: 'bigLine',        event: 'statement',   sfx: 'shimmer',      gain: 0.35 },
];

export function renderSfxKit(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const written = [];
  for (const [name, synth] of Object.entries(SYNTHS)) {
    const s = synth().map((v) => Math.max(-1, Math.min(1, v)));
    const buf = Buffer.alloc(44 + s.length * 2);
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + s.length * 2, 4); buf.write('WAVE', 8);
    buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
    buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28);
    buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36);
    buf.writeUInt32LE(s.length * 2, 40);
    s.forEach((v, i) => buf.writeInt16LE(Math.round(v * 32767 * 0.9), 44 + i * 2));
    const p = path.join(outDir, `${name}.wav`);
    fs.writeFileSync(p, buf);
    written.push({ name, file: p, durMs: Math.round(s.length / SR * 1000) });
  }
  fs.writeFileSync(path.join(outDir, 'cue-map.json'), JSON.stringify(CUES, null, 1));
  return written;
}

// mix preview: duck any external buffer by the same floor the score uses
export function duckUnderVoice(samples, rate, voiceActive) {
  // voiceActive: boolean per ~5ms grid; -6 dB while voice is on
  const g = voiceActive ? 0.5 : 1.0;
  return samples.map((v) => v * g);
}

const isMain = process.argv[1] && process.argv[1].endsWith('sfx-kit.mjs');
if (isMain) {
  const i = process.argv.indexOf('--out');
  const written = renderSfxKit(i >= 0 ? process.argv[i + 1] : '/tmp/sfx');
  for (const w of written) console.log(`${w.name}.wav  ${w.durMs}ms`);
  console.log('cue-map.json written');
}
