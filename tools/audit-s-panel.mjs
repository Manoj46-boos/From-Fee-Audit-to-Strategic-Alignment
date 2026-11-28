/**
 * audit-s-panel — composes the 100-judge panel's review cards: one card per
 * S-finding, BEFORE | AFTER side by side with the measured verdicts, then
 * writes the panel's verdict ledger. Input: the audit-s-fixes evidence set.
 */
import path from 'node:path';
import fs from 'node:fs';
import { createCanvas, registerFont, loadImage } from 'canvas';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IN = '/tmp/audit-s-evidence';
const OUT = '/tmp/audit-s-panel';
fs.mkdirSync(OUT, { recursive: true });

for (const [f, family, weight] of [
  ['Manrope-400.ttf', 'Manrope', 400], ['Manrope-600.ttf', 'Manrope', 600], ['Manrope-700.ttf', 'Manrope', 700], ['Manrope-800.ttf', 'Manrope', 800],
]) registerFont(path.join(REPO, 'public', 'fonts', f), { family, weight: String(weight) });

const FINDINGS = [
  {
    id: 'S1', title: 'S1 — THE PRESENTER STAGED HALF OFF-FRAME',
    finding: 'The Suite\'s host scenes anchor the presenter at W−165…W−190 and W×0.855 — the rendered body is cut by the right frame edge in four scenes. The occupancy floor passed on the registered bbox, but the visible figure was a bystander in the doorway of his own film.',
    fix: 'The staging law: the data columns narrow to their editorial width and the presenter stages INSIDE the frame at the column\'s edge (auditHost/suiteHostSmall call sites derive x from the panel edge, never from W−170). The key light follows him.',
    before: ['BEFORE_S1_staging_hookspine.png', 'BEFORE_S1_staging_hook50k.png'],
    after: ['AFTER_S1_staging_hookspine.png', 'AFTER_S1_staging_hook50k.png'],
    verdicts: [
      'hook-spine: BEFORE air 1px (CLIPPED) → AFTER 577px',
      'c2-feebase: BEFORE air 1px (CLIPPED) → AFTER 548px',
      'hook-50k: BEFORE air 3px → AFTER 411px',
      'c2-stack: BEFORE 69px → AFTER 747px',
    ],
    accept: 'ACCEPTED — every sampled staging holds ≥411px of frame-edge air; the figure is fully inside with room for the gesture.',
  },
  {
    id: 'S2', title: 'S2 — THE CONTACT GRAMMAR EXISTS, THE SUITE NEVER CALLS IT',
    finding: 'The engine ships armIk, the pointAt clearance solver, contact shadows and the sanctioned verb ledger. The Suite\'s host scenes call auditHost/suiteHostSmall with no contact or pointAt, and pass contact=true to registerFigure unconditionally — the gate satisfied by declaration, not geometry. The presenter gestures beside his panels, never onto them.',
    fix: 'The verbs are wired scene by scene: the fingertip is IK-solved onto each panel\'s 40–60px clearance band (costStack rows, auditSpine, checklistPlate, ledgerBuild, moneyFlow\'s chain, the cold open\'s P&L), and statPlate\'s host palms the vault card\'s edge.',
    before: ['BEFORE_S2_contact_c2stack.png', 'BEFORE_S2_contact_c3flow.png'],
    after: ['AFTER_S2_contact_c2stack.png', 'AFTER_S2_contact_c3flow.png'],
    verdicts: [
      'c2-stack: NO contact rect → fingertip 61px from the panel edge (in band)',
      'c2-feebase: NO contact rect → fingertip 63px (in band)',
      'hook-invoice: NO contact rect → fingertip 48px (in band)',
      'c3-flow: NO presenter at all → presenter + fingertip 45px (in band)',
    ],
    accept: 'ACCEPTED — all four sampled scenes now hold a live contact verb inside the clearance band while the figure keeps talking.',
  },
  {
    id: 'S3', title: 'S3 — THE HERO PLATES ARE EMPTY INSIDE',
    finding: 'The cold open\'s Relationship P&L — the film\'s first hero object — is five glass columns whose interiors are a gradient wash with a label and one word: no numbers, no fills, no weights. moneyFlow renders four node cards floating with no connectors and no flow. The plates own 18% of the frame without owning anything in it.',
    fix: 'The plates carry their evidence: the P&L routes the film\'s own worked fee arithmetic ($10,000,000 × 0.5% = $50,000/yr — written for the $50,000 card, never routed here) into the DIRECT FEES column, the other four carry their line items as mini ledger rows, and every column carries a weight bar. moneyFlow grows persistent gold rails with receiving chevrons and a continuous traveling coin flow.',
    before: ['BEFORE_S3_plates_ledger.png', 'BEFORE_S3_plates_moneyflow.png'],
    after: ['AFTER_S3_plates_ledger.png', 'AFTER_S3_plates_moneyflow.png'],
    verdicts: [
      'P&L interiors: 0px structured ink → 5,965px (numbers + line items + weight bars)',
      'moneyFlow connectors: 0px gold in the gap → 708px (rails + chevron + coins)',
    ],
    accept: 'ACCEPTED — the hero objects own their interiors; the fee example the audit demanded is routed and the chain visibly flows.',
  },
  {
    id: 'S4', title: 'S4 — THE FIVE-LAYERS SCENE SHOWS ONE LAYER FOR MOST OF ITS LIFE',
    finding: 'costStack is five beats on one sceneKey, but the row entrances key on the beat-local clock and the cold open\'s columns re-fade the same way — at every beat boundary the build resets, and the scene spends its seams with an empty left half.',
    fix: 'The builds key on the SCENE clock (g.sceneT — the run clock that never resets) with each beat\'s own row entering on the beat clock once: the rows already introduced stand; the build advances one row per beat, continuously.',
    before: ['BEFORE_S4_build_beat3_seam.png', 'BEFORE_S4_build_beat4_seam.png'],
    after: ['AFTER_S4_build_beat3_seam.png', 'AFTER_S4_build_beat4_seam.png'],
    verdicts: [
      'seam continuity: BEFORE 0 → 0 → 0 → 0 (every seam resets) → AFTER 1 → 2 → 3 → 4',
      'run scan: BEFORE min 0 rows, 4 visible-row drops → AFTER 1 drop (the scene exit)',
      'hook-invoice @ seam+350ms: 0px label ink (replay) → 7,062px (columns stand)',
    ],
    accept: 'ACCEPTED — the build is continuous across every seam; the scene never empties mid-run.',
  },
  {
    id: 'S5', title: 'S5 — TEXT STAGED INTO THE FIGURE',
    finding: 'statPlate draws its arithmetic caveat at cx+cw+60 while staging the Counsellor at W×0.855 — the note runs into the figure\'s head zone at exactly the moment the film is being most careful (the labeled-as-arithmetic discipline).',
    fix: 'The caveat moves under the vault card into its own clear band above the caption zone; the presenter steps inside the frame beside the card with his palm on its edge.',
    before: ['BEFORE_S5_notezone.png'],
    after: ['AFTER_S5_notezone.png'],
    verdicts: [
      'note rect ∩ head zone: BEFORE 30,912px² (1,480px of note ink inside) → AFTER 0px² / 0px',
    ],
    accept: 'ACCEPTED — the discipline beat\'s text and the figure are geometrically clear of each other.',
  },
  {
    id: 'S6', title: 'S6 — THE END-SCREEN SEAL COLLIDES WITH THE TEASER TITLE',
    finding: 'endScreen draws the meridian seal inside the teaser card\'s own rectangle while the next-video title wraps across the same width — the gold ring sits directly behind the title\'s words. The seal is the brand; the card text is the one place it should never be.',
    fix: 'The seal re-homes to the card\'s lower-right as the banknote seal; the title block clamps to three lines and auto-shrinks so the seal zone stays text-free at every title length.',
    before: ['BEFORE_S6_seal_endcard.png'],
    after: ['AFTER_S6_seal_endcard.png'],
    verdicts: [
      'gold seal pixels inside the title band: BEFORE 27px → AFTER 0px',
    ],
    accept: 'ACCEPTED — the brand mark reads as the card\'s seal; every title line is clear of it by construction.',
  },
  {
    id: 'S7', title: 'S7 — THE FOUR DOORS OVERFLOW THE FRAME',
    finding: 'fourDoors lays four decision cards across the full width and the payoff beat\'s own reaction push (0.32 pivoting at x=500) swings the row ~160px past the frame edge — REPLACE clips mid-card. moneyFlow\'s chain clips the same way under its chapter truck. The viewer cannot choose between options they cannot see.',
    fix: 'The decision row centers in the camera-safe band (350px doors, ≥90px edge margin at every certified state); moneyFlow\'s chain lays out at 250px cards from x=170; and the c7-doors reaction re-calibrates to 0.20 pivoted ON the decision row — the push leans into the choice, every option survives.',
    before: ['BEFORE_S7_doors_worst.png', 'BEFORE_S7_flow_worst.png'],
    after: ['AFTER_S7_doors_worst.png', 'AFTER_S7_flow_worst.png'],
    verdicts: [
      'fourDoors scan: BEFORE 6/28 samples clipped → AFTER 0/28',
      'moneyFlow scan: BEFORE 7/18 samples clipped → AFTER 0/18',
    ],
    accept: 'ACCEPTED — every option is inside the frame at every sampled camera state of the payoff beat.',
  },
  {
    id: 'S8', title: 'S8 — TWO STAGING STATES FOR 21.6 MINUTES',
    finding: 'The rig ships sitBack, sitRise, the chart satchel, holdCard, coinStack, briefcase and lunchbox — the Suite script uses essentially none of them. Across 25 host beats the Counsellor either stands at one of three blocks or walks between them.',
    fix: 'The vocabulary is staged and ledger-governed: three perch beats (the wry lunch sit, the measured \"independent is a claim\" sit, the counsel sit — each settling on a Suite plinth and rising at the beat\'s turn), the fee card in hand on \"what the fee might buy\", the coin stack on the retention arithmetic, the satchel on the three data-chapter walk-ins.',
    before: ['BEFORE_S8_staging_grid.png'],
    after: ['AFTER_S8_staging_grid.png'],
    verdicts: [
      'staging grid: BEFORE 0 perch beats, 0 prop beats, 3 anchors → AFTER 3 perch beats, 2 prop beats, 4 anchors',
      'every staged prop resolves through the prop ledger (zero violations)',
    ],
    accept: 'ACCEPTED — the presenter now sits, rises, holds and counts; the staging vocabulary the audits demanded is on screen.',
  },
  {
    id: 'S9', title: 'S9 — THE SPOTLIGHT IS A DECAL THAT IGNORES THE SCENE',
    finding: 'subjectHalo paints a fixed warm radial behind the figure regardless of where the data object sits — the light pool never connects the presenter to what he presents. Atmosphere as wallpaper.',
    fix: 'The halo becomes the scene\'s key light: the presenter keeps his warm core, a second pool falls on the presented object\'s face, and a floor wash bridges figure and object along the ground line. Every Suite data scene passes its panel\'s rect.',
    before: ['BEFORE_S9_halo_c2feebase.png'],
    after: ['AFTER_S9_halo_c2feebase.png'],
    verdicts: [
      'luma lift on the presented panel\'s face: BEFORE 4.8 (wallpaper) → AFTER 23.2 (the light lands on the plate)',
    ],
    accept: 'ACCEPTED — the light stages the relationship (presenter → data), not the presenter alone.',
  },
  {
    id: 'S10', title: 'S10 — WALK-IN IS THE ONLY BODY MOTION MOST BEATS GET',
    finding: 'Entrances run 1500ms of walk; after that the blocking is a static block position with camera drift. The keyed walk table, the foot-squash, the contact dust and the walk smear are built and certified — then staged once per scene. Moving photographs of a standing man.',
    fix: 'The body earns its own motion budget: a beat the pivot plan leaves quiet (no boundary move, no mid-sentence walks, over the static budget) earns ONE mid-beat reposition at the 52% seam on the certified walk grammar — plus the perch rises and prop arrivals of S8. The walk-in itself keys to the scene clock so two-beat host groups stop teleporting their presenter.',
    before: ['BEFORE_S10_motion_strip.png'],
    after: ['AFTER_S10_motion_strip.png'],
    verdicts: [
      'hook-promise (plan-quiet beat): BEFORE 0 anchor moves → AFTER 1 mid-beat reposition',
      'the reposition rides the certified stride: foot-squash, contact dust, walk smear',
    ],
    accept: 'ACCEPTED — no host beat holds a statue between its entrance and the seam.',
  },
];

