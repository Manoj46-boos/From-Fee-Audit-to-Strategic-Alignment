/**
 * premium-pass.mjs — THE RETENTION & SIGNATURE PASS
 * =================================================
 * A drop-in render layer for the Suite engine. It wraps the exported
 * SCENES registry (director.SCENES) so no engine file is edited, and adds
 * the four upgrades the on-screen audit prescribes:
 *
 *   PP-1  THE AUDIT SPINE TRACKER — a left-edge five-segment progress rail
 *         (the film's own audit-spine motif) that fills as the film
 *         advances. Every frame now carries orientation + a persistent open
 *         loop; statement frames stop reading as one-line pages.
 *   PP-2  THE RECEIPT CHIP — when the active sentence carries a number,
 *         that fact draws as a champagne plate top-right for the life of
 *         the sentence. Sound-off viewers get the data; every sentence
 *         arrival is now a visible event.
 *   PP-3  THE STATEMENT BLOOM — statement plates gain a soft key-light
 *         floor bloom + a "TEST n OF 5" chip so the sparse frames carry a
 *         second read at feed scale.
 *   PP-4  THE HOLD TICK — a 700ms focus sweep across the lower third every
 *         4.8s on data scenes (a deterministic novelty tick under the
 *         scene's own arrivals, never stacked on them).
 *
 * Usage (see render-premium.mjs):
 *   const pass = installPremiumPass(engine, { fps: 30 });
 *   // then drawFrame() as usual — the pass draws inside each scene layer.
 *
 * Free stack, pure canvas math, scrub-deterministic: every draw is a pure
 * function of (scene time, sentence id, chapter index). Kaggle-safe.
 */

