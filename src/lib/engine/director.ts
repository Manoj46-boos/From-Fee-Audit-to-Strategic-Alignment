/**
 * The Director — draws any frame of the video at time t.
 * Scene registry, scene-group persistence (beats sharing a sceneKey),
 * Ken Burns camera, chapter cards, captions, watermark, progress bar,
 * grain, vignette, and the global light fades.
 */

import { clamp01, easeInQuad, easeInOutSine, easeOutCubic, hashStr } from './easing';
import { PALETTE, paintBg, rgba, FONT_DISPLAY, FONT_UI, drawRoomRail, drawChapterRoom, getRoomFamily, setRoomFamily, setWashChapter, setRoomLook } from './theme';
import { drawScreenSource } from './charts';
import { drawGrain, lightVignette, bokehField, scalePunch, camState, guardCamState, kWipe, fgBokeh, dofPass, chapterAccent, drawK3D } from './effects';
import { drawParticles, emitterKindFor } from './particles';
import { drawCaptions, drawChapterCard, drawChapterLabel, drawProgressBar, drawWatermark, drawTestMapCallback } from './textfx';
import { Timeline, beatAt } from './timeline';
// U-6 (fix-run 2026-12 — THE MOTION CONTRAST): the breath clock reads the
// script's own sentence texts (same splitSentences pass the timeline rides).
import { SCRIPT } from './script-data';
import { splitSentences } from './easing';
import { SceneCtx, SceneDrawer, REACTIONS, reactionAt, resetHeadlineDedup } from './scene-context';
// R-7 (market-standard visual audit — UPGRADE C): the fourth chapter tone.
import { CHAPTER_TONES_V2 } from './upgrade-c';
import { collisionGuard, collisionGuard as guardRef, resetGuard, setGuardOverlay, setGuardCamera, collectViolations, registeredAreaFraction , declaredSourceBound, resetSourceBound } from './collision';
import { AMP, HERO } from './perception';
// PHASE 1 (100-Judge audit Table 6): per-frame registry resets for the
// scale law + the prop ledger (the harness asserts them per evidence frame).
import { resetFigureRegistry } from './scale-law';
// PHASE 3 COMPOSITION (Visual Audit — Composition & value): the per-frame
// family context (scene drawers read it to register occupancy) + the
// occupancy registry reset beside the scale-law reset.
import { setFrameContext, setDividerFrame, resetOccupancy, familyOf } from './composition';
import { resetPropLedger, resetPropDraws } from './scene-props';
import { hostScene, invoiceHook, statPlate, bigLine, questionPlate, quotePlate, closingPlate, commentPrompt, endScreen } from './scenes-suite';
import {
  ledgerBuild, gapBars, costStack, caseFile, auditSpine, nuancePanel, checklistPlate,
  moneyFlow, standardCompare, noteAnatomy, waterfall, twinPortfolios, twrMwr,
  attributionBars, strongWeak, siloedAdvisers, trendBars, constraintMap,
  continuityMap, redFlags, greenFlags, renewalBrief, fourDoors, suiteJourney,
} from './scenes-audit';

export const SCENES: Record<string, SceneDrawer> = {
  host: hostScene,
  invoiceHook: invoiceHook,
  statPlate: statPlate,
  bigLine: bigLine,
  questionPlate: questionPlate,
  quotePlate: quotePlate,
  closingPlate: closingPlate,
  commentPrompt: commentPrompt,
  endScreen: endScreen,
  ledgerBuild: ledgerBuild,
  gapBars: gapBars,
  costStack: costStack,
  caseFile: caseFile,
  auditSpine: auditSpine,
  nuancePanel: nuancePanel,
  checklistPlate: checklistPlate,
  moneyFlow: moneyFlow,
  standardCompare: standardCompare,
  noteAnatomy: noteAnatomy,
  waterfall: waterfall,
  twinPortfolios: twinPortfolios,
  twrMwr: twrMwr,
  attributionBars: attributionBars,
  strongWeak: strongWeak,
  siloedAdvisers: siloedAdvisers,
  trendBars: trendBars,
  constraintMap: constraintMap,
  continuityMap: continuityMap,
  redFlags: redFlags,
  greenFlags: greenFlags,
  renewalBrief: renewalBrief,
  fourDoors: fourDoors,
  suiteJourney: suiteJourney,
};

export interface RenderOptions {
  captions: 'karaoke' | 'simple' | 'off';
  channelName: string;
  nextVideoTitle: string;
  watermark: boolean;
  progressBar: boolean;
}

/** v8: the chapter color journey — a whisper tint rotation so a 17-minute
 *  film travels through color instead of one flat navy. Cost chapters lean
 *  gold, incentive chapters lean jade, stress leans garnet, the decision
 *  chapter resolves gold. Applied as a breathing corner wash in paintBg. */
const CHAPTER_TONES: Array<'up' | 'down' | 'gold' | 'neutral' | 'steel'> = CHAPTER_TONES_V2;

interface Group {
  startMs: number;
  endMs: number;
  beatIdx: number; // index into timeline.beats
  /** S4 (Market-Standard Visual Audit): the sceneKey RUN's span — every
   *  group of a multi-beat scene (the 12s cap re-splits long runs) shares
   *  the run's start/end, so the scenes' BUILD entrances can key on one
   *  continuous run clock (g.sceneT) and one run duration (g.sceneDur).
   *  The build never resets at a beat or re-split seam. */
  runStartMs: number;
  runEndMs: number;
}

function computeGroups(tl: Timeline): Group[] {
  const groups: Group[] = [];
  // 100-JUDGE PANEL / Phase 4 item 1 — HARD 12-SECOND SCENE CAPS (report
  // §6 Phase 4, p.18: "Split any group over 12s at its natural sentence
  // seam (the reframe machinery already exists; the timeline builder
  // needs the cap). Removes the swipe-risk pattern the film's own audit
  // flagged.").
  // The Kurzgesagt law: if the script advances, the image advances. A
  // scene group (consecutive beats sharing a sceneKey) held longer than
  // 12s reads as a still page with a voice over it — the retention risk
  // the report's own audit flagged. Measured on the real timeline: 40 of
  // 48 groups ran over (worst 79.9s), so the cap is the single biggest
  // rhythm change in the film.
  // MECHANISM: every beat boundary is a natural seam (a beat owns its
  // sentences); INSIDE a >12s beat the sentence startMs values are the
  // seams. The split boundary list for a run is therefore: the run's
  // first beat's start, then every later beat's start, then every
  // mid-beat sentence start (of beats longer than the cap) — then the
  // seams are greedily packed so no group exceeds the cap. The scene
  // drawer is unchanged — the SAME scene renders on both sides
  // (sceneKey is equal); gt resets at the new group's start, which is
  // exactly the reframe/reset machinery the camera grammar, exits,
  // bokeh/particle phase and reaction clock already run on at every
  // group start. Deterministic: a pure function of the timeline.
  const SCENE_CAP_MS = 12000;
  // pass 1 — build the run of consecutive beats sharing a sceneKey,
  // collecting all sentence seams as candidate boundaries.
  // R-6 (market-standard visual audit — THE RUN-CLOCK FIX, fixes B-3):
  // runStartMs is the SCENEKEY's first start anywhere in the film — for
  // uninterrupted runs this is the run's own start (unchanged behavior),
  // but an INTERRUPTED run (the same sceneKey re-entering after a host
  // beat, e.g. the two hook-invoice visits around hook-promise) inherits
  // its first visit's start, so a build keyed on g.runT lands ONCE for
  // the whole sceneKey and survives the re-entry seam.
  const firstStartByKey = new Map<string, number>();
  let i = 0;
  while (i < tl.beats.length) {
    const key = tl.beats[i].beat.scene.sceneKey;
    let end = i;
    while (end + 1 < tl.beats.length && tl.beats[end + 1].beat.scene.sceneKey === key) end++;
    // DOSSIER FOLLOW-UP (vision-verified defect): the cold-open re-cut's
    // choreography (conflict 0-1.7s → shock close-up 2.4-4.8s → tear
    // 4.8-7.1s → presentation) is keyed to GROUP-LOCAL time. The 12s cap
    // re-split the ~19s opening beat at its sentence seam, the group clock
    // RESET, and the entire opening REPLAYED on the second group — numbers
    // re-slamming, the shock re-entering, the K re-tearing mid-beat (the
    // harness pick frame caught the replay's dead gap: a lone host, no K).
    // Beats flagged `opening: true` are EXEMPT from the cap: their internal
    // rhythm IS the anti-swipe rhythm (a visible event every ~2s), and the
    // absolute choreography must never reset. Pure function of the script.
    const noCap = tl.beats.slice(i, end + 1).some((b) => (b.beat.scene as any).opening === true);
    // the seam candidates for this run (absolute ms, ascending)
    const seams: number[] = [];
    for (let b = i; b <= end; b++) {
      const beat = tl.beats[b];
      seams.push(beat.startMs);
      if (beat.endMs - beat.startMs > SCENE_CAP_MS) {
        // long beat: its sentence starts are the inner seams (skip the
        // first — it is beat.startMs, already pushed)
        for (const s of beat.sentences.slice(1)) {
          seams.push(s.startMs);
        }
      }
    }
    // pass 2 — greedy pack: for the current group start, take the FARTHEST
    // seam that keeps the span ≤ cap (always at least one seam: the next,
    // because a sentence is the atomic rhythm unit — a >12s sentence
    // stays whole; the report caps groups, not sentences). Close there
    // and restart. The tail closes at the run's end.
    // noCap runs push ONE group spanning the whole beat (choreography-safe).
    const runStart = seams[0];
    const runEnd = tl.beats[end].endMs;
    if (!firstStartByKey.has(key)) firstStartByKey.set(key, runStart);
    const keyStart = firstStartByKey.get(key) ?? runStart;
    if (noCap) {
      groups.push({ startMs: runStart, endMs: runEnd, beatIdx: i, runStartMs: keyStart, runEndMs: runEnd });
      i = end + 1;
      continue;
    }
    let gFrom = runStart;
    while (gFrom < runEnd) {
      // candidates: every seam after gFrom (plus the run end)
      let gTo = gFrom;
      for (let si = 0; si < seams.length; si++) {
        const cand = seams[si];
        if (cand > gFrom && cand - gFrom <= SCENE_CAP_MS) {
          gTo = cand;
        }
      }
      if (runEnd - gFrom <= SCENE_CAP_MS) {
        gTo = runEnd; // the whole tail fits
      }
      if (gTo <= gFrom) {
        // no seam fits — a single >cap sentence span: keep it WHOLE (a
        // sentence is the atomic rhythm unit; the report caps groups,
        // not sentences) — progress is guaranteed because the next
        // iteration's seam scan starts after gFrom, and runEnd always
        // terminates the loop when the tail fits
        gTo = runEnd;
      }
      groups.push({ startMs: gFrom, endMs: gTo, beatIdx: i, runStartMs: keyStart, runEndMs: runEnd });
      gFrom = gTo;
    }
    i = end + 1;
  }
  return groups;
}

let cachedTimeline: Timeline | null = null;
let cachedGroups: Group[] = [];

