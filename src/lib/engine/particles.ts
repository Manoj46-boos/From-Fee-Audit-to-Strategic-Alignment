/**
 * THE SUITE ATMOSPHERE — deterministic emitters, rebuilt for the dark
 * boardrooms: GOLD DUST rising slowly through the money rooms, MOONLIGHT
 * motes drifting through the audit rooms, EMBER sparks over the stress
 * chapter, and a whisper of PLATINUM fall over the caution rooms. Pure
 * functions of (t, camState) — every particle's position is a closed form
 * of the clock; scrub-determinism survives exactly. The layer composites
 * as world atmosphere: after the scene drawer, under every reading
 * surface. Three depth bands ride camState's counter-drift. The
 * 120-particle cap is structural.
 */

import { clamp01, hash01, hashRange, drift } from './easing';
import { PALETTE, rgba } from './theme';
import { camState } from './effects';

/** The hard cap: 120 particles per frame, across all emitters. */
export const PARTICLE_CAP = 120;

/** Which atmosphere a scene gets — the per-chapter materials. */
export type EmitterKind = 'heat' | 'gold' | 'cold' | 'dust' | 'none';

/**
 * Scene-type → material map. The Suite's rooms: money/ledger rooms rise
 * GOLD DUST; the caution rooms (continuity, red flags) fall PLATINUM;
 * the stress rooms smoulder EMBER; host beats carry a slow MOONLIGHT
 * drift. Statement frames (bigText/stampCard/closingPlate) get none.
 */
const SCENE_KIND: Record<string, EmitterKind> = {
  aiDatacenter: 'heat',
  fundSplit: 'gold',
  statCards: 'gold',
  recessionGauge: 'cold',
  paradoxResolve: 'cold',
  ownerWorker: 'cold',
  quoteCard: 'cold',
  host: 'dust',
  chartTwin: 'gold',
  pieChart: 'gold',
  chartJourney: 'gold',
  dotGrid: 'gold',
  barsCompare: 'gold',
  gasPump: 'cold',
  splitNumbers: 'gold',
  // the Suite's own scene types
  ledgerBuild: 'gold',
  costStack: 'gold',
  caseFile: 'gold',
  gapBars: 'gold',
  auditSpine: 'gold',
  statPlate: 'gold',
  moneyFlow: 'gold',
  standardCompare: 'dust',
  noteAnatomy: 'gold',
  waterfall: 'gold',
  twinPortfolios: 'dust',
  twrMwr: 'dust',
  attributionBars: 'dust',
  strongWeak: 'dust',
  siloedAdvisers: 'cold',
  trendBars: 'dust',
  constraintMap: 'dust',
  continuityMap: 'cold',
  redFlags: 'cold',
  greenFlags: 'dust',
  renewalBrief: 'gold',
  fourDoors: 'gold',
  commentPrompt: 'dust',
  closingPlate: 'none',
  endScreen: 'gold',
  invoiceHook: 'gold',
  questionPlate: 'dust',
  writtenQuestion: 'cold',
  nuancePanel: 'cold',
  checklistPlate: 'dust',
};

export function emitterKindFor(sceneType: string): EmitterKind {
  return SCENE_KIND[sceneType] ?? 'none';
}

interface ParticleSpec {
  x: number;
  y: number;
  r: number;
  alpha: number;
  color: string;
}

