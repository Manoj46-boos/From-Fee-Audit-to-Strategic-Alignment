/** Shared scene drawing context. */
import { BeatSpec } from './script-data';
import { window4 } from './easing';
import { AMP } from './perception';

export interface SceneCtx {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  /** ms since the start of this beat */
  beatT: number;
  /** ms since the start of the scene group (beats sharing sceneKey) */
  t: number;
  /** PHASE-4 (report §11 Phase 4): ms since the start of the sceneKey run
   *  (every beat sharing this sceneKey, from its first beat). The 12s cap
   *  re-splits long runs into new groups whose gt resets by design (camera,
   *  exit, bokeh machinery) — entrance alphas keyed to the group clock
   *  replayed the host's fade mid-scene at every such seam. The scene clock
   *  never resets inside the run: a character arrives ONCE per scene.
   *  S4 (Market-Standard Visual Audit): THE BUILD CLOCK — the multi-beat
   *  scenes' builds key on this clock with a run-scaled schedule, so the
   *  build is continuous across beats (one row per beat, zero resets). */
  sceneT: number;
  /** S4 (Market-Standard Visual Audit): the sceneKey run's total duration
   *  (ms) — the run-scaled build schedules derive from it. */
  sceneDur: number;
  /** R-6 (market-standard visual audit — THE RUN-CLOCK FIX): absolute time
   *  (ms) inside the sceneKey RUN — from the sceneKey's FIRST start in the
   *  film, so it survives interrupted re-entry seams (a host beat between
   *  two visits of the same sceneKey no longer resets a build keyed on it). */
  runT: number;
  /** S10 (Market-Standard Visual Audit): the current beat's duration (ms) —
   *  the host body-event scheduler keys on it (a beat over the static
   *  budget gets its mid-beat reposition at the 52% seam). */
  beatDurMs: number;
  /** scene group duration ms */
  d: number;
  /** scene group progress 0..1 */
  p: number;
  /** current beat progress 0..1 */
  beatP: number;
  /** current beat's scene props */
  s: Record<string, any>;
  beat: BeatSpec;
  speaking: boolean;
  /** word onset times local to the beat (ms) */
  wordTimes: number[];
  /** 100-JUDGE AUDIT (Part 8.2): the word TEXTS aligned 1:1 with wordTimes
   *  (same filter, same order) — the viseme estimator consumes the pair to
   *  shape the mouth per the active word. Beat-local, like wordTimes. */
  wordTexts: string[];
  /** P1-6 (report §12.6): word onset times local to the SCENE GROUP (ms) —
   *  the same onsets as wordTimes, in the g.t clock that poseAt consumes. */
  gWordTimes: number[];
  /** P1-6: the film-wide sentence currently being spoken (or last started):
   *  its manifest line id, the previous sentence's id, and ms since it began.
   *  poseAt keys the talk cycle to SENTENCES, not the wall clock. */
  sentenceId?: string;
  prevSentenceId?: string;
  sentenceT?: number;
  /** P2 U14: the active sentence's total duration — the long-hold
   *  interrupt's key (sentences >= 3.2s in chapters 1-3 fire the take). */
  sentenceDurMs?: number;
  channelName: string;
  nextVideoTitle: string;
  /** v8: this chapter's ambient wash tone (the chapter color journey).
   *  Scenes pass this to paintBg() so a 20-minute film travels through
   *  color instead of one flat white. Optional for backward compat.
   *  R-7: 'steel' joins the journey (chapters 3 and 4 separate at a glance). */
  chapterTone?: 'up' | 'down' | 'gold' | 'neutral' | 'steel';
  /** 100-JUDGE PANEL / Phase 4 item 4.3 — the beat's chapter index (0-based).
   *  The value-plane rotation keys to it (theme.valuePlaneFor), so a scene's
   *  material alternates with the chapter rhythm without per-beat script
   *  changes. */
  chapterIdx: number;
}

export type SceneDrawer = (g: SceneCtx) => void;

// ── PHASE-0 (panel report §7-D2): the caption-vs-headline dedup registry ────
// The scene drawer DECLARES the big on-screen headline text the moment it
// draws it (hostSceneV2); drawCaptions consults this registry and stands
// down for any karaoke window whose words already sit on screen in the
// serif. The director resets the registry per frame, so a headline only
// ever suppresses captions on ITS OWN frame — scrub-safe, deterministic.
const DEDUP_THRESHOLD = 0.4; // MG-2 (visual review 2026-12): ≥40% of the window's words on screen = duplicate — at 0.6 a caption whose words sat 40-59% on the serif still shipped ("FIVE QUESTIONS" plate + the same caption below it), the split-screen double-text the flaw names. 0.4 catches the near-duplicates too; the pill's 'dim' mode keeps the rhythm cue.