/** P1-6 (report §12.6): the film's sentences as one flat, absolute-time
 *  list — the talk-cycle grammar keys to SENTENCES, and sentences must not
 *  restart at beat or group boundaries (a thought spans beats; the pose
 *  must span with it). Memoized per timeline like the group map. */
interface FlatSentence {
  lineId: string;
  startMs: number;
  endMs: number;
}
let cachedSentTl: Timeline | null = null;
let cachedSentences: FlatSentence[] = [];
function sentencesFor(tl: Timeline): FlatSentence[] {
  if (cachedSentTl !== tl) {
    cachedSentences = [];
    for (const b of tl.beats) {
      for (const s of b.sentences) {
        cachedSentences.push({ lineId: s.lineId, startMs: s.startMs, endMs: s.startMs + s.audioDurMs });
      }
    }
    cachedSentTl = tl;
  }
  return cachedSentences;
}

/** PANEL-9 R5: scene drawers that threw during this render (deduped).
 *  Read by the studio after a render to list every silently-failed scene. */
export const sceneRenderErrors: { scene: string; message: string }[] = [];

function groupsFor(tl: Timeline): Group[] {
  if (cachedTimeline !== tl) {
    cachedGroups = computeGroups(tl);
    cachedTimeline = tl;
  }
  return cachedGroups;
}

function groupAt(tl: Timeline, tMs: number): Group | null {
  const gs = groupsFor(tl);
  let lo = 0;
  let hi = gs.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const g = gs[mid];
    if (tMs < g.startMs) hi = mid - 1;
    else if (tMs >= g.endMs) lo = mid + 1;
    else return g;
  }
  return gs.length ? gs[Math.min(gs.length - 1, Math.max(0, lo))] : null;
}

/**
 * P1-2 (report) — ONE hero camera move per chapter: the single amplified
 * gesture that anchors its chapter, on top of the always-on drift. Each is a
 * pure function of (gt, groupDur) — scrub-deterministic like everything
 * else — and each chapter's hero scene was picked from the actual script
 * structure. Amplitudes were chosen so bottom-zone content stays clear of
 * the caption pill under the guard's exact-camera mode (setGuardCamera):
 * pushes are capped (+0.035..0.04), trucks are horizontal-only (the pill's
 * y-band never moves).
 * PANEL-10: the LAST rise (ch7 fundSplit) is gone — a rise translates the
 * whole canvas, so it lifted the scene title into the fixed watermark band
 * (D-08) and the callback chip into the caption pill (D-09) in the same
 * breath. Lesson: rises are only safe on scenes with no furniture within
 * amt px of either band; every hero move is now truck or push/pullback,
 * and guard v2 (edge + fixed-furniture checks) sweeps all of them.
 */
const HERO_MOVES: Record<number, { scene: string; move: 'pullback' | 'push' | 'truck' | 'rise'; amt: number }> = {
  // The Suite's hero camera map — one amplified gesture per chapter, chosen
  // from the new script's set pieces. Amplitudes stay inside the guard's
  // certified envelope (pushes ≤0.12, trucks ≤400, pullbacks ≤0.18).
  0: { scene: 'invoiceHook', move: 'pullback', amt: 0.15 },  // the ledger reveals as the camera retreats
  1: { scene: 'costStack', move: 'truck', amt: 140 },        // travel the five layers as they build
  2: { scene: 'moneyFlow', move: 'truck', amt: 180 },        // pan the recommendation chain
  3: { scene: 'twrMwr', move: 'push', amt: 0.10 },           // into the two return questions
  4: { scene: 'constraintMap', move: 'pullback', amt: 0.14 },// the map breathes out
  5: { scene: 'continuityMap', move: 'push', amt: 0.11 },    // into the continuity hub
  6: { scene: 'fourDoors', move: 'pullback', amt: 0.16 },    // the wide farewell to the four doors
};

/** U-6 (fix-run 2026-12 — THE BREATH CLOCK): sentId → sentence text, the
 *  same resolution the premium pass runs. The breath fires on reveal beats
 *  whose active sentence carries a display number — the film's headline
 *  figures ($50,000 · 26.8M · 17% · 37%). Closed form of (lineId,
 *  sentenceT): attack 150ms → hold to 900ms → release by 1200ms. */
let BREATH_MAP: Map<string, string> | null = null;
function breathTextOf(lineId: string): string | undefined {
  if (!BREATH_MAP) {
    BREATH_MAP = new Map();
    SCRIPT.forEach((ch, ci) => ch.beats.forEach((b, bi) => {
      splitSentences(b.vo).forEach((t, si) => BREATH_MAP!.set(`${ci}-${bi}-${si}`, t));
    }));
  }
  return BREATH_MAP.get(lineId);
}
const BREATH_NUM_RE = /\$\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:billion|million|percent)|\b\d{1,3}(?:\.\d+)?\s?%|\bfifty thousand\b|\btwenty six point eight\b|\bthirty seven\b/i;
function breathValue(lineId: string | undefined, sentenceT: number | undefined, voStyle: string | undefined): number {
  if (!lineId || sentenceT === undefined || voStyle !== 'reveal') return 0;
  const text = breathTextOf(lineId);
  if (!text || !BREATH_NUM_RE.test(text)) return 0;
  return easeOutCubic(clamp01(sentenceT / 150)) * (1 - easeOutCubic(clamp01((sentenceT - 900) / 300)));
}

/**
 * Camera v3 (v8 panel). v2 fixed the wobble and added parallax, but the
 * AMPLITUDE was below perception: 0.028 scale over a 6-8s scene is ~30px
 * of edge motion at 1080p — invisible next to a 40px caption. v3 nearly
 * doubles every value: single-subject scenes push 0.052, bigText dollies
 * 0.08, comparisons pull -0.026, drift runs 22/13px. Still slow, still
 * scene-intent-driven, still a pure function of (gt, groupDur) — but now
 * it FELT on a phone screen, which is where the audience actually is.
 * P1-2 (report) adds: the bigText ANTICIPATION pull-back (a 2.2% recoil
 * during the first 700ms that releases into the dolly — the wind-up every
 * slam needs), the per-chapter hero moves above, and the scene EXIT
 * envelope (content drifts up 30px and dissolves through light in the last
 * 420ms of every group — scenes used to cut off mid-life).
 */