/** One deterministic particle's state at time t. Index-seeded, closed-form. */
function particle(
  i: number,
  t: number,
  W: number,
  H: number,
  kind: EmitterKind,
  seed: number
): ParticleSpec | null {
  // band: 0 near · 1 mid · 2 far — the bokeh's depth grammar
  const band = i % 3;
  const depth = band === 0 ? 0.95 : band === 1 ? 0.6 : 0.3;
  const camX = camState.dx * 0.55 * depth;
  const camY = camState.dy * 0.55 * depth;
  const h1 = hash01(i * 3.7 + seed);
  const h2 = hash01(i * 7.1 + seed * 5);
  const h3 = hash01(i * 11.3 + seed * 9);

  if (kind === 'heat') {
    // EMBER over the stress rooms: tiny warm sparks rising with thermal
    // wobble. On the dark rooms they read as a smouldering register.
    const life = 7000;
    const ph = ((t / life) + h1) % 1;
    const y = H * (0.92 - ph * 0.55) - camY + Math.sin(t / 2600 + i * 2.1) * 14 * depth;
    const x = (h2 * W + drift(t / 4000 + i * 3, i) * 26 * depth - camX + W) % W;
    const fade = Math.sin(ph * Math.PI);
    return { x, y, r: (2.2 + h3 * 3.0) * (0.5 + depth * 0.5), alpha: 0.36 * fade * (0.4 + depth * 0.6), color: '#E8A05C' };
  }
  if (kind === 'gold') {
    // GOLD DUST over the money rooms: rises slowly, champagne sparkles
    // on a slow sine — the Suite's signature atmosphere.
    const life = 6200;
    const ph = ((t / life) + h1) % 1;
    const y = H * (0.85 - ph * 0.6) - camY;
    const x = (h2 * W + drift(t / 5000 + i * 2, i) * 20 * depth - camX + W) % W;
    const sparkle = 0.55 + 0.45 * Math.sin(t / 700 + i * 4.7);
    const fade = Math.sin(ph * Math.PI);
    const isGold = band !== 0 || h3 < 0.3;
    return {
      x, y,
      r: (band === 0 ? 2.6 : band === 1 ? 1.9 : 1.3) * (0.7 + h3 * 0.6),
      alpha: 0.38 * fade * sparkle * (0.35 + depth * 0.65),
      color: isGold ? PALETTE.goldDisplay : '#CDBF9B',
    };
  }
  if (kind === 'cold') {
    // PLATINUM FALL over the caution rooms: slow downward drift of pale
    // blue-grey motes — the weight of the audit's serious register.
    const life = 9000;
    const ph = ((t / life) + h1) % 1;
    const y = (ph * (H + 80) - 40) + camY;
    const x = (h2 * W + Math.sin(t / 3400 + i * 1.9) * 34 * depth - camX + W) % W;
    const fade = Math.sin(ph * Math.PI);
    return { x, y, r: (2.4 + h3 * 3.0) * (0.5 + depth * 0.5), alpha: 0.30 * fade * (0.4 + depth * 0.6), color: '#A9BCCD' };
  }
  if (kind === 'dust') {
    // MOONLIGHT drift in the host beats: a slow, near-still suspension of
    // pale motes catching the key light — the room is alive without
    // competing with the presenter. Deterministic index-seeded wander.
    const life = 11000;
    const ph = ((t / life) + h1) % 1;
    const y = (ph * (H + 60) - 30) + camY;
    const x = (h2 * W + Math.sin(t / 4400 + i * 2.3) * 22 * depth - camX + W) % W;
    const fade = Math.sin(ph * Math.PI);
    return { x, y, r: (1.8 + h3 * 2.4) * (0.5 + depth * 0.5), alpha: 0.26 * fade * (0.4 + depth * 0.6), color: '#C9D4DF' };
  }
  return null;
}

/**
 * Draw the emitter layer for a scene. Called by the director AFTER the
 * scene drawer, BEFORE the captions. `seed` rides the chapter so each
 * room's material is its own (deterministic per chapter, not per frame).
 */
export function drawParticles(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
  kind: EmitterKind,
  seed: number
): void {
  if (kind === 'none') return;
  const budget = kind === 'dust' ? 64 : kind === 'heat' ? 48 : kind === 'gold' ? 56 : 44;
  const n = Math.min(budget, PARTICLE_CAP);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const p = particle(i, t, W, H, kind, seed);
    if (!p || p.alpha < 0.01) continue;
    // the Suite's motes GLOW — a soft radial instead of a flat dot
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * camState.scale * 2.6);
    g.addColorStop(0, rgba(p.color, p.alpha));
    g.addColorStop(0.5, rgba(p.color, p.alpha * 0.4));
    g.addColorStop(1, rgba(p.color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * camState.scale * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