export function installPremiumPass(B, opts = {}) {
  // B: the compiled engine build directory (require-able path prefix)
  const require = opts.require;
  const path = opts.path;
  const director = require(path.join(B, 'director.js'));
  const theme = require(path.join(B, 'theme.js'));
  const scriptData = require(path.join(B, 'script-data.js'));
  const easingMod = require(path.join(B, 'easing.js'));
  const { PALETTE, rgba, roundRect, setFont, FONT_UI, FONT_DISPLAY } = theme;
  const { clamp01, easeOutCubic, hash01 } = easingMod;
  const { SCRIPT, splitSentences } = { SCRIPT: scriptData.SCRIPT, splitSentences: easingMod.splitSentences };
  // the pass joins the film's own collision gate — every plate it draws
  // registers with the guard so the render-time sweep sees it
  const collision = require(path.join(B, 'collision.js'));
  const composition = require(path.join(B, 'composition.js'));
  const effects = require(path.join(B, 'effects.js'));
  // chapter starts (ms) let the receipt chip yield to the chapter label
  // band during each chapter's first ~5.2s (card + label window)
  const chapterStarts = opts.chapterStarts || null;
  const NORMALIZE = [
    [/fifty thousand/i, '$50,000'],
    [/twenty six point eight/i, '26.8%'],
    [/thirty seven/i, '37%'],
    [/\spercent\b/i, '%'],
  ];

  // ── sentence resolver: lineId `${ci}-${bi}-${si}` → text ──────────────
  const sentMap = new Map();
  SCRIPT.forEach((ch, ci) => ch.beats.forEach((b, bi) => {
    splitSentences(b.vo).forEach((t, si) => sentMap.set(`${ci}-${bi}-${si}`, t));
  }));

  const STATEMENT = new Set(['bigLine', 'quotePlate', 'closingPlate', 'questionPlate']);
  // QC-04 + SB-02 (report flaw register · THE CHIP'S KEEP): the receipt
  // chip earns its keep ONLY on scenes whose number is spoken but not
  // plated — statPlate plates its hero at 170px and fourDoors' doors
  // plate their own labels, so the chip repeated the frame's number at
  // two scales (QC-04) and held the payoff frame at its density ceiling
  // (SB-02). Both scenes join the chip's stand-down list.
  // MG-3 + U10 (visual review 2026-12 — THE CHROME DIET): gapBars repeats
  // its own hero number at a second scale (the defect class the stand-down
  // list was built for), and the two densest scenes (caseFile,
  // checklistPlate) stacked FIVE chrome layers — the receipt chip stands
  // down on all three. The spine tag and captions stay (orientation +
  // accessibility); the hold tick additionally stands down on the two
  // densest frames (NO_TICK) — one chrome layer less exactly where the
  // lower third crowded.
  // MG-2 (visual review 2026-12 -- TWO SMALL-CAPS SYSTEMS IN ONE CORNER):
  // the receipt chip stacked against the host beats' own kicker chrome
  // (the critique's 'TEST THREE - THE MANDATE' + '18 months' collision) --
  // host scenes carry enough chrome (chapter tag + spine + captions);
  // the receipt joins the stand-down list there.
  const NO_CHIP = new Set(['endScreen', 'commentPrompt', 'statPlate', 'fourDoors', 'gapBars', 'caseFile', 'checklistPlate', 'host']);
  const NO_TICK = new Set(['caseFile', 'checklistPlate']);
  // chapter kickers for the TEST chip (ch1 intro, ch2-6 tests 1-5, ch7 decision)
  const CHAPTER_TAG = ['THE BRIEF', 'TEST 1 OF 5', 'TEST 2 OF 5', 'TEST 3 OF 5', 'TEST 4 OF 5', 'TEST 5 OF 5', 'THE DECISION'];

  // fact patterns — digits with separators/units, percents, spelled short
  // numbers the script actually uses ("fifty thousand dollars")
  const NUM = String.raw`\$\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:billion|million|trillion))?|\d[\d,]*(?:\.\d+)?\s?(?:billion|million|trillion|percent)|\b\d{1,3}(?:\.\d+)?\s?%|\bfifty thousand\b|\btwenty six point eight\b|\bthirty seven\b|\bzero\b`;
  const FACT_RE = new RegExp(`(?:${NUM})`, 'gi');

  function factOf(g) {
    if (!g || !g.sentenceId) return null;
    const text = sentMap.get(String(g.sentenceId));
    if (!text) return null;
    const m = text.match(FACT_RE);
    if (!m) return null;
    const fact = m[0].trim();
    // keep digit facts; keep the spelled-out payoffs the script uses
    if (!/\d/.test(fact) && !/fifty thousand|twenty six|thirty seven/i.test(fact)) return null;
    let shown = fact;
    for (const [re, to] of NORMALIZE) shown = shown.replace(re, to);
    return { fact: shown, key: String(g.sentenceId) };
  }

  // ── PP-CHROME LAW (the render-review + full-gate verdicts) ───────────
  // Every pass plate is SCREEN-ANCHORED CHROME, like drawScreenSource:
  // identity transform, drawn ONLY at rest cameras, registered as fixed
  // furniture so the collision guard arbitrates content-vs-chip per frame.
  // Two shipped defects built this law:
  //   1. the receipt rode the scene camera — the hook-50k hero punch
  //      (scale 1.12, dx +144) threw its right edge past the frame and the
  //      chip shipped CLIPPED;
  //   2. the design-space rail crossed the LEFT frame edge (depth 13px) at
  //      a whip/drift camera on chunk 4 of the full-film gate — the render
  //      refused to ship it.
  // Chrome that never moves cannot cross an edge, and camera rides are
  // exactly the seconds (transitions) where a persistent orientation rail
  // adds nothing — the film's own grammar owns them.
  const guardCam = () => {
    try { return collision.guardCamera ? collision.guardCamera() : null; }
    catch { return null; }
  };
  // rest camera = the certified drift envelope (±22 × 1.052); anything
  // beyond it is a whip/dive/push transition — the pass bows out
  const camResting = () => {
    const cam = guardCam();
    if (!cam) return true;
    return Math.abs(cam.dx) <= 40 && Math.abs(cam.dy) <= 40 && cam.scale <= 1.06;
  };
  // the RAIL rides the scene camera (design space) so its gap to the
  // scene's cards is camera-stable; it bows out earlier than the receipt —
  // its registered band sits 74px from the design edge, so a whip past
  // |dx|>30 can walk it into the frame edge (the full-gate chunk-4 class)
  const camRestingRail = () => {
    // the RAIL rides the REAL scene transform (effects.camState) — NOT the
    // guard's pre-reaction stash (guardCamState pauses during reaction beats
    // by the film's own design, while the real camera keeps growing). A
    // persistent orientation device must bow out when the real camera would
    // crop it, not crop with the beat (the full-gate chunk-16 class: the
    // rail's ink mapped ~16px past the left edge under a 1.12 push).
    const cam = (effects && effects.camState) || null;
    if (!cam || !cam.scale) {
      const g2 = guardCam();
      return !g2 || (Math.abs(g2.dx) <= 28 && Math.abs(g2.dy) <= 28 && g2.scale <= 1.05);
    }
    const scale = cam.scale;
    if (scale > 1.06) return false;
    const camX = cam.dx / scale;
    const railLeft = (101 - 960) * scale + 960 + camX; // the ink's left extent
    return railLeft >= 14;
  };
  // DESIGN-space yield probe for the camera-riding rail: the rail AND the
  // scene's cards/rows ride the SAME camera, so their design-space gap is
  // camera-stable — the compare is raw design rects, no envelope. (An
  // envelope here over-yielded the rail off every card scene — the
  // independent panel's over-yield finding.) Thresholds stay stricter than
  // the guard's (6px depth / 200px²).
  const designOccupied = (x0, y0, x1, y1) => {
    const hit = (r) => {
      const ox = Math.min(r.x + r.w, x1) - Math.max(r.x, x0);
      const oy = Math.min(r.y + r.h, y1) - Math.max(r.y, y0);
      return ox > 0 && oy > 0 && Math.min(ox, oy) >= 6 && ox * oy >= 200;
    };
    try {
      for (const r of collision.guardRects()) if (hit(r)) return true;   // every plate/card/figure
      for (const t of collision.collisionGuard.texts) if (hit(t)) return true;
    } catch { /* guard off — draw */ }
    return false;
  };
  // host probe, design-side (the rail and the host ride the same camera —
  // their design-space relationship is what the viewer sees)
  const hostInLeftBandDesign = () => {
    try {
      for (const r of collision.guardRects()) {
        if (!isHostRect(r)) continue;
        if (r.x < 420 && r.x + r.w > 32 && r.y < 760) return true;
      }
    } catch { /* guard off — draw */ }
    return false;
  };
  const toScreen = (r) => {
    const cam = guardCam();
    return cam && !r.screen
      ? { x: (r.x - 960) * cam.scale + 960 + cam.dx,
          y: (r.y - 540) * cam.scale + 540 + cam.dy,
          w: r.w * cam.scale, h: r.h * cam.scale }
      : r;
  };
  const isHostRect = (r) => {
    const cls = String(r.cls ?? '');
    const id = String(r.id ?? '');
    return cls === 'host' || id.startsWith('hostBody') || id.startsWith('stickman');
  };
  // reading-BLOCK content ids the drawers register as rects — the film's
  // caveat/verdict/terms class registers as content, not text (the '-note'
  // family, gap-verdict, wf-terms, nuance-head); this id contract is the
  // yield list for that class
  const isReadingBlock = (r) => {
    const id = String(r.id ?? '');
    return id.endsWith('-note') || id.endsWith('-verdict') || id.endsWith('-terms')
      || id.startsWith('note') || id.startsWith('caption') || id.startsWith('nuance');
  };
  // PP-YIELD: the pass is a GUEST on every frame — the collision guard only
  // arbitrates host-vs-content, pill, fixed and edge classes, so a pass
  // plate overlapping scene ink would ship unguarded (found on render
  // review: the rail-foot chip sat on statPlate's arithmetic note, then on
  // gapBars' verdict line). Every pass plate probes its own SCREEN-space
  // footprint against the registries (scene texts and reading blocks
  // THROUGH the guard camera) before drawing. Depth ≥6px / area ≥200px² —
  // stricter than the guard's own thresholds: the guest yields first, the
  // host content never does.
  const occupied = (x0, y0, x1, y1, hostsToo) => {
    const hit = (r) => {
      const s = toScreen(r);
      const ox = Math.min(s.x + s.w, x1) - Math.max(s.x, x0);
      const oy = Math.min(s.y + s.h, y1) - Math.max(s.y, y0);
      return ox > 0 && oy > 0 && Math.min(ox, oy) >= 6 && ox * oy >= 200;
    };
    try {
      if (hostsToo) for (const r of collision.guardRects()) if (isHostRect(r) && hit(r)) return true;
      for (const t of collision.collisionGuard.texts) if (hit(t)) return true;
      for (const r of collision.guardRects()) if (isReadingBlock(r) && hit(r)) return true;
    } catch { /* guard off — draw */ }
    return false;
  };

  // ── PP-1: the audit spine tracker ─────────────────────────────────────
  // camera-riding left rail (design x=110, y 320-696); five segments fill
  // by chapter. Riding the camera keeps the rail's gap to the scene's own
  // 150-design card column stable at every drift; bowing out during
  // whip/dive transitions keeps it off the frame edge (the full-gate
  // chunk-4 class) and out of the film's own transition grammar.
  function drawSpine(ctx, chapterIdx, tMs) {
    const x = 110;
    const y0 = 320, segH = 52, gap = 14;
    const n = 5; // the five tests
    const testIdx = Math.max(0, Math.min(n, chapterIdx - 1)); // ch1→0 filled, ch7→5
    if (!camRestingRail()) return;
    // PP-YIELD: the rail column and its foot chip probe the registries
    // before any ink. The chip's footprint needs the tag width, measured
    // here — the chip block re-uses it.
    const tag = CHAPTER_TAG[Math.min(chapterIdx, CHAPTER_TAG.length - 1)];
    ctx.save();
    setFont(ctx, 26, 800, FONT_UI);
    const tagW = ctx.measureText(tag).width;
    ctx.restore();
    const railBottom = y0 + n * segH + (n - 1) * gap + 10;
    const chipY = y0 + n * (segH + gap) + 6;
    if (designOccupied(x - 30, y0 - 16, x + 44, railBottom)) return; // anything registered in the column
    const chipHitsText = designOccupied(x - 30, chipY - 6, x - 24 + tagW + 58, chipY + 46);
    const a = 0.55 + 0.45 * Math.sin(tMs / 2600); // the alive rail breathes
    ctx.save();
    ctx.lineCap = 'round';
    // the rail
    ctx.strokeStyle = rgba(PALETTE.ink, 0.16);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y0 - 10); ctx.lineTo(x, y0 + n * segH + (n - 1) * gap + 10); ctx.stroke();
    for (let i = 0; i < n; i++) {
      const y = y0 + i * (segH + gap);
      const filled = i < testIdx;
      const active = i === testIdx - 1 || (i === 0 && chapterIdx === 0);
      const glow = active ? 0.5 + 0.5 * Math.sin(tMs / 380 + i) : 0;
      // node
      ctx.beginPath();
      ctx.arc(x, y + segH / 2, active ? 9 : 7, 0, Math.PI * 2);
      ctx.fillStyle = filled ? rgba(PALETTE.gold, 0.9)
        : active ? rgba(PALETTE.gold, 0.65 + glow * 0.35)
        : rgba(PALETTE.ink, 0.22);
      ctx.fill();
      if (active) { // the current test's pulse ring
        ctx.beginPath();
        ctx.arc(x, y + segH / 2, 14 + glow * 4, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(PALETTE.gold, 0.35 + glow * 0.3);
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      // segment tick
      ctx.strokeStyle = filled ? rgba(PALETTE.gold, 0.55) : rgba(PALETTE.ink, 0.14);
      ctx.lineWidth = filled ? 4 : 2.5;
      ctx.beginPath(); ctx.moveTo(x + 16, y + segH / 2); ctx.lineTo(x + 34, y + segH / 2); ctx.stroke();
    }
    // the TEST n OF 5 chip at the rail's foot (PP-YIELD: skipped when the
    // chip's own footprint is occupied by registered reading text)
    if (!chipHitsText) {
      setFont(ctx, 26, 800, FONT_UI);
      const tw = ctx.measureText(tag).width;
      ctx.fillStyle = 'rgba(12,22,34,0.72)';
      roundRect(ctx, x - 24, chipY, tw + 52, 40, 20);
      ctx.fill();
      ctx.strokeStyle = rgba(PALETTE.cardBorder, 0.7);
      ctx.lineWidth = 1.2;
      roundRect(ctx, x - 24, chipY, tw + 52, 40, 20);
      ctx.stroke();
      ctx.fillStyle = rgba(PALETTE.goldInk, a);
      ctx.fillText(tag, x + 2, chipY + 26);
    }
    ctx.restore();
    // content registration: the rail rides the camera like every other
    // scene element, so the guard's exact-camera edge rule watches it
    if (collision.collisionGuard?.enabled) collision.registerRect('pp-spine', x - 22, y0 - 10, 58, n * (segH + gap) + 62);
  }

  // ── PP-2: the receipt chip ────────────────────────────────────────────
  function drawReceipt(ctx, g, fact, tMs) {
    const inP = easeOutCubic(clamp01((g.t - 120) / 420));
    if (inP <= 0) return;
    // PP-CHROME: the chip is a rest-camera guest like the rail
    if (!camResting()) return;
    const W = g.W;
    const chipW = 380, chipH = 84;
    const x = W - chipW - 84; // inside the room rail
    const y = 56;
    // PP-YIELD (screen-space): scene reading text or a host body that
    // reaches the chip's corner wins — the receipt is a guest plate
    if (occupied(x - 8, y - 8, x + chipW + 8, y + chipH + 8, true)) return;
    ctx.save();
    // FIXED CHROME (the render-review fix): the chip used to ride the scene's
    // camera transform — the hook-50k reaction push (scale 1.09) threw its
    // right edge past the frame and the chip shipped CLIPPED. Chrome class,
    // like drawScreenSource: identity transform, every frame, never pushed.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = inP;
    ctx.translate((1 - inP) * 40, 0);
    // the glass
    ctx.fillStyle = 'rgba(12,22,34,0.82)';
    roundRect(ctx, x, y, chipW, chipH, 16);
    ctx.fill();
    ctx.strokeStyle = rgba(PALETTE.gold, 0.55);
    ctx.lineWidth = 1.4;
    roundRect(ctx, x, y, chipW, chipH, 16);
    ctx.stroke();
    // the tone spine
    ctx.fillStyle = rgba(PALETTE.gold, 0.85);
    roundRect(ctx, x + 3, y + 10, 5, chipH - 20, 2.5);
    ctx.fill();
    setFont(ctx, 26, 800, FONT_UI);
    ctx.fillStyle = rgba(PALETTE.goldInk, 0.95);
    ctx.fillText('THE RECEIPT', x + 26, y + 30);
    setFont(ctx, 38, 800, FONT_DISPLAY);
    ctx.fillStyle = PALETTE.goldDisplay;
    const shown = fact.fact.length > 18 ? fact.fact.slice(0, 17) + '…' : fact.fact;
    ctx.fillText(shown, x + 26, y + 66);
    // the underline sweep
    const uw = chipW - 52;
    ctx.strokeStyle = rgba(PALETTE.upVivid, 0.9);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 26, y + chipH - 12);
    ctx.lineTo(x + 26 + uw * inP, y + chipH - 12);
    ctx.stroke();
    ctx.restore();
    // fixed furniture: the guard arbitrates content-vs-chip in screen space
    if (collision.collisionGuard?.enabled) collision.registerFixed('pp-receipt', x, y, chipW, chipH);
  }

  // ── PP-3: the statement bloom + PP-4: the hold tick ───────────────────
  function drawBloom(ctx, W, H, tMs) {
    const g2 = ctx.createRadialGradient(W * 0.30, H * 0.86, 40, W * 0.30, H * 0.86, 620);
    const a = 0.10 + 0.03 * Math.sin(tMs / 2400);
    g2.addColorStop(0, rgba(PALETTE.gold, a));
    g2.addColorStop(1, rgba(PALETTE.gold, 0));
    ctx.fillStyle = g2;
    ctx.fillRect(0, H * 0.42, W, H * 0.58);
  }
  function drawHoldTick(ctx, W, H, gt) {
    const period = 4800, DUR = 700;
    const ph = gt % period;
    if (ph > DUR) return;
    const p = ph / DUR;
    const a = Math.sin(p * Math.PI) * 0.12;
    ctx.save();
    ctx.globalAlpha = a;
    const x0 = -200 + p * (W + 400);
    const gr = ctx.createLinearGradient(x0 - 260, H, x0 + 260, H * 0.55);
    gr.addColorStop(0, 'rgba(228,199,140,0)');
    gr.addColorStop(0.5, 'rgba(228,199,140,0.85)');
    gr.addColorStop(1, 'rgba(228,199,140,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(x0 - 300, H);
    ctx.lineTo(x0, H * 0.55);
    ctx.lineTo(x0 + 300, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ── PP-6: THE BREATH (U-6, fix-run 2026-12) ─────────────────────────
  // The motion-contrast beat: on reveal sentences that carry a display
  // number, the room dims 20% for a 1.2s window (attack 150ms, release by
  // 1200ms) while the camera pushes 3% (the director-side pair). The
  // receipt chip and the captions draw AFTER this veil — the number stays
  // lit, the room takes one step back. Pure function of sentenceT —
  // scrub-safe. Benchmark: the review's own U-6 spec ("all other layers
  // dim 20%, camera pushes 3%, only the number lit").
  function drawBreath(ctx, g) {
    if (!g || !g.beat || g.beat.voStyle !== 'reveal') return;
    if (g.sentenceT === undefined || g.sentenceT < 0 || g.sentenceT > 1200) return;
    const text = sentMap.get(String(g.sentenceId));
    if (!text) return;
    const m = text.match(FACT_RE);
    if (!m) return;
    const veil = easeOutCubic(clamp01(g.sentenceT / 150)) * (1 - easeOutCubic(clamp01((g.sentenceT - 900) / 300)));
    if (veil <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = veil * 0.20;
    ctx.fillStyle = 'rgba(6,12,20,1)';
    ctx.fillRect(0, 0, g.W, g.H);
    ctx.restore();
  }

  // ── install: wrap the SCENES registry ─────────────────────────────────
  const orig = {};
  const wrapped = {};
  for (const [name, drawer] of Object.entries(director.SCENES)) {
    orig[name] = drawer;
    wrapped[name] = function premiumWrapped(g) {
      const isStatement = STATEMENT.has(name);
      const chapterIdx = g.chapterIdx ?? 0;
      const out = drawer(g);
      // everything draws AFTER the scene drawer: the scene painters fill
      // their own backgrounds, so anything drawn before them is erased.
      // PP-6 THE BREATH first — the chip and the chrome that follow draw
      // on top of the veil (the number stays lit).
      drawBreath(g.ctx, g);
      // PP-1 spine on everything except plates that own the frame, AND it
      // yields to any host figure registered in the left band (left-seat
      // stagings own that column — the guard's host-vs-pp-spine overlap
      // must be structurally impossible, not budgeted)
      // the left-band host law: a left-seat staging owns that column —
      // checked design-side (both ride the camera) with the drift envelope
      if (!NO_CHIP.has(name) && !(g.s && g.s.opening && g.t < 2600)
        && !hostInLeftBandDesign()) {
        drawSpine(g.ctx, chapterIdx, g.t);
      }
      if (isStatement) {
        drawBloom(g.ctx, g.W, g.H, g.t);
      } else if (!NO_CHIP.has(name) && !NO_TICK.has(name)) {
        drawHoldTick(g.ctx, g.W, g.H, g.t);
      }
      // the receipt draws OVER the scene content (it is the frame's top read)
      if (!NO_CHIP.has(name) && !isStatement) {
        const f = factOf(g);
        const absT = composition.frameContext ? (composition.frameContext().t ?? 0) : 0;
        const cs = chapterStarts ? chapterStarts[chapterIdx] : undefined;
        const labelLive = cs !== undefined && absT < cs + 5200;
        // (hostInChipZone folded into drawReceipt's occupied() probe)
        if (f && !labelLive) drawReceipt(g.ctx, g, f, g.t);
      }
      return out;
    };
    director.SCENES[name] = wrapped[name];
  }
  return { director, orig, wrapped, drawSpine, drawReceipt, factOf, drawBreath };
}