function cameraV2(
  ctx: CanvasRenderingContext2D,
  gt: number,
  groupDur: number,
  sceneType: string,
  chapterIdx: number,
  groupIdx: number,
  sceneKey: string,
  /** PHASE 3: the timeline's FINAL group skips the exit grammar entirely —
   *  the film ENDS on its host; an exit animation on the outro both crops
   *  the full-figure close-up (the lift pushed the apex band past the top
   *  edge, sweep-verified) and animates a cut to nothing. */
  isFinalGroup = false,
  /** U-6: the breath push 0..1 — a reveal sentence carrying a display
   *  number pushes the camera 3% over its 1.2s breath window (the same
   *  window the premium pass's veil dims the room). */
  breath = 0
): void {
  const p = clamp01(gt / Math.max(1, groupDur));
  // scenes that present a single subject push in; comparison scenes pull out
  // AUDIT-2 / §10.3 (report Phase 2): the register rises to the panel's
  // numbers — single-subject pushes 0.052 → 0.12, bigText dollies
  // 0.08 → 0.14, comparisons −0.026 → −0.045, drift 22/13 → 34/20. The
  // code's own history conceded the v3 values "still do not FELT on a
  // phone"; these are the report's amplitudes, guard-sweep certified.
  const isComparison =
    sceneType.includes('Compare') || sceneType === 'standardCompare' || sceneType === 'strongWeak' ||
    sceneType === 'twrMwr' || sceneType === 'twinPortfolios' || sceneType === 'greenFlags' ||
    sceneType === 'gapBars' || sceneType === 'nuancePanel';
  // PLAYBOOK D1 (report §8.3 — OPERATOR PERSONALITIES): uniform camera
  // grammar reads as template. Each scene FAMILY now gets its own
  // operator:
  //   STAT rooms (statCards/gauge/pie/dot/fundSplit) — TRIPOD: the
  //     breathing zoom is CUT; one slow push on the hero number only.
  //   JOURNEY charts (chartJourney/chartTwin) — TRACKING: the camera
  //     leads the draw-on head (the existing chartJourney truck,
  //     extended to the twin charts at half weight).
  //   STATEMENT beats (bigText/stampCard) — HARD CUT, ZERO MOTION for
  //     the first 500ms: stillness IS the emphasis (the anticipation
  //     recoil and dolly release AFTER the still frame).
  //   HOST/editorial — keeps the breathing zoom (the house grammar).
  const isStat =
    sceneType === 'statPlate' || sceneType === 'caseFile' ||
    sceneType === 'renewalBrief' || sceneType === 'fourDoors';
  const isStatement = sceneType === 'bigLine' || sceneType === 'closingPlate';
  const isJourney = sceneType === 'suiteJourney' || sceneType === 'trendBars';
  let camScale: number;
  if (isStat) {
    // TRIPOD: locked scale, ONE slow push to the hero number — the push
    // releases after the number lands (~1.6s), 0.06 of travel, held.
    const pushT = easeInOutSine(clamp01((gt - 1600) / Math.max(1, groupDur - 1600)));
    camScale = 1.0 + 0.06 * pushT;
  } else if (isStatement) {
    // STATEMENT: dead still for 500ms, then the dolly releases into it.
    const rel = easeInOutSine(clamp01((gt - 500) / Math.max(1, groupDur - 500)));
    camScale = 0.94 + (AMP.bigTextDolly + 0.04) * rel;
  } else {
    const target = sceneType === 'bigText' ? AMP.bigTextDolly : isComparison ? -0.036 : AMP.scenePush;
    // PHASE-3 (report §11 Phase 3): the camera base was probed as a presenting-
    // scale lever (0.93 → 1.0 for the host stage) and MEASURED against the
    // figure's real envelope: at 1.0 the 2.8 figure's egg dome slices at y=0
    // (head-probe row 0 on the editorial beat — the round-2 head-crop class
    // returns). The 0.93 pull-back is what buys the vertical envelope the
    // 2.8 scale needs (head top ~49, shoes ~791, shadow ~847 — clear of both
    // caption pills); it STAYS. The presenting scale rides HOST_SCALE alone
    // (2.4 → 2.8, +17% linear, +36% figure ink area) — the report's own
    // fallback governs the remainder ("take the area from the empty left
    // third; the composition has headroom to give").
    const zBase = sceneType === 'bigLine' ? 0.90 : isComparison ? 1.0 : 0.93;
    camScale = zBase + target * easeInOutSine(p);
  }
  // P1-2: anticipation pull-back before bigText — recoil up to 3.2% during
  // the first 700ms, releasing straight into the dolly.
  // BLUEPRINT Phase 1: the recoil rises 0.032 -> 0.06 (AMP.anticipation)
  // — "the wind-up must be felt".
  // PLAYBOOK D1: the recoil waits out the 500ms dead-still window (the
  // hard cut lands FIRST; the wind-up belongs to the release, not the
  // statement's arrival).
  if (sceneType === 'bigLine' && gt > 500 && gt < 1200) {
    camScale *= 1 - AMP.anticipation * Math.sin(((gt - 500) / 700) * Math.PI);
  }
  // U-6 (fix-run 2026-12 — THE BREATH PUSH): the headline-number moments
  // push 3% on the same 1.2s window the veil dims — the room leans INTO
  // the number while everything else takes one step back.
  if (breath > 0) camScale *= 1 + 0.03 * breath;
  // AD-2 (fix-run 2026-12 — THE SIGNATURE PUSH): the film's own statement
  // lines ("premium should be a decision, not a default") earn a visible
  // 4% advance on top of the statement dolly — the camera commits to the
  // sentence the way the list scenes never do.
  if (sceneType === 'bigLine' || sceneType === 'closingPlate') {
    const rel = easeInOutSine(clamp01((gt - 500) / Math.max(1, groupDur - 500)));
    camScale *= 1 + 0.04 * rel;
  }
  // slow consistent drift, always screen-left-to-right (no beatIndex term)
  // PREMIUM UPGRADE FIX 4 (100-judge critique §5.1): 22/13 → 52/32 — the
  // baseline drift rises above the 6px phone-feed perception threshold
  // (52px at 1080p = 8.7px at the 320px gate). The settling frame BREATHES.
  // PLAYBOOK D1: STAT rooms and STATEMENT beats run TRIPOD/dead-still —
  // the drift mutes to a whisper there (the number is the event; the
  // camera must not compete with it).
  // M2 FIX (market review §2 — THE PARKED CAMERA): the certified drift
  // (52/32px at 7300/9100ms periods) produced near-zero delta between
  // frames ten seconds apart — on a paused feed the scene looked parked.
  // The drift rises to 78/48px on 6100/7600ms periods: the amplitude is
  // feed-perceptible (13/8px at 320) and the faster periods stop the
  // sine from returning to its start inside a 10s sample gap. The stat
  // and statement floors rise with it (0.25→0.32, 0.10→0.14) — even the
  // tripod rooms breathe; the number still owns the frame.
  const driftK = isStat ? 0.32 : isStatement ? 0.14 : 1;
  // M2 (market review §2 — THE PARKED CAMERA): the drift's PERIODS tighten
  // (7300/9100 → 6100/7600ms) so the sine no longer returns to its start
  // inside a 10s sample gap — the parked-frame read dies via the phase,
  // not the amplitude: camX stays at the guard-certified 52 (the reaction
  // pushes + trucks + reframe stack consume the certified margin; the
  // arbitration sweep measured the wider 68 crossing it by exactly 16px),
  // camY eases 32 → 30, and the perceptible-motion duty rides the trucks,
  // the guaranteed walks, the mid-scene reframe and the scene events.
  // CO-2 (visual review 2026-12 — THE OPERATOR, NOT ONE MOVE): the drift
  // ran the same phase in every scene — every room started its sine at 0
  // moving right, so the film had one energy level ("with one move, the
  // film has one energy"). The phase now keys to the scene (hashStr of
  // the sceneKey): consecutive scenes enter on ALTERNATING drift
  // directions and phases — the room breathes differently everywhere while
  // each scene stays deterministic and scrub-safe.
  const driftPhase = (hashStr(sceneKey || String(groupIdx)) % 1000);
  let camX = Math.sin((gt + driftPhase) / 6100) * 52 * driftK;
  let camY = Math.cos((gt + driftPhase * 1.7) / 7600) * 30 * driftK;
  // CO-2 companion — the MID-HOLD PUSH: host beats longer than 12s earn one
  // 1.05× push at the 55% seam (the operator leans IN on the hold's
  // argument), pure function of gt/groupDur — the second energy level the
  // one-move critique asked for. Host family only; the tripod rooms stay
  // locked on the number.
  if (sceneType === 'host' && groupDur > 12_000) {
    const pushT = clamp01((gt - groupDur * 0.55) / 1200)
      * (1 - clamp01((gt - groupDur * 0.8) / (groupDur * 0.2)));
    camScale *= 1 + 0.05 * pushT;
  }
  // AUDIT-2 / §10.3 (report Phase 2): THE WHIP-TRUCK — every scene-group
  // entry lands with a fast 300ms camera settle from a displaced start
  // (~40px horizontal + a 3px drop), direction alternating by group
  // parity. Premium flat-animation moves the camera boldly BETWEEN stage
  // zones instead of dissolving between them; a tripod with a tremor is
  // now an operator. Exactly 0 at gt ≥ 300 — the handoff to the drift is
  // pop-free, and it stays a pure function of (gt, groupIdx).
  if (gt < 300) {
    const dir = groupIdx % 2 === 0 ? 1 : -1;
    const whip = 1 - easeOutCubic(clamp01(gt / 300));
    // BLUEPRINT Phase 5 (report §11): the whip-truck doubles 40 -> 90px
    // (AMP.whipPx) — scene entries land as an operator's settle, paired
    // with the Phase-4 smear on the slam cuts.
    camX += dir * AMP.whipPx * whip;
    camY += 4 * whip;
    // U2 SAFETY (Market-Standard Visual Audit — LEFT-EDGE SAFE ZONE): a
    // negative-direction whip stacks on the negative sine drift at group
    // entries and swings the title column to x=105 and past (the audit's
    // S-02: moneyFlow's headline oscillated x=99-135 within one scene).
    // The whip's negative extreme floors at -70px so the settle can never
    // compound past the safe zone on negative drift.
    if (camX < -70) camX = -70;
  }
  // AN-3 (visual review 2026-12 — THE MID-HOLD REFRAME): the long
  // data-scene holds (costStack 32s, checklistPlate 26s, waterfall 14s)
  // re-split at the sentence seams, but every group ran the SAME framing —
  // the composition held while only row highlights moved (the novelty
  // audit's quietest windows). Each group now OPENS on a deterministic
  // alternate framing — the pan alternates by group parity, eased in after
  // the whip settles (gt 300→1100ms) so the sentence boundary reads as a
  // deliberate operator reframe — the visible-change lever the retention
  // research prescribes. Pure function of (gt, groupIdx).
  if (sceneType === 'costStack' || sceneType === 'checklistPlate' || sceneType === 'waterfall') {
    const rfT = easeInOutSine(clamp01((gt - 300) / 800));
    if (rfT > 0) {
      const parity = groupIdx % 2 === 0 ? 1 : -1;
      // pan-only (the zoom term cost the sampled frames ~1pp of designed
      // content at the 320 twin — the feed-density gate's floor): the pan
      // alone reads as the operator reframe without reshaping the content.
      camX += parity * 28 * rfT;
      camY += -12 * rfT;
    }
  }
  // P2 U10 (SIMPLIFY THE CAMERA — RETIRED): the micro-event scheduler
  // (a 700ms push + 14px truck every ~4s in chapters 1-3) fought the
  // ambient drift — constant small motion reads nervous, not premium.
  // Fewer, larger events own the frame now: the whip, one hero move per
  // chapter (the hero map), the reaction pushes, and the U14 pattern
  // interrupts (scene/body events, not camera noise). The first-60s
  // cadence is enforced by the interrupt sweep (tools/interrupt-sweep.mjs)
  // instead of a camera tick.
  const _ = chapterIdx; // kept: the chapter-1-3 scope remains meaningful for the sweep
  // PLAYBOOK D1 + D3 follow-up: the chartJourney legacy tracking term is
  // RETIRED — the ch2/ch3 hero TRUCKS (±150-190px) already lead the
  // draw-on; stacking the old ±32px term on top pushed the chart's
  // left edge past the frame bound (the two moves fought each other).
  // chartTwin keeps its (smaller, symmetric) tracking term below.
  // PLAYBOOK D1: the TRACKING operator extends to chartTwin at half
  // weight — the twin charts draw on like the journey does.
  // D3 follow-up: the truck now CENTERS on the draw window's midpoint
  // (the ±16px symmetric sweep keeps the left plot's registered edge
  // inside the frame at every certified camera state; the old −32px
  // one-sided pull dragged the plot's x=190 edge past the bound).
  if (sceneType === 'suiteJourney') {
    const drawP = clamp01(gt / 2600);
    camX += (0.5 - easeOutCubic(drawP)) * 32;
  }
  // P1-2: the chapter's hero move — one amplified gesture per chapter
  const hero = HERO_MOVES[chapterIdx];
  let roll = 0; // P1-9: 0.2° roll rides the trucks (see HERO_MOVES note)
  // P2-4 (100-judge audit, Table 4 — "one true dolly-with-rotate on the
  // formation"): the cold open's K formation gets the film's only
  // combined camera gesture — through the tear (gt 4.4-7.1s) the camera
  // PUSHES IN 5% while ROLLING 0.35° into the strike, both eased and
  // exactly zero at each end (no pop in, no pop out). Dolly + rotate in
  // one operator's move — the camera answers the event.
  if (sceneType === 'invoiceHook' && sceneKey === 'hook-invoice' && gt > 4400) {
    // the cold open's seal moment — through the ledger's build (gt 4.4s+)
    // the camera pushes 6% while rolling 0.9°, both eased and exactly zero
    // at each end (no pop in, no pop out). The Suite's one dolly-with-
    // rotate: the camera answers the invoice reveal.
    const e = easeInOutSine(clamp01((gt - 4400) / 2700));
    const rel = gt > 8200 ? easeInOutSine(clamp01((gt - 8200) / 2400)) : 0;
    camScale += 0.06 * e;
    roll += 0.9 * (1 - rel) * (Math.PI / 180);
  }
  if (hero && hero.scene === sceneType) {
    const e = easeInOutSine(p);
    if (hero.move === 'pullback') camScale -= hero.amt * e;
    else if (hero.move === 'push') camScale += hero.amt * e;
    else if (hero.move === 'truck') {
      camX += hero.amt * (e - 0.5);
      // the roll peaks mid-truck and is exactly 0 at both ends — no pop in,
      // no pop out; ≤3.4px of corner displacement at 0.2°
      roll = 0.2 * (Math.PI / 180) * Math.sin(Math.PI * e);
    }
    else if (hero.move === 'rise') camY -= hero.amt * e;
  }
  // AUDIT-ROUND-2 (fix 27 — SCENE-GROUP CAPS, the mid-scene REFRAME): any
  // group longer than 12 seconds holding ONE staging is a swipe risk
  // ("scene groups holding one staging for ten to twenty seconds with
  // gesture cycling as the only novelty"). At the group's mid-seam the
  // camera now REFRAMES — a 300ms eased truck to a new framing offset that
  // HOLDS through the scene's body, then eases back out through the final
  // 15% so the exit grammar never compounds with it (the guard's edge
  // envelope is certified for the exit stack alone — sweeping taught us the
  // hard way that a reframe HELD to the last frame pushes edge-marginal
  // content past the frame bounds). Same content, new staging — an internal
  // payoff at the seam, on every long scene in the film (host scenes already
  // walk between the widened stage blocks — fix 15; this covers the data
  // rooms). Pure function of (gt, groupDur) — scrub-safe, guard-clean.
  // 100-JUDGE PANEL / Phase 4 item 4.1 — BREAK THE LONG HOLDS: the rule is
  // "no scene group over ≈30s without a reframe, prop arrival, or sub-cut",
  // and the film holds THREE 42-50s stages (D-07: aiDatacenter c6-ai 49.9s,
  // fundSplit c8-fund 42.5s, oddsSpread c8-odds 50.1s — the three longest
  // single-scene holds on the map). Their groups get the reframe at the
  // same amplitudes from 9s (the cap's windows run 8-13s there), and the
  // scenes themselves carry the OTHER half of the fix: a second CONTENT
  // arrival at the stage's own 55% seam (see the drawers — beatP-keyed, so
  // it lands once per stage no matter where the cap's seams fall).
  // M5 FIX (market review §2 — THE MOTION BUDGET IS UNDER-SPENT): the
  // mid-scene reframe returns in its LEAN form. The retired tick fought
  // the drift because it ran every ~4s at small amplitudes — constant
  // small motion reads nervous. This version fires ONCE per long group
  // (≥12s), at the group's own 50% seam, and HOLDS: a slow 2.4s operator
  // re-frame (±30px lateral, hash-signed direction, +1.5% push-in) that
  // completes and stays — the second half of every 30-90s stage is a
  // genuinely different camera composition, which is exactly what the
  // parked-hold findings sampled. The guard's EXACT-camera pass is the
  // referee for the wider envelope.
  if (groupDur >= 12000 && reactionAt(sceneKey, gt, groupDur) === 0) {
    const reP = clamp01((gt - groupDur * 0.5) / 2400);
    if (reP > 0) {
      const dir = groupIdx % 2 === 0 ? 1 : -1;
      const e = easeOutCubic(reP);
      // amplitudes guard-arbitrated: 18px + 0.8% keeps the reframe inside
      // the full-bleed plate's own edge envelope when it stacks onto the
      // hero pushes (the toneRoom edge hits in the sweep were the 30/1.5%
      // first cut). The reframe SKIPS reaction windows — one operator
      // event at a time; stacking the re-frame onto the reaction push was
      // the exact 'two systems fighting' failure the U10 retirement named.
      camX += dir * 18 * e;
      camScale *= 1 + 0.008 * e;
    }
  }
  // U14 (market review §3.4 — NO PARKED PAGES): the disclaimer rooms and
  // the takeaways stage get a SLOW PUSH — a one-way 3.5% scale push across
  // the group's body (skipping reaction windows, whose own push owns the
  // frame). The static-plate scenes stop reading as parked pages.
  if ((sceneType === 'quotePlate' || sceneType === 'renewalBrief') && reactionAt(sceneKey, gt, groupDur) === 0) {
    camScale += 0.035 * easeInOutSine(clamp01(gt / Math.max(6000, groupDur * 0.8)));
  }
  // PANEL-12 / P2-6 (report §14.6): THE REACTION SHOT — a held-expression
  // beat on the twist (c8-fund), the paradox resolve (c7-paradox) and the
  // final takeaway (c9-three). The camera pushes toward the host's head
  // zone (pivot = his chest, so the head RISES into frame while the feet
  // stay clear of the caption band), while the scene's host renders at
  // faceScale 1.4 with the talk envelope paused — the same clock (both
  // consume reactionAt(), a pure function of sceneKey/gt/groupDur, so
  // they can never drift apart).
  // Amplitudes are calibrated per scene against the collision guard's
  // EXACT-camera pass: the paradox/takeaway frames carry wide reading
  // columns (1800px) that a 1.3× push would shove past the frame edge,
  // so those run gentler and let the face close-up carry the emotion;
  // fundSplit's right-column host can take the full travel. The guard
  // sweep (tools/render-check.mjs, dense exit/mid grid) is the referee.
  const rP = reactionAt(sceneKey, gt, groupDur);
  // the pre-reaction camera (the reaction beat is guard-exempt — see the
  // guardCamState publish below the exit grammar)
  const prX = camX, prY = camY, prS = camScale;
  if (rP > 0) {
    const spec = REACTIONS[sceneKey];
    const rs = 1 + spec.amp * rP;
    camX = camX * rs + (960 - spec.px) * (rs - 1);
    camY = camY * rs + (540 - spec.py) * (rs - 1);
    camScale *= rs;
    // U1 SAFETY (Market-Standard Visual Audit — CAP THE REACTION PUSH):
    // no combination of push + drift may translate the title column off
    // the frame. The hard left-edge clamp bounds the composed camera even
    // if a future amplitude regresses: at camX -80 the 150px title column
    // still lands at x >= 70 on screen at the push's scale.
    if (camX < -80) camX = -80;
    // the composed left-edge guarantee: the title column (titleRow x=150)
    // must map >= 40 at this exact camera. The scene transform maps a
    // design x to screen as (x-960)*scale + 960 + camX. A right-pivoted
    // push shifts everything left of the pivot left; when push + drift
    // would land the reading column inside the floor, the camera trades
    // the overshoot for pure offset — the close-up keeps its push, the
    // text keeps its edge. (The report's own U1(b) mechanism, enforced on
    // the composed state.)
    const mappedTitle = (150 - 960) * camScale + 960 + camX;
    if (mappedTitle < 40) camX += 40 - mappedTitle;
  }
  // P1-2 + PANEL-12/P2-2 (report §14.2): scene EXIT — a 4-GRAMMAR
  // ROTATION, stable and ordered by group index (deterministic):
  //   0 — the ivory lift (the house style; kept)
  //   1 — truck-out: the camera slides left and breathes out as the scene
  //       recedes (replaces the lift on every third group)
  //   2 — the K-wipe-through: the brand's own sweep CLOSES a scene (it
  //       already opens every chapter) — drawn over the frame in
  //       drawFrame's exit block; the camera itself holds still.
  //   3 — THE CHARACTER EXIT (PHASE 3, audit §8): the host WALKS the
  //       scene out, taking the last word with him — camera HOLDS while
  //       camState.exitCharP carries the exit progress to scenes-host,
  //       which plays the keyed walk cycle toward the stage edge. The
  //       audit: "camera-only exits are why scene changes feel like
  //       slide transitions."
  // The exit-lift monotony was the panel's finding: one repeated gesture
  // is not a rotation, and the visual interrupt cadence must match the
  // score's. Short groups (< 1.4s) never exit-animate (no flicker).
  let charExit = 0;
  if (groupDur > 1400 && !isFinalGroup) {
    const exitP = clamp01((gt - (groupDur - 420)) / 420);
    const exitStyle = ((groupIdx % 4) + 4) % 4;
    if (exitP > 0) {
      const e = Math.pow(exitP, 1.5);
      if (exitStyle === 0) {
        // the house lift — lift 34px, recede 1.5%
        // PHASE 3 sweep finding: on FULL-FIGURE HOST scenes (type 'host')
        // the lift's camY pushes the registered apex band past the top
        // edge (c9-close: apex design top 59.7 at rig 2.64, groundY 696;
        // screen top = 30.9 + camY·1.06 -> -5px at e=1 — a crop the old
        // %3 rotation never landed on this group). The audit's own rule
        // — "the exit stack yields when it would crop" — applied to the
        // lift: host scenes take the TRUCK (side motion, apex-safe).
        if (sceneType === 'host' || sceneType === 'invoiceHook') {
          camX -= 26 * easeInQuad(exitP);
          camScale *= 1 - 0.012 * exitP;
        } else {
          camY -= 34 * e;
          camScale *= 1 - 0.015 * e;
        }
      } else if (exitStyle === 1) {
        // truck-out — slide 26px left, breathe out 1.2%
        camX -= 26 * easeInQuad(exitP);
        camScale *= 1 - 0.012 * exitP;
      }
      // exitStyle 2: the K-wipe closes the scene; camera holds
      // exitStyle 3: the character walks the scene out AND the camera
      // carries the apex-safe truck — groups whose only host cannot walk
      // (perched side hosts, the close-up outro) still get a visible exit,
      // never a dead hold; walkable hosts compound the walk on top.
      if (exitStyle === 3) {
        charExit = e;
        camX -= 26 * easeInQuad(exitP);
        camScale *= 1 - 0.012 * exitP;
      }
    }
  }
  camState.exitCharP = charExit;
  // PLAYBOOK D3 (report §8.3 — KILL THE EDGE-VIOLATION CLASS): the
  // sweep's 1,227 edge violations were exit-window content pushed past
  // the frame bound by the exit grammar + max push scale compounding.
  // The exit stack now yields when it would crop: exit lifts/trucks are
  // clamped so the effective scale NEVER exceeds 1.06 during the exit
  // window (the certified envelope for the shipped layouts), and the
  // whole-camera hard cap holds at 1.12 (the hero-move ceiling). This
  // is the structural fix — layouts no longer depend on per-scene
  // hand-tuning to stay inside the frame.
  if (camScale > 1.12) camScale = 1.12;
  if (groupDur > 1400) {
    const exitP0 = clamp01((gt - (groupDur - 420)) / 420);
    if (exitP0 > 0 && camScale > 1.06) {
      // the exit recede must not compound with a high push: trade the
      // scale for pure motion (the lift/truck still reads; the crop dies)
      camScale = 1.06 + (camScale - 1.06) * (1 - exitP0);
    }
  }
  camState.dx = camX * camScale;
  camState.dy = camY * camScale;
  camState.scale = camScale;
  // guardCamState carries the PRE-REACTION camera for the collision guard:
  // the reaction push is a 1.2s emotional BEAT — the same transient class
  // as the cut punch (scalePunch), which the guard already exempts by
  // design (it is not part of camState either). Steady framing (push,
  // drift, whip, hero moves, exit grammar) is asserted exactly; the beat
  // crops the way every close-up in flat-animation cinema does. The exit
  // grammar and the reaction window never co-occur (gt 0.42d vs d-420),
  // so the pre-reaction stash is exact whenever a reaction is live.
  guardCamState.dx = rP > 0 ? prX : camX;
  guardCamState.dy = rP > 0 ? prY : camY;
  guardCamState.scale = rP > 0 ? prS : camScale;
  ctx.translate(960 + camX, 540 + camY);
  ctx.scale(camScale, camScale);
  ctx.translate(-960, -540);
  // P1-9: the truck roll — applied around the frame centre after the
  // camera stack so it reads as the camera body tilting, not the scene
  if (roll !== 0) {
    ctx.translate(960, 540);
    ctx.rotate(roll);
    ctx.translate(-960, -540);
  }
}

