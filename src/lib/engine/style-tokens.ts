/**
 * style-tokens.ts — UPG-6(a) (Premium Visual Review 2026-12): THE SHARED
 * STYLE SYSTEM. One tokens module the whole engine reads, so the caption
 * band, kicker, panel radius, minimum type sizes and the jade/garnet
 * semantics live in ONE place (the repo already centralizes palette in
 * theme.ts; this adds the layout/type floors and the measured contrast
 * pairs the review's own table prescribes). The report's exact shape:
 *
 *   typeFloor: { hero: 30, kicker: 22, panelBody: 24, caption: 28, source: 18 }
 *   panel: { radius: 12, hairline, padX: 26, padY: 22 }
 *   captionBand: { padY: 18, maxWidth: 0.62 }
 *   semantics: { up, down, gold }
 *   contrast: { minTextVsPanel: 2.6, maxTextOnTone: 2.2 }
 *
 * Design choice: the report names `tools/style-tokens.mjs`; the engine
 * compiles through tsc from src/lib/engine, so the canonical module lives
 * here (the drawers import it directly) — same shape, same values, one
 * source of truth the whole engine reads.
 */

export const TOKENS = {
  typeFloor: { hero: 30, kicker: 22, panelBody: 24, caption: 28, source: 18 },
  panel: {
    radius: 12,
    hairline: 'rgba(214,196,150,0.5)',
    padX: 26,
    padY: 22,
  },
  captionBand: { padY: 18, maxWidth: 0.62 }, // of frame width
  semantics: { up: '#31CBA0', down: '#EF7263', gold: '#E4C78C' },
  contrast: { minTextVsPanel: 2.6, maxTextOnTone: 2.2 }, // WCAG-ish ratios
  // AR-2 (fix-run 2026-12 — THE DOCUMENTED DECISION): the descriptor
  // sub-lines on the list scenes (checklistPlate · auditSpine ·
  // renewalBrief · constraintMap) are DELIBERATELY muted at feed scale —
  // the voiceover carries them; the plate's kicker + row label own the
  // glance read. The review measured six scenes failing the feed
  // "glance test" while every MAIN title passed, and ruled the tradeoff
  // acceptable — this constant exists so it stays a DECISION the style
  // system states, not a habit the drawers repeat. If a future pass
  // lifts the sub-lines, raise feedGlanceFloor below and re-run
  // tools/feed-gate.mjs with the change declared here first.
  feedDescriptors: {
    muted: true,
    rationale: 'VO carries the sub-line; the glance read is the row label',
    feedGlanceFloor: 'main titles only',
  },
} as const;

/** Relative luminance (WCAG 2.x simplified) of a #RRGGBB string. */
function luminance(hex: string): number {
  const m = hex.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return 0;
  const ch = [1, 2, 3].map((i) => {
    const v = parseInt(m[i], 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/**
 * UPG-6(a): the measured pair check — a text/panel pair whose contrast
 * falls below `ratio` throws, so a low-contrast value can no longer ship
 * inside a render (the gate law the engine's type floor already runs).
 */
export function assertContrast(fg: string, bg: string, ratio: number): void {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const c = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  if (c < ratio) {
    throw new Error(
      `[style-tokens] contrast ${c.toFixed(2)} < ${ratio} for ${fg} on ${bg} — set the value in a compliant pair before shipping`
    );
  }
}
