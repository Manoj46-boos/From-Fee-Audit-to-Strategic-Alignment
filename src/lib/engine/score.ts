/**
 * THE SCORE, AS DATA — "MARBLE HALL". The Suite's underscore: a slow,
 * felt-piano-led walk in D minor at 68 BPM — private-bank marble halls,
 * not newsroom energy. Chords move i–VI–iv–v and around; the pad is a
 * warm choir bed, the bass an upright, the pulse a soft brush tick, and
 * the melody a glass-bell arpeggio. Single source of truth for the three
 * bed renderers: the deterministic DSP fallback in audio.ts, the MIDI
 * exporter, and the offline soundfont bed render.
 *
 * Completely different music from the previous film's C-major 92 BPM
 * bright bed — same engine, new score, by design.
 */

import { seededRandom } from './easing';

// SD-1 / U5 (visual review 2026-12 — THE ONE-CONSTANT FIX): the score
// rendered at 24 kHz — everything above 12 kHz (cymbal shimmer, piano
// air, the brush pulse) was gone from the film's music; on headphones
// that is the exact dullness separating "fine" from "premium". The
// bed render + the loader's own resample path both key off this
// constant (beds.ts resamples any file rate to SR_BGM), so 48 kHz is
// a one-line change; `node scripts/render-bed.mjs` re-renders the
// WAVs at the new rate natively.
export const SR_BGM = 48000;
export const BPM = 68;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const LOOP_BARS = 4;
export const LOOP_DUR = BAR * LOOP_BARS; // ≈ 14.12 s
export const LOOP_LEN = Math.round(LOOP_DUR * SR_BGM);

// ── Note vocabulary ──────────────────────────────────────────────────────────

const NOTE_VALUES: Record<string, number> = {
  C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5,
  'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11,
};

