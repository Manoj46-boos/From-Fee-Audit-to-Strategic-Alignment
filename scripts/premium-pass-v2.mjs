/**
 * premium-pass-v2.mjs — THE HEARTBEAT & SET-DRESSING PASS (upgrade layer)
 * =======================================================================
 * Drop-in sibling of scripts/premium-pass.mjs. Same contract: it wraps the
 * exported SCENES registry (director.SCENES), never edits an engine file,
 * bows out on transition cameras, and is scrub-deterministic (every draw is
 * a pure function of the frame's clocks).
 *
 * It adds the four upgrades the visual review prescribes:
 *
 *   V2-1  THE SET FRIEZE — a champagne chair-rail + corner light shafts on
 *         the empty upper wall band, giving the boardroom a ceiling line
 *         and depth cues without touching any reading column.
 *   V2-2  THE FLOOR INLAY PULSE — a champagne inlay sweep across the floor
 *         every 4.8s on data scenes: the lower third gets a visible state
 *         change on the longest holds.
 *   V2-3  THE ROW CARET — on list scenes, a champagne caret slides to the
 *         active row (keyed to the narration sentence) so the presenter's
 *         pointing reads as contact.
 *   V2-4  THE CHAIN PULSE — on chain scenes, three champagne dots flow
 *         along the chain band so money visibly MOVES between nodes.
 *
 * Usage (mirror of the production chain):
 *   const { installPremiumPassV2 } = await import('./premium-pass-v2.mjs');
 *   installPremiumPassV2(BUILD, { require, path });
 */

