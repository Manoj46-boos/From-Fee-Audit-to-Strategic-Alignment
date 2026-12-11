/**
 * upgrade-c.ts — UPGRADE C: SYSTEM POLISH (R-7)
 * =============================================
 * From the market-standard visual audit (Part 3, ranked upgrades):
 *   R-7 · P2 — THE FOURTH TONE (fixes B-5): add a 'steel' tone family
 *     (hue ~200deg, saturation-capped like the others) and set
 *     CHAPTER_TONES[3] = 'steel': chapters 3 and 4 separate at a glance
 *     and the 2-minute room rhythm returns without breaking the Suite's
 *     palette law (the S-9 cap: washes stay inside the navy/sage family).
 * Free stack, Kaggle-safe.
 */

/** The fourth chapter tone — a steel-blue family, saturation-capped like the
 *  other rooms. Same derivation path as 'up', different hue anchor. */
export const STEEL_TONE = { main: '#3F6E96', soft: '#1B3143', vivid: '#6FA8D4' } as const;

/** The chapter tone journey with the fourth tone (R-7): chapters 3 and 4
 *  now separate at a glance (jade → steel). Single source of truth for
 *  director.ts CHAPTER_TONES and theme.ts paintBg. */
export const CHAPTER_TONES_V2: Array<'up' | 'down' | 'gold' | 'neutral' | 'steel'> = [
  'neutral', // ch1 — the invoice you may never see
  'gold',    // ch2 — test one: the real cost
  'up',      // ch3 — test two: the incentives      (jade)
  'steel',   // ch4 — test three: the mandate       (steel — separates from ch3)
  'gold',    // ch5 — test four: the personalization
  'down',    // ch6 — test five: the stress
  'gold',    // ch7 — the decision
];