/** 'C3' → MIDI 48 (C4 = 60). Unknown names fall back to 60. */
export function midiOf(note: string): number {
  const m = note.match(/^([A-G]#?)(-?\d)$/);
  if (!m) return 60;
  return NOTE_VALUES[m[1]] + (Number(m[2]) + 1) * 12;
}

export const CHORDS: Record<string, { root: string; notes: string[] }> = {
  Dm9:     { root: 'D2',  notes: ['D3', 'A3', 'C4', 'E4'] },
  Dm7:     { root: 'D2',  notes: ['D3', 'A3', 'C4', 'F4'] },
  Bbmaj9:  { root: 'A#1', notes: ['A#2', 'F3', 'A3', 'D4'] },
  Bbmaj7:  { root: 'A#1', notes: ['A#2', 'F3', 'A3', 'D4'] },
  Gm7:     { root: 'G2',  notes: ['G2', 'A#3', 'D4', 'F4'] },
  Am7:     { root: 'A2',  notes: ['A2', 'E3', 'G3', 'C4'] },
  C69:     { root: 'C2',  notes: ['C3', 'G3', 'A3', 'D4'] },
  Fmaj9:   { root: 'F2',  notes: ['F2', 'C3', 'A3', 'G4'] },
  F69:     { root: 'F2',  notes: ['F2', 'C3', 'A3', 'D4'] },
};

export type Mood = 'noir' | 'elegant' | 'contemplative' | 'curious' | 'ascent' | 'resolve';

export const PROGRESSIONS: Record<Mood, string[]> = {
  noir:          ['Dm9', 'Bbmaj9', 'Gm7', 'Am7'],
  contemplative: ['Bbmaj9', 'Fmaj9', 'Dm9', 'Am7'],
  curious:       ['Gm7', 'C69', 'Am7', 'Dm9'],
  elegant:       ['Fmaj9', 'C69', 'Bbmaj9', 'Am7'],
  ascent:        ['Bbmaj9', 'C69', 'Dm9', 'Am7'],
  resolve:       ['Bbmaj7', 'Gm7', 'Dm9', 'Dm9'],
};

/** All distinct moods used by the chapter map (bed render covers these). */
export const MOODS: Mood[] = ['noir', 'contemplative', 'curious', 'elegant', 'ascent', 'resolve'];

/**
 * The Suite's chapter-mood journey (7 chapters):
 * cold open noir → pricing contemplative → incentives curious →
 * mandate contemplative → personalization elegant → stress noir →
 * the decision resolve.
 */
export const CHAPTER_MOODS: Mood[] = [
  'noir', 'contemplative', 'curious', 'contemplative', 'elegant', 'noir', 'resolve',
];

export function levelFor(mood: Mood, vol: number): number {
  const base = 0.5 * vol;
  switch (mood) {
    case 'noir': return base * 0.62;
    case 'contemplative': return base * 0.82;
    case 'curious': return base * 0.9;
    case 'elegant': return base;
    case 'ascent': return base * 1.08;
    case 'resolve': return base * 0.95;
  }
}

// ── The score ────────────────────────────────────────────────────────────────

export type VoiceName = 'pad' | 'piano' | 'bass' | 'shaker' | 'kick';

/**
 * One played note. `vel`/`pan` are absolute DSP velocities (the DSP
 * fallback renders them 1:1); `midiVelocityFor()` maps them to musical
 * MIDI velocities for the soundfont/MIDI renderers.
 */
export interface ScoreNote {
  voice: VoiceName;
  midi: number;
  startSec: number;
  durSec: number;
  vel: number;
  pan: number;
}

/**
 * General MIDI mapping for the soundfont render: choir-warm pad → Voice
 * Aahs, the felt piano → Acoustic Grand, the upright bass → Acoustic
 * Bass, the brush pulse → closed hi-hat, the heartbeat → side stick.
 * The engine's meridian chimes stay hand-drawn DSP on top.
 */
export const GM_MAP: Record<VoiceName, { bank: number; program: number; drum: boolean }> = {
  pad:   { bank: 0,   program: 52, drum: false }, // Voice Aahs (choir-warm)
  piano: { bank: 0,   program: 0,  drum: false }, // Acoustic Grand
  bass:  { bank: 0,   program: 32, drum: false }, // Acoustic Bass (upright)
  shaker:{ bank: 128, program: 0,  drum: true  }, // GM kit · closed hi-hat (key 42)
  kick:  { bank: 128, program: 0,  drum: true  }, // GM kit · side stick (key 37)
};

/** Percussion keys for the drum voices (ignored for melodic voices). */
export const DRUM_KEYS: Record<'shaker' | 'kick', number> = {
  shaker: 42, // Closed Hi-Hat — the brush pulse
  kick: 37,   // Side Stick — the heartbeat
};

/** DSP score velocity → musical MIDI velocity (1..127), per voice. */
export function midiVelocityFor(n: ScoreNote): number {
  let v: number;
  switch (n.voice) {
    case 'pad':    v = 28 + n.vel * 90;  break;
    case 'piano':  v = 40 + n.vel * 260; break;
    case 'bass':   v = 45 + n.vel * 180; break;
    case 'shaker': v = 25 + n.vel * 350; break;
    case 'kick':   v = 50 + n.vel * 200; break;
  }
  return Math.max(1, Math.min(127, Math.round(v)));
}

/**
 * One 4-bar loop of a mood as note events. Deterministic per (mood,
 * variant). The arrangement: a choir-warm pad on full bars, the upright
 * bass walking the root, a mood-dependent brush pulse, and the
 * glass-bell piano arpeggio answering the harmony a register up.
 */
export function moodScore(mood: Mood, variant: number): ScoreNote[] {
  const notes: ScoreNote[] = [];
  const rng = seededRandom(variant * 811 + mood.length * 173 + 29);
  const prog = PROGRESSIONS[mood];
  const eighth = BEAT * 0.5;

  // the DSP renderer draws its brush noise from the same seeded stream
  // (2880 draws per 0.12 s hit); consume those draws here in the same
  // order so the arpeggio rolls below see the identical stream state.
  const NOISE_DRAWS_PER_HIT = Math.round(0.12 * SR_BGM);
  const burnShakerNoise = (hits: number) => {
    for (let h = 0; h < hits; h++) for (let i = 0; i < NOISE_DRAWS_PER_HIT; i++) rng();
  };

  // the glass-bell arpeggio's per-mood density — hoisted above the bar
  // loop (U-8's solo-bar cap reads it before the arpeggio block)
  const density =
    mood === 'noir' ? 0.3
    : mood === 'contemplative' ? 0.55
    : mood === 'curious' ? 0.68
    : mood === 'elegant' ? 0.78
    : mood === 'ascent' ? 0.85
    : 0.6;

  for (let bar = 0; bar < LOOP_BARS; bar++) {
    const barT = bar * BAR;
    const chordName = prog[bar % 4];
    const chord = CHORDS[chordName];
    // U-8 (fix-run 2026-12 — THE SOLO BAR): the loop BREATHES on a 2-bar
    // dynamic arc — bar 3 (0-based 2) halves the choir and the pulse; the
    // final bar drops to the SPARSE register: pad at 15%, the pulse
    // silent, the bass a shadow, and the glass-bell piano carrying the
    // bar alone. The bed now EXHALES into every loop turn instead of
    // compressing into a wall (the review measured the material at LRA
    // 1.7 — one flat loudness; the target is >= 4). Both bed renderers
    // (SF2 + DSP) read this same score, so the level-match stays honest.
    // Musical read: the Marble Hall's solo piano answers every fourth bar.
    const soloBar = bar === LOOP_BARS - 1;
    const halfBar = bar === LOOP_BARS - 2;
    const padK = soloBar ? 0.08 : halfBar ? 0.5 : 1;
    const bassK = soloBar ? 0.2 : halfBar ? 0.7 : 1;
    const pulseOn = !soloBar;
    const pulseK = halfBar ? 0.55 : 1;
    const arpK = soloBar ? 1.45 : halfBar ? 1.1 : 1;
    const arpDensityK = soloBar ? Math.min(0.5, 0.35 / density) : 1;

    // pad — full bar, every chord tone (the choir breathes in at the bar)
    chord.notes.forEach((n) => {
      notes.push({ voice: 'pad', midi: midiOf(n), startSec: barT, durSec: BAR * 1.02, vel: 0.30 * padK, pan: 0 });
    });
    // bass — the root, half position + a soft octave answer on beat 3
    notes.push({ voice: 'bass', midi: midiOf(chord.root), startSec: barT, durSec: BAR * 0.52, vel: 0.42 * bassK, pan: 0 });
    notes.push({ voice: 'bass', midi: midiOf(chord.root) + 7, startSec: barT + BEAT * 2, durSec: BAR * 0.4, vel: 0.26 * bassK, pan: 0.1 });

    // the pulse, per mood: elegant/ascent walk eighths; curious keeps
    // beats 2 & 4; the dark rooms breathe unforced (no pulse at all)
    if (pulseOn && (mood === 'elegant' || mood === 'ascent')) {
      for (let e = 0; e < 8; e++) {
        const accent = e % 2 === 0 ? 0.8 : 0.42;
        notes.push({ voice: 'shaker', midi: DRUM_KEYS.shaker, startSec: barT + e * eighth, durSec: 0.12, vel: 0.3 * accent * pulseK, pan: 0.14 });
      }
      burnShakerNoise(8);
      // the side-stick heartbeat lands once per bar, on 2
      notes.push({ voice: 'kick', midi: DRUM_KEYS.kick, startSec: barT + BEAT, durSec: 0.3, vel: 0.3 * pulseK, pan: -0.08 });
    } else if (pulseOn && mood === 'curious') {
      notes.push({ voice: 'shaker', midi: DRUM_KEYS.shaker, startSec: barT + BEAT, durSec: 0.12, vel: 0.22 * pulseK, pan: 0.14 });
      notes.push({ voice: 'shaker', midi: DRUM_KEYS.shaker, startSec: barT + BEAT * 3, durSec: 0.12, vel: 0.18 * pulseK, pan: 0.14 });
      burnShakerNoise(2);
    } else if (pulseOn && mood === 'resolve') {
      notes.push({ voice: 'kick', midi: DRUM_KEYS.kick, startSec: barT + BEAT * 2, durSec: 0.3, vel: 0.26 * pulseK, pan: -0.08 });
    }

    // the glass-bell arpeggio — the melody of the bed; density per mood,
    // register a step up (the previous film's low felt-piano roll dies here)
    const arpNotes = [...chord.notes.slice(1).map((n) => n.replace(/(\d)$/, (d) => String(Number(d) + 1))), chord.notes[1]];
    for (let step = 0; step < 8; step++) {
      if (rng() < density * arpDensityK) {
        const ni = (step + bar + variant) % arpNotes.length;
        let note = arpNotes[ni];
        if (rng() < 0.15) {
          note = note.replace(/(\d)$/, (d) => String(Number(d) + 1));
        }
        const swing = (rng() - 0.5) * 0.03;
        const vel = (0.36 + rng() * 0.24) * arpK;
        const pan = (rng() - 0.5) * 1.2;
        const startSec = Math.max(0, barT + step * eighth + swing);
        notes.push({ voice: 'piano', midi: midiOf(note), startSec, durSec: 2.6, vel, pan });
      }
    }
  }

  return notes;
}

/** Absolute DSP velocities for a mood loop at a given mix volume. */
export function scaledScore(mood: Mood, variant: number, vol: number): ScoreNote[] {
  const lv = levelFor(mood, vol);
  return moodScore(mood, variant).map((n) => ({ ...n, vel: n.vel * lv }));
}

// ── THE MERIDIAN THEME — 8 bars, stated three times ──────────────────────────
// The show theme quotes the MERIDIAN CHIME (A5→E5, the two-note glass
// gesture the audience hears on every chapter card) as its opening
// gesture, then answers with a falling D-minor resolution. Fully
// deterministic — pure data, no rng, so every statement is identical.

export const THEME_BARS = 8;
export const THEME_DUR = BAR * THEME_BARS; // ≈ 28.2 s

/** The theme's own progression — the minor question → the major answer. */
const THEME_PROGRESSION = ['Dm9', 'Bbmaj9', 'Fmaj9', 'C69', 'Dm9', 'Bbmaj9', 'Gm7', 'Dm9'];

/** [midi, bar, beat, durBeats, vel, pan] — the melody, phrase by phrase. */
const THEME_MELODY: Array<[number, number, number, number, number, number]> = [
  // phrase 1 — the meridian chime quote, unhurried: A5 … E5
  [81, 0, 0, 2, 0.44, -0.15],
  [76, 0, 2, 2, 0.40, 0.20],
  // the answer settles: D5 C#5 D5
  [74, 1, 0, 1.5, 0.46, 0.10],
  [73, 1, 1.5, 0.5, 0.34, -0.20],
  [74, 1, 2, 2, 0.42, 0.15],
  // phrase 2 — descending: C5 A4 F4
  [72, 2, 0, 1, 0.38, -0.10],
  [69, 2, 1, 1, 0.36, 0.20],
  [65, 2, 2, 2, 0.40, 0.00],
  // lift into the second half: G4 A4 C5
  [67, 3, 0, 2, 0.38, -0.20],
  [69, 3, 2, 1, 0.36, 0.10],
  [72, 3, 3, 1, 0.38, 0.20],
  // phrase 3 — the question returns higher: F5 E5 D5
  [77, 4, 0, 2, 0.44, -0.10],
  [76, 4, 2, 1, 0.38, 0.20],
  [74, 4, 3, 1, 0.36, -0.15],
  // settles: D5 C5
  [74, 5, 0, 2, 0.42, 0.10],
  [72, 5, 2, 2, 0.36, -0.20],
  // phrase 4 — the walk home: A4 … C5 D5
  [69, 6, 0, 2, 0.40, 0.00],
  [72, 6, 2, 0.5, 0.34, 0.20],
  [74, 6, 2.5, 0.5, 0.36, 0.25],
  // resolution — D5 held over Dm9
  [74, 7, 0, 4, 0.48, 0.00],
];

/**
 * The theme as note events, truncated to `bars` (2 = the signature quote,
 * 4 = the A-phrase statement, 8 = the full arc). Melody in the felt-piano
 * voice, soft pad chords, single-note bass — a foreground gesture over
 * the bed, never a second bed.
 */
export function themeScore(bars: number = THEME_BARS): ScoreNote[] {
  const notes: ScoreNote[] = [];
  const nBars = Math.max(1, Math.min(THEME_BARS, bars));
  for (let bar = 0; bar < nBars; bar++) {
    const barT = bar * BAR;
    const chord = CHORDS[THEME_PROGRESSION[bar]];
    chord.notes.forEach((n) => {
      notes.push({ voice: 'pad', midi: midiOf(n), startSec: barT, durSec: BAR * 1.02, vel: 0.10, pan: 0 });
    });
    notes.push({ voice: 'bass', midi: midiOf(chord.root), startSec: barT, durSec: BAR * 0.92, vel: 0.18, pan: 0 });
    // the brush pulse — back half only, light
    if (bar >= 4) {
      notes.push({ voice: 'shaker', midi: DRUM_KEYS.shaker, startSec: barT + BEAT * 1.5, durSec: 0.12, vel: 0.16, pan: 0 });
      notes.push({ voice: 'shaker', midi: DRUM_KEYS.shaker, startSec: barT + BEAT * 3.5, durSec: 0.12, vel: 0.12, pan: 0 });
    }
  }
  for (const [midi, bar, beat, durBeats, vel, pan] of THEME_MELODY) {
    const startSec = bar * BAR + beat * BEAT;
    if (startSec >= nBars * BAR - 0.05) continue;
    notes.push({ voice: 'piano', midi, startSec, durSec: durBeats * BEAT, vel, pan });
  }
  return notes;
}

/** The coda — bar 8 alone (the held D5 over Dm9): appended after a 4-bar
 *  statement so the end screen both quotes the theme AND resolves it. */
export function themeCoda(): ScoreNote[] {
  return themeScore(THEME_BARS).filter((n) => n.startSec >= 7 * BAR - 0.05)
    .map((n) => ({ ...n, startSec: n.startSec - 7 * BAR }));
}