/** P1-2 — per-chapter ENTRY styles: each chapter's first scene group opens
 *  with its own signature entrance (rotating family of four, all light-
 *  register: white/ivory washes, never dark). Drawn over the scene, under
 *  the captions, decaying inside 520ms. */
function chapterEntry(ctx: CanvasRenderingContext2D, W: number, H: number, gt: number, chapterIdx: number): void {
  const DUR = 520;
  if (gt < 0 || gt > DUR) return;
  const p = clamp01(gt / DUR);
  const fade = 1 - p;
  // CP-1 (visual review 2026-12 — THE SIGNATURE THAT NEVER READ): the entry
  // style rotated by chapterIdx % 4, so the gilded shutter — the README's
  // named signature move — fired on only one chapter in four and a viewer
  // could watch the whole film without seeing it once ("a named signature
  // that does not read is worse than no signature"). Every chapter entry
  // now opens with the shutter; the other three families stay in the
  // scene-exit rotation where they still provide variety.
  const style: number = 3;
  ctx.save();
  if (style === 0) {
    // settle — a soft deep-navy veil thins out while the content settles
    ctx.globalAlpha = 0.40 * fade;
    ctx.fillStyle = '#16293B';
    ctx.fillRect(0, 0, W, H);
  } else if (style === 1) {
    // iris — a soft champagne ring retreats to the edges, opening the frame
    const k = 0.12 + 0.95 * easeOutCubic(p);
    const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.78);
    g.addColorStop(0, 'rgba(22,41,59,0)');
    g.addColorStop(Math.min(0.98, k), 'rgba(22,41,59,0)');
    g.addColorStop(1, `rgba(11,22,34,${0.55 * fade})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else if (style === 2) {
    // wipe — a deep slate slab slides off right, revealing the scene
    const x = easeOutCubic(p) * W;
    ctx.globalAlpha = 0.46 * fade + 0.12;
    ctx.fillStyle = '#12233A';
    ctx.fillRect(x, 0, W - x, H);
  } else {
    // the gilded shutter — the brand's own sweep opens the chapter
    kWipe(ctx, W, H, gt * 1.6, DUR * 1.6);
    ctx.globalAlpha = 0.16 * fade;
    ctx.fillStyle = '#0B1622';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

/** Draw one complete frame of the video at absolute time tMs. */
export function drawFrame(
  ctx: CanvasRenderingContext2D,
  tl: Timeline,
  tMs: number,
  opts: RenderOptions
): void {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const t = clamp01(tMs / Math.max(1, tl.durationMs)) * tl.durationMs;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  // 100-JUDGE PANEL REPORT (defect D11 — THE EDGE NOISE BAND): the scene
  // backgrounds paint in design space inside the camera transform, so a
  // positive camX exposed a transparent strip at the frame's left edge —
  // the grain's overlay composite over transparency printed the RAW tile
  // as RGB static down the whole strip (measured: 75px band, mean lum 115
  // vs 222 room, on every trucked scene's dense-mid frames). A screen-
  // space base coat under everything makes camera-exposed strips show
  // clean paper — the class dies for every scene and every camera state.
  ctx.fillStyle = PALETTE.bgTop;
  ctx.fillRect(0, 0, W, H);
  // v9 (report P0-1): per-frame collision-guard reset (no-op unless the
  // harness enabled it — zero cost in the studio render path)
  if (collisionGuard.enabled) resetGuard(`t=${Math.round(t)}ms`);
  resetSourceBound();   // U-2 Patch A: the bound is per-frame in EVERY render
  
  // PHASE 1 (100-Judge audit Table 6): the scale-law figure registry and
  // the prop-ledger usage registry reset per frame alongside the guard —
  // the harness asserts THIS frame's stagings and props, never stale ones.
  resetFigureRegistry();
  resetOccupancy(); // PHASE 3: the area-occupancy registry resets with the rest
  resetPropLedger();
  resetPropDraws();
  // PHASE-0 (§7-D2): the caption-vs-headline registry resets per frame, so
  // a scene's declared headline only suppresses captions on its own frame.
  resetHeadlineDedup();

  const beat = beatAt(tl, t);
  const group = groupAt(tl, t);
  if (!beat || !group) {
    ctx.restore();
    paintBg(ctx, W, H, t);
    return;
  }

  const gt = t - group.startMs;
  const groupDur = Math.max(1, group.endMs - group.startMs);
  const bt = t - beat.startMs;
  const beatDur = Math.max(1, beat.endMs - beat.startMs);
  // PHASE 3 COMPOSITION: the frame's family context — scene drawers read
  // it to register figure/hero-object occupancy against the family floors
  // (composition.ts). Pure per-frame state, reset with the registries.
  {
    const sceneType = beat.beat.scene.type as string;
    setFrameContext({
      W, H,
      sceneKey: (beat.beat.scene as { sceneKey?: string }).sceneKey ?? sceneType,
      sceneType,
      family: familyOf(sceneType),
      t,
      // QA-1 (fix-run 2026-12): the frame's chapter tone rides the context —
      // the value gate's dark floor is tone-aware (gold rooms measure
      // lighter BY DESIGN; see composition.ts VALUE_BANDS note).
      chapterTone: CHAPTER_TONES[Math.min(beat.chapter, CHAPTER_TONES.length - 1)],
    });
  }
  // v8: this chapter's ambient tone rides the background wash
  const chapterTone = CHAPTER_TONES[Math.min(beat.chapter, CHAPTER_TONES.length - 1)];
  // B15 (MINT MONOTONY): the wash tint derives from the chapter.
  setWashChapter(beat.chapter);

  // speaking state + word times (local to beat)
  const wordTimes: number[] = [];
  // 100-JUDGE AUDIT (Part 8.2): the word texts, filtered and ordered EXACTLY
  // like wordTimes — the viseme estimator consumes the pair 1:1.
  const wordTexts: string[] = [];
  let speaking = false;
  for (const s of beat.sentences) {
    const sLocal = s.startMs - beat.startMs;
    // 100-JUDGE AUDIT (root-cause fix): this check compared ABSOLUTE time
    // `t` against BEAT-LOCAL `sLocal`, so `speaking` was false for every
    // beat that starts after ~30s of film time — silently zeroing the talk
    // envelope, the word-accent nods, the smear and the viseme on every
    // later beat (the panel's "frozen mouth" verdict, finally explained).
    // The correct comparison is bt (beat-local) against sLocal (beat-local).
    if (bt >= sLocal - 60 && bt <= sLocal + s.audioDurMs + 200) speaking = true;
    for (const w of s.words) {
      const wt = sLocal + w.t;
      if (wt >= bt - 2000 && wt <= bt + 400) {
        wordTimes.push(wt);
        wordTexts.push(w.w);
      }
      if (wt > bt + 400) break;
    }
  }
  // P1-6 (report §12.6): the active sentence, film-wide. The last sentence
  // that has started by t (held through the breath gap after it ends — the
  // pose holds too, then springs into the next sentence's gesture).
  const flat = sentencesFor(tl);
  let sIdx = -1;
  for (let i = 0; i < flat.length; i++) {
    if (flat[i].startMs <= t) sIdx = i;
    else break;
  }
  const activeSent = sIdx >= 0 ? flat[sIdx] : null;
  const prevSent = sIdx >= 1 ? flat[sIdx - 1] : null;
  // the same onsets poseAt consumes, in the group clock (g.t)
  const beatToGroup = beat.startMs - group.startMs;
  const gWordTimes = wordTimes.map((wt) => wt + beatToGroup);

  // P0-1 root fix (100-judge audit, Table 2): scene props INHERIT the
  // group's opening beat. Beats 2-5 of a multi-beat scene group ship `{}`
  // (the gauge group's debates/source/gaugeTo live only on beat 1), so the
  // debate cards VANISHED for ~75% of the scene — the audit frame's "left
  // 55% of the canvas empty while the headline promises contrasting
  // answers". The group is ONE continuous scene; its props must persist.
  // Current-beat keys still win (per-beat overrides stay possible).
  const groupFirstBeat = tl.beats[group.beatIdx];
  const sceneProps: Record<string, any> =
    groupFirstBeat && groupFirstBeat !== beat
      ? { ...groupFirstBeat.beat.scene, ...beat.beat.scene }
      : beat.beat.scene;
  const g: SceneCtx = {
    ctx,
    W,
    H,
    beatT: bt,
    // B18 (Visual Quality Audit — ENTRANCES STILL ON-SCREEN AT MID-SCENE):
    // the scene clock IS the beat clock now. The old g.t (= sceneT) reset
    // at every 12s-cap re-split (traced: 5738 -> 14 mid-beat), so every
    // entrance keyed on it RE-RAN mid-scene — the pie legend ghosted at
    // 55% of its beat, the +44% bar a stub at 55%, pills re-landing over
    // chart titles. beatT (t - beat.startMs) runs the whole scene run
    // continuously (traced 238 -> 13738 without a reset): entrances fire
    // ONCE, loops never snap. sceneT stays for the callers that genuinely
    // want the run clock — S4 (Market-Standard Visual Audit): the multi-beat
    // builds (costStack, hook-invoice) key their ROW entrances on it, so a
    // five-beat scene builds ONCE, continuously, one row per beat — never
    // resetting at a beat boundary. sceneDur carries the run's duration for
    // that schedule; beatDurMs carries the beat's own span (the host body
    // events key on it).
    t: bt,
    sceneT: bt + (beat.startMs - tl.beats[group.beatIdx].startMs),
    // R-6 (market-standard visual audit — THE RUN-CLOCK FIX): absolute time
    // inside the sceneKey RUN (from the sceneKey's FIRST start — see
    // computeGroups). Builds keyed on it survive interrupted re-entry
    // seams: the relationship P&L lands once per sceneKey, never replays.
    runT: t - group.runStartMs,
    sceneDur: group.runEndMs - group.runStartMs,
    beatDurMs: beatDur,
    d: groupDur,
    p: clamp01(gt / groupDur),
    beatP: clamp01(bt / beatDur),
    s: sceneProps,
    beat: beat.beat,
    speaking,
    wordTimes,
    wordTexts,
    gWordTimes,
    sentenceId: activeSent?.lineId,
    prevSentenceId: prevSent?.lineId,
    sentenceT: activeSent !== null ? t - activeSent.startMs : undefined,
    sentenceDurMs: activeSent ? activeSent.endMs - activeSent.startMs : undefined,
    channelName: opts.channelName,
    nextVideoTitle: opts.nextVideoTitle,
    // 100-JUDGE PANEL / Phase 4 item 4.3: the beat's chapter index — the
    // value-plane rotation's key (theme.valuePlaneFor(g.chapterIdx)).
    chapterIdx: beat.chapter,
  };

  // scale context for non-1080p targets (design grid is 1920×1080)
  const sx = W / 1920;
  const sy = H / 1080;
  ctx.save();
  ctx.scale(sx, sy);
  // camera v2: scene-aware push/pull + consistent drift (PATCH 5)
  // P1-2: + chapter hero moves, bigText anticipation, scene exits
  // PANEL-12 / P2-2+P2-6: + exit-grammar rotation (groupIdx) and the
  // reaction-shot push (sceneKey) — both deterministic in (gt, groupDur)
  const allGroups = groupsFor(tl);
  const groupIdx = allGroups.indexOf(group);
  // U-6: the breath value rides the camera (the room leans into the number).
  const breath = breathValue(activeSent?.lineId, activeSent !== null ? t - activeSent.startMs : undefined, beat.beat.voStyle);
  cameraV2(ctx, gt, groupDur, beat.beat.scene.type, beat.chapter, groupIdx, beat.beat.scene.sceneKey,
    groupIdx === allGroups.length - 1, breath);
  // 1-2% scale punch that decays over 160ms right after each hard cut
  // PANEL-12 / P2-3 (report §14.3): bigText and stampCard land the film's
  // loudest words — their punch amplifies 0.035 → 0.05 so the cut itself
  // carries the slam.
  // BLUEPRINT Phase 5 (report §11): scene changes become HARD CUTS with a
  // 5% punch on the new staging — the punch rises to 0.05 for EVERY scene
  // (AMP.cutPunch), because the ivory dissolve that used to carry scene
  // changes is now reserved for chapter boundaries.
  // P3 hero register: the statement slams punch at HERO.punch (0.075 —
  // 2.5x the ambient cut) — the cut itself carries the slam.
  const punchAmp =
    beat.beat.scene.type === 'bigLine' || beat.beat.scene.type === 'closingPlate'
      ? HERO.punch
      : AMP.cutPunch;
  const punch = scalePunch(gt, 200, punchAmp);
  if (punch !== 1) {
    ctx.translate(960, 540);
    ctx.scale(punch, punch);
    ctx.translate(-960, -540);
  }

  const drawer = SCENES[beat.beat.scene.type] ?? hostScene;
  // BLUEPRINT Phase 4 (report §11): the TWO-FRAME CAMERA SMEAR on data
  // slams — a 45%-alpha re-draw of the scene offset 10px for the first
  // 66ms of every bigText / stampCard group: the visible two-frame
  // discontinuity the eye reflexively tracks, the cheapest impact money
  // can buy. The ghost draws UNDER the solid pass; the guard is muted
  // for the ghost so only the solid geometry is asserted. Render cost:
  // 2 scene draws on 2 frames per slam (~+1% on cuts).
  const slamGhost =
    (beat.beat.scene.type === 'bigLine' || beat.beat.scene.type === 'closingPlate') && gt < 66
      ? Math.sin((gt / 66) * Math.PI)
      : 0;
  if (slamGhost > 0.02) {
    const gEnabled = guardRef.enabled;
    guardRef.enabled = false;
    ctx.save();
    ctx.globalAlpha = 0.45 * slamGhost;
    const gx = (groupIdx % 2 === 0 ? 1 : -1) * 10 * slamGhost;
    ctx.translate(gx, 0);
    try {
      g.chapterTone = chapterTone;
      drawer(g);
    } catch { /* the ghost is decorative — a throwing ghost never fails the frame */ }
    ctx.restore();
    guardRef.enabled = gEnabled;
  }
  // B9 RE-SPEC: the room-family ledger resets every frame; the scene's
  // scenePlate re-declares it and the rail draws AFTER the camera restore.
  setRoomFamily(null);
  // B-TRACK (§4.2): the room look resets to the STUDIO before every drawer
  // call — scenes-data's bg() flips it to the DATA LAB for data beats; host
  // and statement scenes keep the ivory studio.
  setRoomLook('studio');
  try {
    g.chapterTone = chapterTone;
    drawer(g);
  } catch (err) {
    // PANEL-9 R5 (silent white frames): a throwing scene used to render a
    // blank background with NO trace — in a 35,049-frame render that is a
    // silent defect shipped to YouTube. The frame still renders (a bad
    // frame beats a dead render on an 8 GB laptop), but the failure is now
    // counted, logged once per scene, and surfaced to the studio UI via
    // __sceneRenderErrors so the render summary can list them.
    const sceneId = `ch${beat.chapter + 1}·${beat.beat.scene.type}@${(t / 1000).toFixed(1)}s`;
    if (!sceneRenderErrors.some((e) => e.scene === sceneId)) {
      const msg = err instanceof Error ? err.message : String(err);
      sceneRenderErrors.push({ scene: sceneId, message: msg });
      console.warn(`[director] scene render error (${sceneId}):`, msg);
    }
    paintBg(ctx, 1920, 1080, gt, chapterTone);
  }
  // AD-2 (fix-run 2026-12 — THE VIGNETTE BREATH): the film's signature
  // statements open on an 0.8s photographic iris — the room's edges carry
  // a soft vignette that breathes open as the sentence lands. The one
  // camera gesture the list scenes never get; the statement reads as an
  // event the moment it cuts in. Pure function of gt — scrub-safe.
  if ((beat.beat.scene.type === 'bigLine' || beat.beat.scene.type === 'closingPlate') && gt < 800) {
    const va = 0.18 * (1 - easeOutCubic(clamp01(gt / 800)));
    if (va > 0.005) {
      ctx.save();
      ctx.globalAlpha = va;
      lightVignette(ctx, 1920, 1080, 1);
      ctx.restore();
    }
  }
  // 100-JUDGE PANEL / Phase 3 item 1 — THE EMITTER PARTICLE LAYER (report
  // §6 Phase 3, p.17): world atmosphere between the scene drawer and the
  // fgBokeh lens plane — heat shimmer over the datacenter, gold motes over
  // the money rooms, cold drift over the mood chapters, dust in the walk
  // scenes. Pure functions of (t, camState), per-chapter materials via
  // emitterKindFor(), the 120-particle cap structural in particles.ts.
  // Budget note (the report's own): +8-12% per-frame render cost — well
  // inside the Dell budget; statement frames (bigText/stampCard) get none,
  // the same register the fgBokeh skip uses.
  {
    const kind = emitterKindFor(beat.beat.scene.type);
    if (kind !== 'none') {
      drawParticles(ctx, 1920, 1080, t, kind, beat.chapter * 13 + 7);
    }
  }
  // 100-JUDGE PANEL / Phase 4 item 3 — THE COMPLEMENTARY CHAPTER ACCENT
  // (report §6 Phase 4, p.18): each chapter's FIRST group carries the
  // chapter's own accent object (gold K / coral gauge / teal racks) in the
  // room's corner at background alpha — the room change lands as a
  // narrative event alongside the deepened 15-20% washes. Background
  // plane (never guard-registered), pure function of (t, camState, tone).
  {
    const firstBeatOfChapter = tl.beats.find((b) => b.chapter === beat.chapter);
    if (firstBeatOfChapter && beat.beatIndex === firstBeatOfChapter.beatIndex) {
      chapterAccent(ctx, 1920, 1080, t, chapterTone);
    }
  }
  // B19 (Visual Quality Audit — THE TEXTURE STACK NEVER COMMITS): the
  // foreground bokeh pass is CUT. The near lens plane was the audit's
  // named defect twice ("soap bubbles over data" — the panel verdict the
  // codebase already recorded once — "and are back in the render"): 18
  // soft discs at alpha 0.075-0.13 add transcode noise over every reading
  // surface and commit no depth cue. The committed depth stack is the
  // stage world's own planes + the vignette; the lens plane is gone.
  // (fgBokeh skips statement frames above — now it skips every frame.)
  ctx.restore();
  // B9 RE-SPEC (Visual Quality Audit §3.2 — FURNITURE COLLISIONS): the
  // chapter room-rail is FIXED room architecture — it draws HERE, in
  // screen space outside the camera, so its relationship to the fixed
  // watermark and the frame edges is permanent. (The camera-riding rail
  // clipped off the top edge at the raised register and slid into the
  // watermark band at the lowered drift — the audit's recurring
  // "watermark collides with the stat-chip row" class.) x >= 0.17W keeps
  // it horizontally clear of the channel lockup; see theme.drawRoomRail.
  // C3 FIX (100-JUDGE PANEL REPORT §2.3 — FIXED CHROME ON SPARSE FRAMES):
  // on frames whose registered content sits below the composition system's
  // own 18% hero floor (the cold open's first second, the chapter dividers),
  // the fixed chrome is literally the only structured content on screen —
  // it stops competing by fading to HALF ALPHA. The occupancy metric reads
  // the frame's own registered rects (the chrome registers separately, so
  // it never measures itself).
  const chromeA = registeredAreaFraction(1920, 1080) < 0.18 ? 0.5 : 1;
  {
    const rf = getRoomFamily();
    if (rf) {
      ctx.save();
      if (chromeA < 1) ctx.globalAlpha = chromeA;
      drawRoomRail(ctx, 1920, 1080, rf, opts.channelName, t);
      // P2 U12 (ONE DESIGNED ROOM PER CHAPTER FAMILY): the wall object, the
      // horizon prop and the desk surface — the fundSplit grade — land right
      // after the rail, same screen-space call site, same fixed relationship
      // to the watermark. Families without a room key (the close, the end
      // screen) keep the clean stage.
      drawChapterRoom(ctx, 1920, 1080, rf);
      ctx.restore();
    }
  }
  // U1c (Counsellor fix pack): the beat's research source draws here, in
  // SCREEN space after the camera restore — the moneyFlow truck clipped the
  // camera-space tag mid-word. One call site, every data scene fixed.
  // U-2 Patch A (Market-Standard Visual Audit): the scene may reserve its
  // figure zone during its draw — the disclosure right-aligns INTO the
  // bound (the plate owns its line; the presenter owns his silhouette).
  drawScreenSource(ctx, (beat.beat.scene as { source?: string }).source,
    { maxRight: declaredSourceBound() ?? undefined });
  // BLUEPRINT Phase 5 (report §11 — the reaction close-up's CONTENT
  // RECEDE): during every reaction window the data content recedes in
  // VALUE around the host's zone (a soft radial white veil, brightest at
  // the frame edges, clear at the host) while the camera pushes 0.22-0.28
  // toward him and the face draws 1.65-1.8×. The beat reads as a true
  // close-up without moving a single content rect — the guard stays
  // exact. Pure function of the same reactionAt() clock the camera and
  // the scene drawer consume; drawn under the captions.
  //
  // 100-JUDGE PANEL REPORT (defect D1 — THE DOUBLE EXPOSURE): this block
  // used to run INSIDE the camera transform, so dofPass's blurred buffer —
  // which already contains the camera's pixels — was drawn back THROUGH
  // the same transform and scaled a second time: every reaction frame
  // shipped as a double-exposure (the twist, the paradox resolve, the
  // final takeaway — the film's three most important beats). The DOF and
  // veil now composite in SCREEN space after ctx.restore(), with the
  // subject pivot mapped through the exact camera transform
  // (translate(960+camX, 540+camY) · scale(sc) · translate(-960,-540),
  // camX = camState.dx/sc because camState publishes dx = camX·sc), and
  // the disc/veil radii tracking the push so the sharp zone stays ON the
  // face at the new close-up register.
  // 100-JUDGE VISUAL AUDIT (Fix 2): the register's value is published as
  // reactionNow so the group-exit block can yield its K-wipe while a
  // reaction is live — one transition owns the frame at a time.
  let reactionNow = 0;
  {
    // 100-JUDGE VISUAL AUDIT (Fix 2 — THE REACTION REGISTER): the reaction
    // window stacked THREE value treatments on one frame — DOF blur at full
    // strength, a 0.34 white veil, and (when the window touched the group
    // exit) the K-wipe sweep + its own ivory cap. The recapSplit twist frame
    // measured every content pixel at ~25% alpha: "a loading screen" at the
    // feed, on the film's most important beat class. One register now owns
    // the close-up: the reaction veil. DOF recedes to 0.8, the veil to 0.22
    // (still a true close-up read — the face-zone disc stays sharp), and the
    // exit K-wipe YIELDS while a reaction is live (one transition at a time).
    const rP = reactionAt(beat.beat.scene.sceneKey, gt, groupDur);
    if (rP > 0.04) {
      const spec = REACTIONS[beat.beat.scene.sceneKey];
      const sc = camState.scale;
      const camXs = camState.dx / sc;
      const camYs = camState.dy / sc;
      const px = (spec?.px ?? 960);
      const py = (spec?.py ?? 540) - 140;
      const cx = sx * (960 + camXs + sc * (px - 960));
      const cy = sy * (540 + camYs + sc * (py - 540));
      const k = sc * sx; // world→screen scale factor for the disc radii
      // 100-JUDGE PANEL / Phase 3 item 3 — DEPTH OF FIELD on the reaction
      // windows (report §6 Phase 3, p.17). The blurred world composites
      // EXCEPT the host's disc — his head zone stays sharp (the close-up
      // gains literal focus), the room behind him collapses. Strength
      // rides the same reactionAt() clock as the camera push and the
      // veil; drawn BEFORE the veil so the value recede stacks on top.
      // PLAYBOOK D2: full close-up register — the clear disc to 420px so
      // the face zone stays sharp at the 0.9-1.1 push amplitudes.
      dofPass(ctx, W, H, rP * 0.8, { x: cx, y: cy, r: 420 * (W / 1920) * k });
      const veil = ctx.createRadialGradient(cx, cy, 340 * (W / 1920) * k, cx, cy, 1250 * (W / 1920) * k);
      veil.addColorStop(0, 'rgba(216,199,158,0)');
      veil.addColorStop(1, rgba('#D8C79E', 0.14 * rP));
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, W, H);
    }
    reactionNow = rP;
  }

  // P1-2 (report) + PANEL-12/P2-2: the exit/enter dissolves — grammar-aware.
  // BLUEPRINT Phase 5 (report §11): EXITS STOP LIFTING TO IVORY EVERY
  // GROUP — the ivory veil is reserved for CHAPTER BOUNDARIES (the last
  // group of a chapter) and the K-wipe; the audit read the every-group
  // dissolve as the film BLINKING every 10-20 seconds ("segment over,
  // check your phone"). Scene changes are now hard cuts carried by the
  // 5% punch + whip-truck; the camera exit grammar (lift / truck-out /
  // K-wipe rotation) still runs — motion, not veils, closes scenes.
  // ARRIVALS keep a 140ms breath at 0.10 — enough to soften the cut's
  // jaggies, small enough to read as a hard cut.
  {
    const groups = groupsFor(tl);
    const gIdx = groups.indexOf(group);
    const isChapterBoundary =
      gIdx === groups.length - 1 || groups[gIdx + 1]?.beatIdx !== undefined
        ? (() => {
            const nextG = groups[gIdx + 1];
            const nextBeat = tl.beats[nextG?.beatIdx ?? 0];
            return nextBeat ? nextBeat.chapter !== beat.chapter : true;
          })()
        : true;
    const exitStyle = ((gIdx % 3) + 3) % 3;
    let white = 0;
    if (groupDur > 1400) {
      const exitP = clamp01((gt - (groupDur - 420)) / 420);
      // the ivory veil ONLY at chapter boundaries (and the K-wipe close
      // keeps its reduced 0.22 breath — the sweep carries it)
      // 100-JUDGE VISUAL AUDIT (Fix 2): the exit yields to a live reaction
      // window — veil cap 0 for the non-chapter styles and NO K-wipe while
      // reactionNow > 0.04. The twist close-up never again dissolves under
      // a transition sweep.
      const reactive = reactionNow > 0.04;
      // B2a FIX (100-Judge report — WASHED TRANSITION FRAMES): the 0.5
      // chapter-boundary ivory cap dropped whole data-scene frames below
      // feed contrast (the audit's washed-transition class). Data-family
      // scenes cap the veil at 0.22 — the exit motion (the truck) still
      // reads; the frame keeps committed ink. Statement/host scenes keep
      // their caps (the slam owns those frames).
      const veilCap = familyOf(beat.beat.scene.type) === 'data' ? 0.26 : 0.5;
      const cap = reactive ? 0
        : isChapterBoundary ? (exitStyle === 0 ? veilCap : 0.26) : exitStyle === 2 ? 0.26 : 0;
      white = Math.max(white, cap * Math.pow(exitP, 1.6));
      if (exitStyle === 2 && exitP > 0 && !reactive) {
        // the gilded shutter closes a scene instead of only opening chapters
        kWipe(ctx, W, H, exitP * 420 * 1.6, 672);
      }
    }
    const enterP = clamp01(gt / 140);
    white = Math.max(white, 0.12 * (1 - enterP));
    if (white > 0.004) {
      ctx.save();
      ctx.globalAlpha = white;
      ctx.fillStyle = '#0B1622'; // deep navy — the Suite's breath, never white
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }
  // P1-2 (report): per-chapter entry style on each chapter's FIRST group
  {
    const firstBeatOfChapter = tl.beats.find((b) => b.chapter === beat.chapter);
    if (firstBeatOfChapter && group.beatIdx === tl.beats.indexOf(firstBeatOfChapter)) {
      chapterEntry(ctx, W, H, gt, beat.chapter);
    }
  }
  // P1-2: publish the exact camera so the guard asserts against what the
  // pixels actually received (hero moves included)
  if (collisionGuard.enabled) setGuardCamera(guardCamState.dx, guardCamState.dy, guardCamState.scale);

  // chapter card overlay (before captions so captions stay readable on top)
  for (const cc of tl.chapterCards) {
    if (t >= cc.startMs && t < cc.endMs) {
      // chapter cards intentionally cover the frame — the guard must not
      // read the covered scene content as a collision (P0-1)
      setGuardOverlay(true);
      // QA-1 (fix-run 2026-12): the divider frame joins the value gate's
      // own band (a certified room change — see composition.ts).
      setDividerFrame();
      const cct = t - cc.startMs;
      const overall = clamp01(t / tl.durationMs);
      // v8: the K-WIPE — the brand's own transition. A giant soft K sweeps
      // across the frame behind the card content for the first 420ms of
      // every chapter card: an owned piece of motion grammar that no
      // template video has. Cheap (one clipped drawK), deterministic.
      kWipe(ctx, W, H, cct);
      drawChapterCard(ctx, W, H, cct, cc.endMs - cc.startMs, cc.index + 1, cc.title, overall, tl.chapters.length, CHAPTER_TONES[Math.min(cc.chapter, CHAPTER_TONES.length - 1)]);
      // SB-1 (Premium Visual Review 2026-12 — THE MAP RETURNS): each TEST
      // chapter card (cc.chapter 1-5 = tests 1-5) re-shows the five-test
      // map abbreviated — the card's own test lit and named — for the
      // card's ≈1.3s ceremony. The decision card (chapter 6) carries no map.
      if (cc.chapter >= 1 && cc.chapter <= 5) {
        drawTestMapCallback(ctx, W, H, cct, cc.endMs - cc.startMs, cc.chapter);
      }
    }
  }

  // chapter label (first seconds of each chapter, except during chapter card)
  const chIdx = tl.chapters.findIndex((c) => t >= c.startMs && t < c.endMs);
  if (chIdx >= 0) {
    const chT = t - tl.chapters[chIdx].startMs;
    const inCard = tl.chapterCards.some((c) => t >= c.startMs && t < c.endMs);
    if (!inCard && chT < 5000 && chIdx > 0) {
      // C3 FIX: the chapter label rides the sparse-frame chrome fade.
      if (chromeA < 1) {
        ctx.save();
        ctx.globalAlpha = chromeA;
        drawChapterLabel(ctx, W, tl.chapters[chIdx].title, chT);
        ctx.restore();
      } else {
        drawChapterLabel(ctx, W, tl.chapters[chIdx].title, chT);
      }
    }
  }

  // captions
  // v9 (report P0-2): host scenes draw a ONE-ROW pill (6-word window) — the
  // host figure lives in the lower third and a 2-row pill's top edge at
  // y≈796 used to plate his feet (defect D-02, now also prevented by the
  // raised host grounds and asserted by the collision guard).
  // PLAYBOOK D3 follow-up: splitNumbers joins the 1-row class — its
  // statement chip band (rect bottom 804) sat inside the 2-row pill's
  // camera envelope (776) on wide-caption frames; a single 6-word row
  // (top 864) clears the chip by 60px.
  const isHostScene = beat.beat.scene.type === 'host';
  const isOneRowScene =
    isHostScene || beat.beat.scene.type === 'invoiceHook' || beat.beat.scene.type === 'endScreen' ||
    beat.beat.scene.type === 'closingPlate' || beat.beat.scene.type === 'bigLine' ||
    // UPGRADE P6 (visual audit — THE CLIMAX KEEPS ITS LEGS): fourDoors stages
    // the host at SUITE_STAGE 699; the 2-row pill's top edge (~780) plated his
    // legs for the whole payoff beat (verified on the rendered frame). The
    // film's decision scene joins the one-row class.
    beat.beat.scene.type === 'fourDoors';
  drawCaptions(ctx, W, H, t, tl.captionLines, {
    mode: opts.captions,
    maxRows: isOneRowScene ? 1 : 2,
    maxWords: isOneRowScene ? 6 : 8,
    // PHASE-0 (§7-D2): the 16:9 path opts into the caption-vs-headline
    // dedup — while a scene's serif headline is on screen, the karaoke
    // pill stands down for windows that repeat its words.
    // F-18 (THE SILENCED PILL): full dedup removed the pill exactly on the
    // slam frames — sound-off viewers (a large share of the niche) lost
    // the karaoke thread where the film makes its point, and the pill is
    // also the film's pacing cue. The dedup now DIMS instead of removing:
    // the pill stays on the slam frames at reduced alpha (0.45) — rhythm
    // kept, no double text shouting. (Design choice under the report's
    // F-18: "the pill is also the film's pacing cue, and its absence
    // changes the frame's rhythm" — dim keeps the cue without duplication.)
    dedup: 'dim',
  });

  // watermark — PANEL-10 (guard v2): drawn BEFORE collectViolations so its
  // registerFixed() band is part of this frame's obstacle set (the old
  // order collected first, so the watermark could never be checked). The
  // watermark sits top-left; nothing else paints over it, so the reorder
  // has no visual effect.
  // C3 FIX: the watermark and progress bar ride the same sparse-frame fade
  // (half alpha below the 18% content floor).
  if (opts.watermark) {
    if (chromeA < 1) {
      ctx.save();
      ctx.globalAlpha = chromeA;
      drawWatermark(ctx, W, opts.channelName);
      ctx.restore();
    } else {
      drawWatermark(ctx, W, opts.channelName);
    }
  }

  // progress bar + chapter ticks
  if (opts.progressBar) {
    const fracs = tl.chapters.slice(1).map((c) => c.startMs / tl.durationMs);
    if (chromeA < 1) {
      ctx.save();
      ctx.globalAlpha = chromeA;
      drawProgressBar(ctx, W, H, t / tl.durationMs, fracs);
      ctx.restore();
    } else {
      drawProgressBar(ctx, W, H, t / tl.durationMs, fracs);
    }
  }

  // v9 (P0-1): stash this frame's violations for the harness to read
  // (pill + fixed furniture + frame edges — guard v2, PANEL-10)
  if (collisionGuard.enabled) collectViolations();

  // v8 finishing: grain (film texture, not noise) and a bright vignette.
  // AUDIT-ROUND-2 (fix 25 — GRAIN REGISTER): the one-size 0.85 grain on
  // character frames fought the small type (the panel: "grain stops
  // fighting small type" was the demand; D4: the overlay-composite 0.85
  // was "barely perceptible" after transcode yet still textured over the
  // reading surfaces). THREE registers now: character/host frames 0.6
  // (0.85 → 0.6 — present on the figure, off the type), data-dense frames
  // 0.5 (charts/cards — texture the plate, spare the labels), statement
  // frames stay 0.3 (clean serif plates, unchanged).
  {
    // PREMIUM UPGRADE V6: GRAIN HALVED. Premium film grain runs at 0.15-0.25
    // — felt, not seen. The old 0.3-0.6 textured the figure's limbs and the
    // small type, fighting the reading surfaces. Halved across all tiers.
    // PHASE 3 VISUAL AUDIT (Fix 4 — THE TEXTURE PASS): "grain and bokeh
    // raised to transcode-visible on figure frames only." The V6 halving
    // over-corrected for the transcode: at 0.3 the host-family grain
    // measured under the codec's noise floor at the 320px feed — the
    // texture died in delivery. FIGURE frames return to 0.55 (the
    // transcode-visible register, present ON the figure where the ink
    // mass carries it), while the data (0.25) and statement (0.15)
    // registers stay put — the report's "on figure frames only": the
    // reading surfaces stay clean.
    // U11 (market review Table 5 — CALM THE REGISTER FOR THE TRANSCODE):
    // the 0.55 figure-frame tier reads premium on the render rig and as
    // MOTTLE after YouTube's re-encode on a phone OLED — the grain tiles
    // composite OVERLAY on a light ivory palette, so the codec spends bits
    // on noise the viewer reads as dirt. The review's numbers are law:
    // figure frames 0.55 → 0.22 (felt, not seen), while the 0.25 data and
    // 0.15 statement tiers STAY as the review keeps them. The texture
    // survives delivery; the reading surfaces stay clean.
    const sceneType = beat.beat.scene.type;
    // U11 register: figure 0.22 · data 0.25 · statement 0.15 (bigText and
    // stampCard are the statement family's serif plates — the 0.15 tier).
    // B7 FIX (100-JUDGE PANEL REPORT §2.2 — ROOM MUD IN THE LOWER THIRD):
    // the grain overlay was the stack's fourth whisper layer over the floor
    // band — one register down across every scene class (the texture stays;
    // the sum stops reading as a dirty lower third).
    // F-19 (GRAIN-TIER DEAD BRANCH): the first includes-list already
    // contained 'bigLine'/'closingPlate', so the 0.10 statement branch was
    // unreachable — bigLine rendered 0.14 instead of the cleaner statement
    // 0.10 the fix chain documents. The statement plates come OFF the
    // figure-tier list so the documented register actually runs (the
    // repo's credibility pitch is that every constant is audited).
    // AD-02 (report flaw register · THE TEXTURE UNDER THE CODEC FLOOR): the
    // U11 figure tier (0.14) measures under YouTube's re-encode noise floor
    // — the film shipped texture-free. The figure register restores the
    // transcode-visible band (0.30) ON THE FIGURE FRAMES ONLY; the data
    // (0.16) and statement (0.10) tiers keep the evidence register clean
    // (the report's own resolution of its either/or).
    const grainAlpha =
      ['host', 'invoiceHook', 'commentPrompt', 'endScreen', 'questionPlate',
       'quotePlate', 'caseFile', 'continuityMap'].includes(sceneType) ? 0.30
      : sceneType === 'bigLine' || sceneType === 'closingPlate' ? 0.10
      : 0.16;
    drawGrain(ctx, W, H, grainAlpha, t);
  }
  // B15 (MINT MONOTONY): the mint rooms carry the mud complaint — the
  // vignette's edge ring over the sage wash grey-greened the lower third.
  // Mint chapters run a lighter edge (0.30 -> 0.22); the gold/coral rooms
  // keep the full cinematic focus.
  // B6 (market review): the 0.42 corner constant dries the light palette
  // into the grey-sage fog after the transcode; strengths step down with it
  // (mint 0.22 → 0.16, gold/coral 0.30 → 0.22) — the cinematic focus read
  // survives, the mottling does not.
  lightVignette(ctx, W, H, [0, 1, 4, 5, 6, 7].includes(beat.chapter) ? 0.16 : 0.22);

  // global fades: from ink at start, to ink at end
  // P1-8 (report §12.8): the cold-open white fade 600ms → 180ms. The 600ms
  // fade held the frame at half-white while the K was already trying to
  // grow — a 0.4s of dead air before the film says anything. 180ms is still
  // a cut-softening breath, but the first stroke is now fighting a veil,
  // not a wall.
  // V2 FIX (market review §2.2 — FRAME ZERO IS THE THUMBNAIL OF FRAME ONE):
  // the opening veil was dead WHITE — the feed's first frame a blank page.
  // The veil now rises from the brand INK and carries the gold K mark
  // (320ms — still a breath, never dead air): frame 0 is a designed dark
  // plate with the brand letterform, the strongest possible first
  // impression at the feed, and the fade-out joins the same one-light
  // language.
  // U-5 (Market-Standard Visual Audit — THE NEAR-BLACK FIRST FRAME): the
  // cold open's first frame was a dim room behind a 0.92 black veil — the
  // cheapest impression the film gets, wasted. The fade-in veil caps at
  // 0.65 during the first 800ms (the room keeps >=35% presence), then the
  // standard 320ms fade completes.
  // AR-3 (fix-run 2026-12 — FRAME 0 IS A ROOM, NOT A RECTANGLE): even at
  // the 0.65 cap frame 0 measured 97.3% dark / luma 31 (the review's own
  // conviction: "the film's first impression is a dark rectangle at feed
  // size"). The cap drops to 0.30 — the room keeps 70% presence from the
  // first frame, the seal still lands on a designed plate, and the
  // statPlate's own content lands by 220ms (below). The 320ms fade
  // completes unchanged.
  const fadeIn = t < 800
    ? (1 - clamp01(t / 320)) * 0.30
    : 1 - clamp01(t / 320);
  const fadeOut = clamp01((t - (tl.durationMs - 1100)) / 1100);
  const veil = Math.max(fadeIn, fadeOut);
  if (veil > 0.001) {
    ctx.fillStyle = rgba(PALETTE.bgBottom, veil);
    ctx.fillRect(0, 0, W, H);
    if (fadeIn > 0.02) {
      ctx.save();
      ctx.globalAlpha = fadeIn * 0.92;
      // frame zero is a designed deep-navy plate with the meridian seal —
      // the strongest possible first impression at the feed
      drawK3D(ctx, W / 2, H / 2 - 30, 190, 1, 0, true);
      ctx.restore();
    }
  }
  ctx.restore();
}

/** Draws a nice idle frame for the UI preview before timeline exists. */
export function drawIdleFrame(
  ctx: CanvasRenderingContext2D,
  tMs: number,
  channelName: string
): void {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const sx = W / 1920;
  const sy = H / 1080;
  // v3: no camera on the idle frame — reset the parallax state so the
  // preview doesn't inherit a stale transform from the last drawFrame
  camState.dx = 0;
  camState.dy = 0;
  camState.scale = 1;
  ctx.save();
  ctx.scale(sx, sy);
  paintBg(ctx, 1920, 1080, tMs);
  bokehField(ctx, 1920, 1080, tMs, { intensity: 1, seed: 5, gold: 0.55 });
  ctx.restore();
  // title
  ctx.save();
  ctx.scale(sx, sy);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `700 76px ${FONT_DISPLAY}`;
  ctx.fillText('How to Audit Your Private Banker', 960, 420);
  ctx.font = `600 40px ${FONT_UI}`;
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText('the five tests that separate genuine value from expensive familiarity', 960, 500);
  ctx.fillStyle = PALETTE.goldInk;
  ctx.font = `600 30px ${FONT_UI}`;
  ctx.fillText(channelName.toUpperCase() + ' · VIDEO STUDIO', 960, 940);
  ctx.restore();
  void H;
  void W;
  void easeOutCubic;
}

// ── P2 (Visual Verdict report — THE ANCHOR-ROTATION LINT) ───────────────────
// Staging variety is a retention law: no more than 2 consecutive beats with
// the same anchor (character-led vs data-led) and no more than 2 consecutive
// beats on the same staging pattern (scene type). The lint walks the flat
// beat sequence, classifies each beat by its scene type, and reports every
// run of 3+ that would train the viewer that "the next 10 seconds look like
// the last". The render harness prints the result on every run.
const ANCHOR_CHARACTER_LED = new Set([
  'host', 'invoiceHook', 'statPlate', 'questionPlate', 'quotePlate',
  'closingPlate', 'commentPrompt', 'endScreen', 'bigLine',
]);

export interface AnchorViolation {
  sceneKey: string;
  sceneType: string;
  kind: 'anchor' | 'pattern';
  runLen: number;
}

export function anchorRotationViolations(tl: Timeline): AnchorViolation[] {
  const out: AnchorViolation[] = [];
  // collapse consecutive beats that share a sceneKey (one staging)
  type Run = { key: string; type: string; len: number };
  const runs: Run[] = [];
  for (const b of tl.beats) {
    const s = b.beat.scene as { sceneKey?: string; type: string };
    const key = s.sceneKey ?? s.type;
    const last = runs[runs.length - 1];
    if (last && last.key === key) last.len += 1;
    else runs.push({ key, type: s.type, len: 1 });
  }
  let i = 0;
  while (i < runs.length) {
    const cls = (r: Run): 'character' | 'data' =>
      ANCHOR_CHARACTER_LED.has(r.type) ? 'character' : 'data';
    // anchor run: consecutive stagings of the same class
    let j = i;
    while (j + 1 < runs.length && cls(runs[j + 1]) === cls(runs[i])) j++;
    const anchorLen = j - i + 1;
    if (anchorLen > 2) {
      out.push({ sceneKey: runs[i].key, sceneType: runs[i].type, kind: 'anchor', runLen: anchorLen });
    }
    // pattern run: consecutive stagings of the same TYPE
    let k = i;
    while (k + 1 < runs.length && runs[k + 1].type === runs[i].type) k++;
    const patternLen = k - i + 1;
    if (patternLen > 2) {
      out.push({ sceneKey: runs[i].key, sceneType: runs[i].type, kind: 'pattern', runLen: patternLen });
    }
    i = Math.max(j, k) + 1;
  }
  return out;
}
