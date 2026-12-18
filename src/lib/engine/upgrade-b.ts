/**
 * upgrade-b.ts — UPGRADE B: RETENTION PACING (R-4 + R-5)
 * =======================================================
 * From the market-standard visual audit (Part 3, ranked upgrades):
 *   R-4 · P1 — THE HOLD-EVENT SCHEDULER (fixes B-1): one clock for every
 *     data scene — a row highlight, rule sweep or numeral glint every 5.2s,
 *     real row-state changes the eye parses, replacing the independent
 *     microPulse blocks on the convicted long holds. narratedRow()
 *     additionally tracks the active sentence so repeated checklist rows
 *     follow the narration (the fourDoors mechanism, generalized).
 *   R-5 · P1 — ENTRANCE-FILL DISCIPLINE (fixes B-2): fillLeadAlpha() makes
 *     text land with (never after) its container on the payoff beats —
 *     fourDoors labels/rules draw at textAlpha = cardAlpha + 0.18 from
 *     120ms; closingPlate line one moves 500ms → 180ms. The
 *     empty-container first second on the film's two most screenshot-able
 *     beats dies.
 *   B-6 fix support — ENTRANCE ROTATION: entranceMove() rotates the data
 *     scene entrance compound (slide-up / rule-first / drop-settle) per
 *     sceneKey so consecutive scenes stop shipping one template entrance.
 *   A-6 fix support — ONE READABLE ARRIVAL: cameoWalkStart() phases the
 *     data-scene cameo's walk AFTER the card lands (premium work moves one
 *     thing decisively; the host's verified walk becomes the cameo grammar).
 * Free stack, Kaggle-safe, scrub-deterministic (pure functions of quantized
 * scene time and hash).
 */
import { clamp01, easeOutCubic, hash01, hashStr } from './easing';

// ── R-4. THE HOLD-EVENT SCHEDULER (a visible event every ≤5.5s) ─────────────
export type HoldEvent =
  | { kind: 'rowHighlight'; row: number; p: number }
  | { kind: 'ruleSweep'; row: number; p: number }
  | { kind: 'chipFlash'; slot: number; p: number }
  | { kind: 'numeralGlint'; p: number; row: number }
  | { kind: 'presenterReAim'; target: number; p: number };

/** U6 (visual review 2026-12 — the generalized hold sweep): every event
 *  variant maps to the row/item the event lands on, so any scene family can
 *  consume the scheduler with a single `holdRow(ev, fallback)` call. */
export function holdRow(ev: HoldEvent | null, fallback: number): number {
  if (!ev) return fallback;
  if (ev.kind === 'chipFlash') return ev.slot;
  if (ev.kind === 'presenterReAim') return ev.target;
  return ev.row;
}

const HOLD_PERIOD_MS = 5200; // under the 5-7s cadence bar

/**
 * Pure function of (sceneKey, sceneT). Deterministic, scrub-safe.
 * Usage inside any data-scene drawer with N rows/items:
 *   const ev = holdEvent(String(s.sceneKey), g.sceneT, items.length);
 *   if (ev && ev.kind === 'rowHighlight') { ...draw the highlight at ev.p... }
 */
export function holdEvent(
  sceneKey: string, sceneT: number, rowCount: number
): HoldEvent | null {
  if (rowCount <= 0 || sceneT < 2600) return null; // the build owns the opening
  const slot = Math.floor((sceneT - 2600) / HOLD_PERIOD_MS);
  const p = clamp01((sceneT - 2600 - slot * HOLD_PERIOD_MS) / 700); // 700ms attack
  if (p <= 0 || p >= 1) return null;
  const h = hash01(slot * 3.77 + hashStr(sceneKey) * 1.31);
  const kind = Math.floor(h * 3);
  const row = Math.floor(hash01(slot * 9.13 + hashStr(sceneKey) * 5.7) * rowCount) % rowCount;
  if (kind === 0) return { kind: 'rowHighlight', row, p };
  if (kind === 1) return { kind: 'ruleSweep', row, p };
  return { kind: 'numeralGlint', p, row };  // row rides along so row-based scenes render every slot
}

/**
 * VFX-U3 — THE SENTENCE-KEYED HOLD EVENT (report Part 4 · R1). The shipped
 * scheduler fired on a blind 5.2s wall clock, so its highlight could land
 * mid-clause between two narration beats — the eye parsed motion the ear
 * could not anchor (flaw AN-02). This variant keys the SAME event vocabulary
 * to the film's own narration: the slot is the ACTIVE SENTENCE INDEX and the
 * attack begins 300ms after the sentence starts, so every row highlight /
 * rule sweep / glint lands WITH a spoken thought. Falls back to the legacy
 * clock when no sentence clock is live. Pure function of
 * (sceneKey, sentenceId, sentenceT) — scrub-safe.
 */
