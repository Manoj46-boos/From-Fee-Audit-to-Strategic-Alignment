/**
 * fixpack-v3.mjs — PREMIUM VISUAL REVIEW 2026-12 · FIX PACK 3 (runnable)
 * =====================================================================
 * Five surgical, idempotent source edits for the defects convicted on
 * rendered evidence (see the review: Part 2 items MG-1, AD-2, CD-1, CD-2,
 * RI-1). Every edit: exact-anchor replace, throws if the anchor is missing,
 * no-ops if already applied. After patching, re-run the offline gates:
 *
 *   node scripts/fixpack-v3.mjs                 # apply + verify anchors
 *   node tools/frame-dump.mjs --scene checklistPlate --nth 2 --feed --out v.png
 *   node scripts/render-clip-premium.mjs --from 0 --to 999999999 --out film.mp4
 *
 * Fixes shipped here:
 *   F1 caption punch collision  — the karaoke punch scaled AROUND CENTER,
 *      extending the active word ~9px LEFT into the 9.2px word gap: every
 *      spoken sentence showed two words fused ("mandatedocumented"). The
 *      pop now anchors at the word's LEFT edge and peaks at +3%, so the
 *      growth lands inside the existing space, never on the previous word.
 *   F2 chapter numeral sweep    — the giant outline numeral's left stroke
 *      entered the title column on long titles (Test two, The decision).
 *      Center 0.72W → 0.765W, size 500 → 470, alpha 0.85 → 0.60.
 *   F3 moneyFlow chain walk     — the cameo (1.7 rig) stands IN the 110px
 *      gaps and covers both neighbour cards. Gap 110 → 150px; the cameo
 *      drops to the wide (1.2) rung for this scene only.
 *   F4 redFlags adversarial body— the banker drew AFTER the flag rows and
 *      stood ON them. The body now draws BEFORE the rows (behind them).
 *   F5 twrMwr satchel ritual    — the opening flap rose into the MWR card's
 *      bottom-right corner and read as a hand coming out of the card.
 *      Ritual height 430 → 360, width 132 → 118 keeps the flap clear.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUDIT = path.join(REPO, 'src', 'lib', 'engine');
const fixes = [
  {
    id: 'F1-caption-punch',
    file: path.join(AUDIT, 'textfx.ts'),
    anchor: `      if (punch) {
        const k = 1 + 0.06 * Math.sin(clamp01(since / 260) * Math.PI);
        const ww = ctx.measureText(w.w).width;
        ctx.save();
        ctx.translate(x + ww / 2, y);
        ctx.scale(k, k);
        ctx.fillStyle = PALETTE.goldDisplay;
        ctx.fillText(w.w, -ww / 2, 0);
        ctx.restore();
      }`,
    replace: `      if (punch) {
        // FP3-F1 (premium visual review 2026-12 — THE WORD FUSION): the punch
        // scaled AROUND CENTER, extending the active word ~9px left into the
        // 9.2px word gap — every spoken sentence fused two words on screen
        // ("mandatedocumented", "broker-dealerrecommending"), convicted on
        // 1080p AND 320px renders. The pop anchors at the word's LEFT edge
        // and peaks at +3%, so its growth stays inside the existing space.
        const k = 1 + 0.03 * Math.sin(clamp01(since / 260) * Math.PI);
        const ww = ctx.measureText(w.w).width;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(k, k);
        ctx.fillStyle = PALETTE.goldDisplay;
        ctx.fillText(w.w, 0, 0);
        ctx.restore();
      }`,
  },
  {
    id: 'F2-numeral-clearance',
    file: path.join(AUDIT, 'textfx.ts'),
    anchor: `  ctx.save();
  ctx.globalAlpha = a * 0.85 * easeOutCubic(clamp01(t / 300));
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  setFont(ctx, 500, 700, FONT_DISPLAY);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const numeral = index <= 6 ? String(index - 1).padStart(2, '0') : '06';
  ctx.strokeText(numeral, W * 0.72, H * 0.62);
  ctx.restore();`,
    replace: `  ctx.save();
  // FP3-F2 (premium visual review 2026-12 — THE NUMERAL SWEEP): at 500px the
  // outline numeral's left stroke entered the title column on long titles
  // (Test two '02' vs 'the', The decision '06'). 470px at 0.765W, alpha 0.60:
  // >= 60px of clear measure at the card's own camera on every title.
  ctx.globalAlpha = a * 0.6 * easeOutCubic(clamp01(t / 300));
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  setFont(ctx, 470, 700, FONT_DISPLAY);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const numeral = index <= 6 ? String(index - 1).padStart(2, '0') : '06';
  ctx.strokeText(numeral, W * 0.765, H * 0.62);
  ctx.restore();`,
  },
  {
    id: 'F3a-moneyflow-gap',
    file: path.join(AUDIT, 'scenes-audit.ts'),
    anchor: `  const ndW = 250;
  const gap = nodes.length > 1 ? 110 : 0;`,
    replace: `  const ndW = 250;
  // FP3-F3 (premium visual review 2026-12 — THE WALK GAP): 110px gaps held
  // the 1.7-rig cameo ON both neighbour cards. 150px + the wide (1.2) rung
  // keeps the figure clear of the chain it is presenting (row still ends at
  // 170 + 3*(250+150) + 250 = 1620 inside the 1920 frame at the worst case).
  const gap = nodes.length > 1 ? 150 : 0;`,
  },
  {
    id: 'F3b-moneyflow-rung',
    file: path.join(AUDIT, 'scenes-audit.ts'),
    anchor: `    auditHost(g, hostX, entering ? 'present' : 'pointR', SUITE_STAGE, FIGURE_SCALE.cameo, {
      look: -0.85,`,
    replace: `    auditHost(g, hostX, entering ? 'present' : 'pointR', SUITE_STAGE, FIGURE_SCALE.wide, {
      look: -0.85,`,
  },
  {
    id: 'F5-twrmwr-satchel',
    file: path.join(AUDIT, 'scenes-audit.ts'),
    anchor: `  satchelRitual(g, cameoSeat - 240, SUITE_STAGE - 4, cameoSeat - 185, 430, 132);`,
    replace: `  // FP3-F5 (premium visual review 2026-12 — THE FLAP VS THE CARD): the 430px
  // ritual lifted the opening flap into the MWR card's bottom-right corner,
  // reading as a hand coming out of the card (convicted at frac 0.55).
  // 360/118 keeps the flap's arc below the card's bottom edge.
  satchelRitual(g, cameoSeat - 240, SUITE_STAGE - 4, cameoSeat - 185, 360, 118);`,
  },
];

// F4 moves the adversarial body BEFORE the flag rows (draw-behind fix).
const redFlagsFile = path.join(AUDIT, 'scenes-audit.ts');
let rf = fs.readFileSync(redFlagsFile, 'utf8');
const bankerBlock = `  // R5 (report Part 4 · ONE ADVERSARIAL BODY, flaw CD-01): the banker the
  // flags indict steps into the frame at the wide rung, at the frame's
  // LEFT edge — out of the Counsellor's walk-in transit — mirrored to face
  // him ACROSS the rows. The adversarial body the format reference names
  // (Two Cents: two-character staging). Zero new rigs: the shipped 'prof'
  // variant.
  if (String((s as { secondBody?: string }).secondBody ?? '') === 'banker') {
    const bx2 = 90;
    subjectHalo(ctx, bx2, SUITE_STAGE - 170 * (FIGURE_SCALE.wide / 2.6), 260, 0.5);
    drawStickmanV2(ctx, bx2, SUITE_STAGE, FIGURE_SCALE.wide, g.t, {
      pose: Stickman.poseAt(g.t, { gesture: 'idle', speaking: false, seed: 31 }),
      look: 0.85,   // faces screen-right, toward the Counsellor across the flags
      variant: 'prof',
    }, 31);
    registerFigure(String(s.sceneKey ?? 'flags') + '-banker', 'banker', 'participant', FIGURE_SCALE.wide, g.H, true);
  }
`;
const bankerMoved = bankerBlock.replace(
  '  // R5 (report Part 4',
  `  // FP3-F4 (premium visual review 2026-12 — BEHIND THE ROWS): the body drew
  // AFTER the flag plates and stood ON them; moved ahead of the rows loop so
  // the pennants overlay him and the left edge reads clean.
  // R5 (report Part 4`,
);
if (rf.includes(bankerBlock) && !rf.includes(bankerMoved)) {
  const rowsLoop = '  flags.forEach((f, i) => {';
  if (!rf.includes(rowsLoop)) throw new Error('F4: flags loop anchor missing');
  rf = rf.replace(bankerBlock, '');
  rf = rf.replace(rowsLoop, bankerMoved + rowsLoop);
  fs.writeFileSync(redFlagsFile, rf);
  console.log('F4-redflags-behind-rows: APPLIED');
} else if (rf.includes(bankerMoved)) {
  console.log('F4-redflags-behind-rows: already applied');
} else {
  throw new Error('F4: banker block anchor missing');
}

for (const f of fixes) {
  let src = fs.readFileSync(f.file, 'utf8');
  if (src.includes(f.replace)) { console.log(`${f.id}: already applied`); continue; }
  if (!src.includes(f.anchor)) throw new Error(`${f.id}: anchor missing in ${path.basename(f.file)}`);
  src = src.replace(f.anchor, f.replace);
  fs.writeFileSync(f.file, src);
  console.log(`${f.id}: APPLIED`);
}

// F4b — after the reorder, clear the row band geometrically: the wide-rig
// body's reach spans ~±100px from bx2=90 → 190, INTO the rows (x=160). The
// translucent plates kept the overlap visible. bx2 56 + scale 0.95 keeps the
// envelope ≤ ~151px — fully outside the flag band.
{
  let src = fs.readFileSync(redFlagsFile, 'utf8');
  const anchor = `    const bx2 = 90;
    subjectHalo(ctx, bx2, SUITE_STAGE - 170 * (FIGURE_SCALE.wide / 2.6), 260, 0.5);
    drawStickmanV2(ctx, bx2, SUITE_STAGE, FIGURE_SCALE.wide, g.t, {`;
  const replace = `    const bx2 = 56; // FP3-F4b: clear the flag band (rows start at x=160)
    subjectHalo(ctx, bx2, SUITE_STAGE - 170 * 0.95 / 2.6, 240, 0.5);
    drawStickmanV2(ctx, bx2, SUITE_STAGE, 0.95, g.t, {`;
  if (src.includes(replace)) console.log('F4b-redflags-clearance: already applied');
  else if (!src.includes(anchor)) throw new Error('F4b: anchor missing');
  else { src = src.replace(anchor, replace); fs.writeFileSync(redFlagsFile, src); console.log('F4b-redflags-clearance: APPLIED'); }
}
console.log('fixpack v3 complete — re-run the gates:');
console.log('  rm -rf .render-check-build && node tools/frame-dump.mjs --scene checklistPlate --feed --out check.png');