let headlineWords: string[] = [];

const normWord = (w: string): string => w.toLowerCase().replace(/[^a-z0-9%]/g, '');

export function resetHeadlineDedup(): void {
  headlineWords = [];
}

export function declareOnScreenHeadline(text: string): void {
  const words = text.split(/\s+/).map(normWord).filter(Boolean);
  if (words.length) headlineWords = words;
}

export function captionDuplicatesHeadline(windowWords: string[]): boolean {
  if (!headlineWords.length || !windowWords.length) return false;
  const ws = windowWords.map(normWord).filter(Boolean);
  if (!ws.length) return false;
  const head = new Set(headlineWords);
  let hits = 0;
  for (const w of ws) if (head.has(w)) hits++;
  return hits / ws.length >= DEDUP_THRESHOLD;
}

// ── PANEL-12 / P2-6 (report §14.6): REACTION SHOTS ───────────────────────────
// The missing emotional grammar: three held-expression beats per film — on
// the twist (c8-fund), the paradox resolve (c7-paradox) and the final
// takeaway (c9-three). The camera pushes toward the host's head zone while
// faceScale renders at 1.4 and the talk envelope pauses. Keyed by sceneKey
// (NOT type — the takeaways chapters have four groups and only the payoff
// one gets the beat).
//
// `amp` is the camera push (calibrated per scene so the collision guard's
// exact-camera pass stays clean — see the tuning notes in director.ts).
// `px/py` is the push pivot: the host's chest zone, chosen so the head
// RISES into frame while the feet stay clear of the caption band.
export interface ReactionSpec {
  atFrac: number;
  durMs: number;
  amp: number;
  px: number;
  py: number;
}
export const REACTIONS: Record<string, ReactionSpec> = {
  // THE SUITE'S REACTION SHOTS — three held-expression beats per film: the
  // $50,000 arithmetic landing (hook-50k), the incentive chain's payoff
  // question (c3-flow), and the four-decision moment (c7-doors). Same
  // engine clocks, new scenes, Suite amplitudes.
  // U1 (Market-Standard Visual Audit — CAP THE REACTION PUSH): a push of
  // amp A pivoting at px shifts content horizontally by (960-px)*A. The
  // shipped 0.4 push at px 1420 translated the title column LEFT by up to
  // 184px — the moneyFlow kicker slid fully off the left edge and the
  // headline landed flush at x=0-56 for ~1.5-2s of the film's core scene
  // (the audit's S-01, measured by pixel scan at x=0). Right-pivoted
  // reactions now cap at 0.16-0.20 (the ~90px shift budget of the 150px
  // title column); the left-pivoted hook-50k drops to the report's 0.22;
  // the close-up read still carries through faceScale + DOF + the veil.
  'hook-50k': { atFrac: 0.34, durMs: AMP.reactionWindowMs, amp: 0.24, px: 420, py: 550 }, // R4 floor
  'c3-flow': { atFrac: 0.42, durMs: AMP.reactionWindowMs, amp: 0.16, px: 1280, py: 560 },
  // S7 (Market-Standard Visual Audit): the four-decision moment's push used
  // the film's near-max amplitude (0.32) pivoting at x=500 — at the peak it
  // swung the centered payoff row ~160px past the frame edge, cropping
  // REPLACE mid-card (a retention bug on the film's payoff beat; the guard's
  // exact-camera pass exempts reaction windows, so the content clip slipped
  // every sweep). The push now leans INTO the decision row, centered on it
  // (px 960, py 470 — the doors' own band) at 0.20: the held beat reads, and
  // every option holds ≥70px of frame-edge margin at the peak.
  'c7-doors': { atFrac: 0.4, durMs: AMP.reactionWindowMs, amp: 0.22, px: 960, py: 470 }, // R4 floor
  // R-9 (market-standard visual audit — REACTION COVERAGE, fixes A-5/B-8):
  // the script's other stakes moments join the close-up register — the
  // Wells Fargo overcharge (c2-case), the red-flag pattern (c6-flags) and
  // the replace-transition warning (c7-transition). Close-up count 4 → 7,
  // concentrated where the narration carries stakes. Amplitudes ride the
  // certified band (AMP.reactionAmp) where the staging can take it: the
  // case folder and the flag rows are left-anchored clusters whose pivots
  // keep the content inside the frame at 0.32; the transition beat's
  // full-width serif block runs the c7-doors precedent (0.20, pivot on the
  // text) — the same guard arbitration the S7 note records for wide
  // stagings (a 0.32 push crops the statement mid-line).
  // U1: the case-folder and flag-row pushes join the capped band — the
  // same left-anchored cluster class the S-01 measurement convicted on
  // c3-flow (0.32 pivots shoved the kicker past the safe zone at the peak).
  'c2-case': { atFrac: 0.52, durMs: AMP.reactionWindowMs, amp: 0.24, px: 760, py: 460 }, // R4 floor
  'c6-flags': { atFrac: 0.55, durMs: AMP.reactionWindowMs, amp: 0.24, px: 820, py: 470 }, // R4 floor
  'c7-transition': { atFrac: 0.5, durMs: AMP.reactionWindowMs, amp: 0.20, px: 1300, py: 500 },
};