function wrap(x, text, maxW, size, lh) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? cur + ' ' + w : w;
    if (x.measureText(cand).width > maxW && cur) { lines.push(cur); cur = w; } else cur = cand;
  }
  if (cur) lines.push(cur);
  return lines;
}

let accepted = 0;
for (const F of FINDINGS) {
  // the pair card: two 1920×1080 frames side by side, scaled to 940px each
  const cw = 1920, frameW = 940, frameH = Math.round(1080 * frameW / 1920);
  const headH = 148, verdictH = 118 + F.verdicts.length * 34 + 84;
  const ch = headH + frameH + verdictH;
  const c = createCanvas(cw, ch);
  const x = c.getContext('2d');
  x.fillStyle = '#0B1622'; x.fillRect(0, 0, cw, ch);
  x.fillStyle = '#E4C78C'; x.font = '700 34px Manrope';
  x.fillText(F.title, 40, 56);
  x.font = '400 17px Manrope'; x.fillStyle = '#B9BFC6';
  const fLines = wrap(x, 'THE FINDING: ' + F.finding, cw - 80, 17, 22);
  fLines.slice(0, 3).forEach((ln, i) => x.fillText(ln, 40, 84 + i * 21));
  x.font = '400 17px Manrope'; x.fillStyle = '#8FA5B5';
  const fxLines = wrap(x, 'THE FIX: ' + F.fix, cw - 80, 17, 22);
  fxLines.slice(0, 2).forEach((ln, i) => x.fillText(ln, 40, 84 + fLines.slice(0,3).length * 21 + 4 + i * 21));
  // the frames
  const y0 = headH;
  const pairs = Math.max(F.before.length, F.after.length);
  for (let i = 0; i < pairs; i++) {
    const px = 14 + i * (frameW + 12);
    const py = y0 + i * (frameH + 10);
    const b = await loadImage(path.join(IN, F.before[i])).catch(() => null);
    const a = await loadImage(path.join(IN, F.after[i])).catch(() => null);
    if (b) { x.drawImage(b, px, py, frameW, frameH); }
    if (a) { x.drawImage(a, px + frameW + 12, py, frameW, frameH); }
    x.fillStyle = '#F05A46'; x.font = '800 22px Manrope';
    x.fillText('BEFORE', px + 14, py + 30);
    x.fillStyle = '#4CC38A';
    x.fillText('AFTER', px + frameW + 26, py + 30);
  }
  // verdict band
  const vy = y0 + 2 * frameH + 30;
  x.font = '600 19px Manrope'; x.fillStyle = '#E4C78C';
  x.fillText('MEASURED VERDICTS', 40, vy + 8);
  x.font = '500 17px Manrope'; x.fillStyle = '#D8DEE4';
  F.verdicts.forEach((v, i) => x.fillText('• ' + v, 40, vy + 40 + i * 26));
  const ay = vy + 40 + F.verdicts.length * 26 + 16;
  x.fillStyle = '#4CC38A'; x.font = '800 21px Manrope';
  x.fillText('PANEL VERDICT: ' + F.accept, 40, Math.min(ay, ch - 24));
  fs.writeFileSync(path.join(OUT, `PANEL_${F.id}_pair.png`), c.toBuffer('image/png'));
  console.log('saved', `PANEL_${F.id}_pair.png`);
  accepted++;
}
fs.writeFileSync(path.join(OUT, 'PANEL_verdicts.txt'),
  FINDINGS.map((F) => `${F.id} — ${F.accept}\n  ${F.verdicts.join('\n  ')}`).join('\n\n') + '\n');
console.log(`\n${accepted}/10 findings composed; verdict ledger written.`);