export function installPremiumPassV2(B, opts = {}) {
  const require = opts.require;
  const path = opts.path;
  const director = require(path.join(B, 'director.js'));
  const theme = require(path.join(B, 'theme.js'));
  const collision = require(path.join(B, 'collision.js'));
  const effects = require(path.join(B, 'effects.js'));
  const easingMod = require(path.join(B, 'easing.js'));
  const { PALETTE, rgba } = theme;
  const { clamp01, easeOutCubic, easeInOutSine, hash01 } = easingMod;

  // ── guest yield law (same thresholds as premium-pass.mjs) ─────────────
  const guardCam = () => {
    try { return collision.guardCamera ? collision.guardCamera() : null; }
    catch { return null; }
  };
  const camResting = () => {
    const cam = guardCam();
    if (!cam) return true;
    return Math.abs(cam.dx) <= 40 && Math.abs(cam.dy) <= 40 && cam.scale <= 1.06;
  };
  const occupied = (x0, y0, x1, y1, hostsToo) => {
    const hit = (r) => {
      const ox = Math.min(r.x + r.w, x1) - Math.max(r.x, x0);
      const oy = Math.min(r.y + r.h, y1) - Math.max(r.y, y0);
      return ox > 0 && oy > 0 && Math.min(ox, oy) >= 6 && ox * oy >= 200;
    };
    try {
      for (const r of collision.guardRects()) {
        if (!hostsToo && (String(r.cls ?? '') === 'host' || String(r.id ?? '').startsWith('stickman'))) continue;
        if (hit(r)) return true;
      }
      for (const t of (collision.collisionGuard.texts ?? [])) if (hit(t)) return true;
    } catch { /* guard off — draw */ }
    return false;
  };

  // data scenes get the floor pulse; chain/list scenes get their pulses
  const DATA_SCENES = new Set(['costStack', 'gapBars', 'checklistPlate', 'moneyFlow',
    'waterfall', 'twrMwr', 'attributionBars', 'trendBars', 'strongWeak', 'redFlags',
    'greenFlags', 'siloedAdvisers', 'continuityMap', 'constraintMap', 'renewalBrief',
    'caseFile', 'nuancePanel', 'standardCompare', 'noteAnatomy']);
  const CHAIN_SCENES = new Set(['moneyFlow', 'siloedAdvisers']);
  const LIST_SCENES = new Set(['costStack', 'waterfall', 'checklistPlate', 'renewalBrief']);

  const FRIEZE_Y = 78;          // above every kicker/title the film ships
  const CHAMP = PALETTE.gold ?? '#C9A96A';

  // BP-2 (fix-run 2026-12 — THE WALL CHANGES WITH THE CHAPTER): the frieze
  // shipped ONE motif (five diamonds) for the film's whole 14.75 minutes —
  // the review's own finding: "correct branding, but zero background
  // variation in ch4-5". The rail stays the film's brand line; the RAIL'S
  // ORNAMENT rotates with the chapter — four motifs in the Suite's own
  // language (compass diamonds · meridian ticks · chain links · seal
  // arcs), so the room travels with the film. Pure function of
  // (t, chapterIdx) — scrub-safe.
  function drawFrieze(ctx, W, t, chapterIdx) {
    const breathe = 0.5 + 0.5 * Math.sin(t / 9000 * Math.PI * 2);
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = rgba(CHAMP, 0.34 + 0.10 * breathe);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(46, FRIEZE_Y); ctx.lineTo(W - 46, FRIEZE_Y); ctx.stroke();
    ctx.globalAlpha = 0.75;
    const motif = ((chapterIdx ?? 0) % 4 + 4) % 4;
    for (let i = 0; i < 5; i++) {
      const x = 96 + i * ((W - 192) / 4);
      const tw = 5 + 1.4 * Math.sin(t / 1700 + i * 1.9);
      ctx.fillStyle = rgba(CHAMP, 0.5);
      if (motif === 0) {
        // compass diamonds (the shipped motif — chapters 1, 5)
        ctx.beginPath();
        ctx.moveTo(x, FRIEZE_Y - tw); ctx.lineTo(x + tw * 0.7, FRIEZE_Y);
        ctx.lineTo(x, FRIEZE_Y + tw); ctx.lineTo(x - tw * 0.7, FRIEZE_Y);
        ctx.closePath(); ctx.fill();
      } else if (motif === 1) {
        // meridian ticks (chapters 2, 6) — the globe's longitude stubs
        const th = (6 + tw) * (i % 2 === 0 ? 1 : 0.62);
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = rgba(CHAMP, 0.55);
        ctx.beginPath(); ctx.moveTo(x, FRIEZE_Y - th); ctx.lineTo(x, FRIEZE_Y + th); ctx.stroke();
        ctx.lineWidth = 1;
      } else if (motif === 2) {
        // chain links (chapters 3, 7) — the money chain's own mark
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = rgba(CHAMP, 0.55);
        ctx.beginPath(); ctx.ellipse(x, FRIEZE_Y, tw * 0.9, tw * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 1;
      } else {
        // seal arcs (chapter 4) — the meridian seal's latitude arcs
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = rgba(CHAMP, 0.55);
        ctx.beginPath();
        ctx.arc(x, FRIEZE_Y + tw * 1.1, tw * 1.5, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
    }
    ctx.restore();
  }

  function drawShaft(ctx, W, H, t, seed) {
    const period = 23 + 7 * hash01(seed);
    const ph = (t / 1000 % period) / period;
    const drift = ph < 0.5 ? easeInOutSine(ph * 2) : easeInOutSine(2 - ph * 2);
    const left = seed % 2 === 0;
    ctx.save();
    ctx.globalAlpha = 0.10 + 0.05 * drift;
    const c0 = left ? 0 : W;
    const c1 = left ? W * 0.30 : W * 0.70;
    const g = ctx.createLinearGradient(0, 0, c1, H * 0.42);
    g.addColorStop(0, rgba('#EADFC8', 0.9));
    g.addColorStop(1, rgba('#EADFC8', 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(c0 + 40 * drift, -4);
    ctx.lineTo(c0 + (c1 - c0) * 0.62 + 40 * drift, -4);
    ctx.lineTo(c1 + 120 * drift, H * 0.46);
    ctx.lineTo(c1 - 140 + 120 * drift, H * 0.46);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawFloorPulse(ctx, W, H, t) {
    const ph = (t % 4800) / 4800;
    const x = W * (0.06 + 0.88 * easeInOutSine(ph));
    ctx.save();
    ctx.globalAlpha = 0.5 * Math.sin(Math.PI * ph);
    const g = ctx.createLinearGradient(x - 90, 0, x + 90, 0);
    g.addColorStop(0, rgba(CHAMP, 0));
    g.addColorStop(0.5, rgba(CHAMP, 0.5));
    g.addColorStop(1, rgba(CHAMP, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - 90, H * 0.862, 180, 3);
    ctx.restore();
  }

  function drawRowCaret(ctx, W, H, g) {
    // champagne caret beside the active row; row slots key on sentence id
    const s = String(g.sentenceId ?? '0-0-0');
    const si = Number(s.split('-')[2]) || 0;
    const rows = 5;
    const y0 = H * 0.235;
    const rowH = Math.min(74, (H * 0.40) / rows);
    const slot = si % rows;
    const ey = y0 + slot * (rowH + 12) + rowH / 2;
    if (occupied(96, ey - 34, 150, ey + 34, false)) return;
    const tw = easeOutCubic(clamp01((g.sentenceT ?? 0) / 380));
    ctx.save();
    ctx.globalAlpha = 0.9 * tw;
    ctx.fillStyle = rgba(CHAMP, 0.85);
    ctx.beginPath();
    ctx.moveTo(138 - 10 * (1 - tw), ey - 9);
    ctx.lineTo(150, ey);
    ctx.lineTo(138 - 10 * (1 - tw), ey + 9);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function drawChainPulse(ctx, W, H, t, g) {
    if (occupied(W * 0.14, H * 0.40, W * 0.66, H * 0.55, false)) return;
    const y = H * 0.47;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const ph = ((t / 2600 + i / 3) % 1);
      const x = W * (0.16 + 0.48 * ph);
      const a = Math.sin(Math.PI * ph) * 0.85;
      ctx.globalAlpha = a;
      ctx.fillStyle = rgba(CHAMP, 0.9);
      ctx.beginPath(); ctx.arc(x, y + Math.sin(ph * Math.PI * 4) * 4, 4.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // ── wrap the SCENES registry (the premium-pass mechanism) ──────────────
  const SCENES = director.SCENES;
  if (!SCENES) { console.warn('[v2] director.SCENES not found — pass not installed'); return { enabled: false }; }
  let n = 0;
  for (const type of Object.keys(SCENES)) {
    const fn = SCENES[type];
    if (typeof fn !== 'function') continue;
    SCENES[type] = function (g) {
      fn(g);                                   // the scene draws exactly as shipped
      if (!camResting()) return;               // bow out on whip/push transitions
      const type2 = String(g?.beat?.scene?.type ?? type);
      const ctx = g.ctx, W = g.W, H = g.H, st = g.sceneT ?? 0;
      drawFrieze(ctx, W, st, g.chapterIdx ?? 0);
      drawShaft(ctx, W, H, st, 1);
      drawShaft(ctx, W, H, st, 2);
      if (DATA_SCENES.has(type2)) drawFloorPulse(ctx, W, H, st);
      if (LIST_SCENES.has(type2)) drawRowCaret(ctx, W, H, g);
      if (CHAIN_SCENES.has(type2)) drawChainPulse(ctx, W, H, st, g);
    };
    n++;
  }
  console.log('[v2] heartbeat & set-dressing pass installed over ' + n + ' scenes');
  return { enabled: true };
}