export function holdEventSent(
  sceneKey: string, sentenceId: string | undefined, sentenceT: number | undefined,
  rowCount: number, sceneT = 999999
): HoldEvent | null {
  if (rowCount <= 0 || sceneT < 2600) return null;
  const m = /-(\d+)$/.exec(String(sentenceId ?? ''));
  if (!m || sentenceT === undefined) return holdEvent(sceneKey, sceneT, rowCount);
  const slot = Number(m[1]);
  const p = clamp01((sentenceT - 300) / 700);
  if (p <= 0 || p >= 1) return null;
  const h = hash01(slot * 3.77 + hashStr(sceneKey) * 1.31);
  const kind = Math.floor(h * 3);
  const row = Math.min(rowCount - 1, slot % rowCount);
  if (kind === 0) return { kind: 'rowHighlight', row, p };
  if (kind === 1) return { kind: 'ruleSweep', row, p };
  return { kind: 'numeralGlint', p, row };
}

// ── R-4b. NARRATED-ROW TRACKING for repeated checklist beats ────────────────
// c6-check ships two consecutive checklistPlate beats with the SAME five
// items — the sentences walk the items; the rows must follow the narration
// the way fourDoors already tracks its doors. (After R-12 the run is one
// merged beat; the tracker still walks every sentence to its row.)
export function narratedRow(gLike: { sentenceId?: string }, rows: number): number {
  const m = /-(\d+)$/.exec(String(gLike.sentenceId ?? ''));
  const si = m ? Number(m[1]) : 0;
  return Math.min(rows - 1, si);
}

// ── R-5. ENTRANCE-FILL DISCIPLINE: content leads container ──────────────────
// fourDoors / closingPlate: the card body must never be visible without its
// text. One shared alpha law: textAlpha = min(1, cardAlpha + 0.18) from 120ms.
export function fillLeadAlpha(t: number, cardAlpha: number, landT = 120): number {
  // the pack's law verbatim: textAlpha = min(1, cardAlpha + 0.18) once the
  // land window has run — text never exceeds its container by more than the
  // lead margin, and a container that has not started carries no text.
  const textP = easeOutCubic(clamp01((t - landT) / 320));
  return Math.min(1, cardAlpha + 0.18 * textP);
}

// ── B-6. THE ENTRANCE ROTATION ──────────────────────────────────────────────
// Every data scene opened with the same compound (card slide-up + staggered
// children + gold rule wipe) — "chapters read as one template with different
// text". A deterministic per-sceneKey rotation picks one of three entrance
// styles built from the film's own shipped primitives:
//   0 'rise'   — the shipped slide-up with its anticipation coil (kept)
//   1 'ruleFirst' — the gold rule sweeps FIRST (200ms), the card fades IN
//      PLACE (no translate) — a wipe, not a slide
//   2 'dropSettle' — the card drops from above with a settle — weight, not
//      slide (the classical drop-and-settle the engine's settleSquash uses)
export type EntranceMove = { dy: number; a: number; ruleP: number; style: 0 | 1 | 2 };

export function entranceStyle(sceneKey: string): 0 | 1 | 2 {
  return (Math.floor(hash01(hashStr(String(sceneKey)) * 7.7) * 3) % 3) as 0 | 1 | 2;
}

export function entranceMove(sceneKey: string, t: number, dur = 620, dist = 44): EntranceMove {
  const style = entranceStyle(String(sceneKey));
  if (style === 1) {
    // rule wipes first, content fades in place
    const ruleP = easeOutCubic(clamp01((t - 120) / 420));
    const a = easeOutCubic(clamp01((t - 360) / 460));
    return { dy: 0, a, ruleP, style };
  }
  if (style === 2) {
    // drop from above, settle — the entrance carries WEIGHT
    const e = easeOutCubic(clamp01((t - 120) / (dur * 0.9)));
    return { dy: -(1 - e) * dist, a: e, ruleP: e, style };
  }
  // style 0 — the shipped rise
  const e = easeOutCubic(clamp01((t - 140) / dur));
  return { dy: (1 - e) * dist, a: e, ruleP: e, style };
}

// ── A-6. ONE READABLE ARRIVAL (the cameo walk phases after the card) ────────
// Data-scene cameos arrived by a 950ms slide from just off their mark while
// the card slide-up and the whip-truck ran — three simultaneous small motions
// at every cut (the template tell). The host walk-in was objectively verified
// as a real trapezoid-profile walk — so the cameo walks the SAME walk,
// starting as the card lands. Returns the walk parameters for auditHost.
export function cameoWalkPlan(g: { W: number; sceneT: number }, x: number): {
  active: boolean; waiting: boolean; fromX: number; walkMs: number; localT: number; walkStart: number;
} {
  // AN-3 (visual review 2026-12 — THE DEAD SEAM): the walk waited 430ms for
  // the card's land window, so every host-to-plate seam drew ~1s of
  // near-empty stage (outgoing faded, kicker barely in, figure off-frame).
  // The walk now starts at 240ms — content leads at 120ms, the walker
  // crosses the threshold while the outgoing exit finishes. The seam gap
  // shrinks ~380ms at every entrance.
  const walkStart = 240;
  const walkMs = 1150;
  const off = g.W + 130;
  const fromX = x < g.W / 2 ? Math.min(x - 430, -130) : Math.max(x + 430, off);
  const localT = g.sceneT - walkStart;
  return {
    active: localT > 0 && localT < walkMs,
    waiting: localT <= 0,           // the walker stands OFF-FRAME until the card lands
    fromX, walkMs, localT, walkStart,
  };
}
