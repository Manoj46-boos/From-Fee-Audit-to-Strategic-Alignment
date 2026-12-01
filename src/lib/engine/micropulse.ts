/**
 * micropulse.ts — U3 (Counsellor fix pack): ONE deterministic scheduler for
 * the "data scenes have no secondary motion" class (audit D6 / U3).
 *
 * The engine already owned every primitive the plates needed (fmtCountUp,
 * settleSquash, goldRule grow, chip settle, microShake, sparkles). What was
 * missing was a shared, narration-keyed EVENT CLOCK so a held plate shows a
 * visible micro-event every few seconds instead of a still page.
 *
 * microPulse(sceneKey, gt, periodMs) returns a 0..1 envelope: one event per
 * period, placed deterministically from the scene key + slot (pure function
 * of time — scrub-safe like every other clock in this engine). Scenes spend
 * the envelope on: a row re-underline, a hero-numeral glint sweep, a rule
 * sweep, a chip re-settle. The pulse slot also answers "which item" via
 * pulseItem(), so long holds rotate the spotlight across a plate's items.
 */
import { clamp01, hash01, hashStr } from './easing';

export function microPulse(sceneKey: string, gt: number, periodMs = 6000): number {
  const slot = Math.floor(gt / periodMs);
  const local = gt - slot * periodMs;
  const at = 900 + hash01(hashStr(sceneKey) * 7.7 + slot * 13.1) * (periodMs - 2400);
  if (local < at || local > at + 650) return 0;
  return Math.sin(((local - at) / 650) * Math.PI);
}

/** The item index a pulse slot spotlights (rotates a plate's items). */
export function pulseItem(sceneKey: string, gt: number, periodMs: number, itemCount: number): number {
  if (itemCount <= 0) return 0;
  const slot = Math.floor(gt / periodMs);
  return Math.floor(hash01(hashStr(sceneKey) * 3.3 + slot * 29.7) * itemCount) % itemCount;
}