/**
 * The reaction envelope 0..1 for this frame — a pure function of
 * (sceneKey, group time, group duration), so the camera push in
 * director.cameraV2 and the face/talk changes in the scene drawer key off
 * the SAME clock and can never drift apart. 320ms ease in / hold / 320ms
 * ease out; the window clamps to stay inside the group.
 */
export function reactionAt(sceneKey: string, gt: number, d: number): number {
  const spec = REACTIONS[sceneKey];
  if (!spec) return 0;
  const dur = Math.min(spec.durMs, Math.max(900, d * 0.3));
  let start = Math.max(1400, d * spec.atFrac);
  start = Math.min(start, Math.max(800, d - dur - 250));
  return window4(gt, start, start + 320, start + dur - 320, start + dur);
}

/**
 * 100-JUDGE PANEL / Phase 1 item 3 — TAKE GRAMMAR (report §6 Phase 1):
 * the reaction window's absolute start time on the SAME clock
 * reactionAt() consumes — so the take() helper (the 2-frame hold +
 * 20% overshoot + blink + double-bounce) can fire at the window's own
 * start and the two envelopes can never drift apart. Returns -1 when
 * the scene has no reaction window (the caller skips the take).
 */
export function reactionStart(sceneKey: string, gt: number, d: number): number {
  const spec = REACTIONS[sceneKey];
  if (!spec) return -1;
  const dur = Math.min(spec.durMs, Math.max(900, d * 0.3));
  let start = Math.max(1400, d * spec.atFrac);
  start = Math.min(start, Math.max(800, d - dur - 250));
  // the take fires only while the window is actually live at this gt
  return gt >= start && gt <= start + dur ? start : -1;
}

// ── U9 (visual review 2026-12 — THE EXPRESSION PACK, flaw CD-1) ───────────
// The face shipped ONE resting smile outside the three scripted reaction
// takes — the presenter could not emote the material (suspicion at
// conflicts, relief at green flags), which caps the parasocial connection.
// Three scene-wide moods join the face: SKEPTICAL (brows inner-up, mouth
// pressed) on conflict/audit beats, REASSURED (relaxed brows, open smile)
// on green-flag beats, ATTENTIVE elsewhere. Keyed to the beat's scene type
// + the chapter's tone (the report's own derivation rule), usable scene-
// wide, and the scripted reaction keys still win when a reaction window is
// live (the cameo blends the emotion AFTER the mood).
export type FaceMood = 'attentive' | 'skeptical' | 'reassured';

const SKEPTIC_KEYS = new Set(['caseFile', 'redFlags', 'continuityMap', 'constraintMap', 'strongWeak', 'auditSpine', 'nuancePanel']);
const REASSURE_KEYS = new Set(['greenFlags', 'renewalBrief', 'fourDoors', 'twinPortfolios', 'endScreen']);

export function faceMoodFor(
  sceneType: string,
  chapterTone: 'up' | 'down' | 'gold' | 'neutral' | 'steel' | undefined,
): FaceMood {
  if (SKEPTIC_KEYS.has(sceneType)) return 'skeptical';
  if (REASSURE_KEYS.has(sceneType)) return 'reassured';
  // the chapter's own tone colors the neutral beats: garnet rooms lean
  // skeptical, jade/gold rooms lean reassured, the rest stay attentive
  if (chapterTone === 'down') return 'skeptical';
  if (chapterTone === 'up' || chapterTone === 'gold') return 'reassured';
  return 'attentive';
}

/** The face-channel register each mood rides (U9): brow lift 0..1, brow
 *  angle (deg, positive = inner-up concerned), smile 0..1, headTilt deg.
 *  Only the FACE channels blend — the body's pose keys are untouched. */
export const FACE_MOOD_REGISTER: Record<FaceMood, {
  browRaise: number; browAngle: number; smile: number; headTilt: number;
}> = {
  attentive: { browRaise: 0.3, browAngle: 0, smile: 0.3, headTilt: 0 },
  skeptical: { browRaise: 0.52, browAngle: 14, smile: 0.02, headTilt: 2.5 },
  reassured: { browRaise: 0.2, browAngle: 0, smile: 0.72, headTilt: -1.5 },
};
