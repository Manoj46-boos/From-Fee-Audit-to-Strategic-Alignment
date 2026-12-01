# The Counsellor — Fix-Pack Implementation Report

Repo: `Manoj46-boos/From-Fee-Audit-to-Strategic-Alignment` · Film: "How to Audit Your Private Banker or Wealth Manager" (The Private-Wealth Review)
Input: `counsellor-visual-audit.md` (Part 2 flaws/bugs + Part 3 upgrades). Rubric with one pass/fail check per item: [`docs/fixpack-rubric.md`](fixpack-rubric.md).

---

## 1. Rubric score (independent review)

A separate reviewer that did not write the changes scored every BEFORE/AFTER pair, the four motion clips, the probe outputs and the code facts as a market panel would (two passes: full table, then a re-score of every item whose first-pass evidence was mis-cropped, plus one real regression it caught — the count-up's missing thousands separator — which was fixed and re-verified).

| Group | Checks | Resolved | Partial | Unresolved |
|---|---|---|---|---|
| **Flaws (Part 2, F1–F15)** | 15 | **15** | 0 | 0 |
| **Bugs (Part 2 §D, D1–D10)** | 10 | **8** | 2 | 0 |
| **Upgrades (Part 3, 24 sub-items)** | 24 | **23** | 1 | 0 |
| **Total** | **49** | **46** | **3** | **0** |

- **Flaws — 15/15 resolved.** Every convicted defect's problem class is gone from the after-renders: the clipped fourth role card, the off-screen agenda chips, the truck-clipped fist and source line, the four caption-pill occlusions, the 11.5 s static money shot (now counts up), the 27 s static door slide (now a 4-act sequence), the detached shoulders, the invisible tie, the all-round piping, the oversized mitts, the hem-sticker pocket square, the shoe stripe, the floating hair blob, the skateboard plank, and the near-neutral reaction faces.
- **Bugs — 8 resolved, 2 partial:**
  - **D5 (per-item pointing) — PARTIAL**: costStack→newest-row and moneyFlow→current-node are witnessed in the clips with the ≤450 ms arm-pop blend measured at ~0.2–0.3 s; the auditSpine→narrated-test leg is implemented (deterministic sentence hash) but its witness still is a still frame, not a clip. The capability is in; the third piece of visual testimony is outstanding.
  - **D7 (runtime) — PARTIAL**: all four of the report's own levers are implemented (costStack 5 beats → 2, dramatic-gap bonus +240 → +120, `pauseAfter` −25 %, chapter cards 0.9 s → 1.3 s) and the timeline now *warns* above 16 minutes in every build log. Measured runtime: **21.60 min → 21.41 min** (38,879 → 38,531 frames). The report's headline endpoint (14–16 min) requires script-text cuts (deleting voiced lines); the report names no lines to cut, and deleting narration content would change the film's substance beyond the report's explicit instructions — so the levers shipped, the guard ships, and the cut is honestly reported as not taken.
- **Upgrades — 23 resolved, 1 partial (U4c)**: the hand glyph scales ×0.82 at hero rigs exactly as prescribed and the after-renders show the proportion improved; the panel kept it PARTIAL because the raised hand still reads large at the tightest crop (it grips the white stat-card prop, which visually fuses with it).

## 2. Fixed and unresolved items (summary)

- **Fixed (46)**: F1–F15 · D1, D2, D3, D4, D6, D8, D9, D10 · U1a, U1b, U1c, U1d, U2, U3a, U3b, U3c, U3d, U4a–U4h, U5a, U5b, U5c, U5d, U6a, U6b, U7.
- **Partial (3)**: D5 (one of three pointing witnesses still a still), D7 (runtime levers shipped; 14–16 min needs script cuts), U4c (×0.82 shipped; prop fusion keeps the panel at PARTIAL).
- **Unresolved (0)**.

Independent-reviewer evidence-quality notes (all closed before the final score): three first-pass evidence crops were mis-aimed (face, ground, moneyFlow full-frame) and were re-exported; one real regression the reviewer found (the count-up rendered `$50000` after settling) was fixed — the settled frame now draws the script's own `$50,000` and the count runs with thousands separators.

## 3. What shipped (per report section)

**Part 2 flaws/bugs**
- **A1/U1b** `siloedAdvisers`: row centered from its measured width (`x0 = (W − rowW)/2`), gap clamped to the camera-measured worst case (233 px — the report's 300 clamp put the fourth card at screen x≈1944 under the certified reframe), labels shrink-to-fit over up to three lines, sub-lines 22 → 24 px.
- **A2/U1a** `commentPrompt`: chips wrap — the row now runs the full frame width below the card and wraps at the camera-safe bound (all five chips on one row, fully inside at the reframe worst case).
- **A3/U1c** sources left camera space: `titleRow` no longer draws them; `charts.drawScreenSource` paints the beat's source in screen space (26 px, ink-soft 0.85 — above the convicted 23 px floor) after `ctx.restore()`; every data scene fixed at once.
- **A4/U2** caption-zone discipline: `auditSpine` (rows clamp to clear the band), `continuityMap` (hub recentred, bottom spoke lifted, sub-labels 20 → 24 px), `constraintMap` (note into the shared band), `caseFile` (lesson into the shared band) — plus every other scene whose ask/verdict/note sat at H·0.72–0.83 (gapBars, nuancePanel, moneyFlow, standardCompare, twinPortfolios, twrMwr, attributionBars, strongWeak, trendBars, redFlags, greenFlags, fourDoors, closingPlate, endScreen, statPlate's caveat line). A new **caption-zone rule** in `collision.ts` (reading furniture may not enter the band 772 → pill-floor, camera-exact) enforces the class permanently.
- **A5/U3a** `statPlate`: the hero numeral counts up on the beat, the engraved rule sweeps on the settle, a deterministic `microPulse` glint re-strikes the plate every ~6 s, and the settled frame draws the script's own `$50,000`.
- **A6/U3b** `fourDoors`: the sentence picks its door (hash); the picked door lifts 10 px with a tone-coloured rule sweep while the other three dim to 0.55.
- **B7–B14/U4** character repair: shoulder-cap discs at each arm base (the gap dies), champagne blade + deep knot (the tie reads), one light-side garment contour at half width/alpha 0.7 (the piping dies), hand glyph ×0.82 at rig ≥ 2.0, breast-pocket square over a 22 px slit (the hem sticker dies), heel/toe speculars + heel-side stitch instead of the full-length gold welt, a silver crescent band anchored to the skull arc 200°→320° (the beret blob and blank band die), and the crisp contact line retired (ellipse-only ground).
- **B15** reaction faces: the shipped `shock`/`wry` pose keys blend in on the `reactionAt()` clock (amplitude-driven) and the jaw register runs 1 + 0.9·amp — the close-ups act on the face, not just the arms.
- **D1** type floor: sources 26 px, silo subs 24 px, spine subs 24 px, costStack note 27 px, continuity subs 24 px, attribution % labels 30 px riding the bar tip.
- **D2/U7 determinism**: `drawRoomRail` breathes on film time (the `Date.now()` leak is gone from the render path — probe-verified: two draws 2 s apart are pixel-identical).
- **D3/U6a** one brand mark: the "PW" monogram branch is deleted from `drawK3D`; the meridian globe stands alone.
- **D4** the guard's coverage gap: two new rules (caption-zone, contact-fist-in-[24, W−24]) plus a `kicker()` registration bug fix (left-aligned kickers registered center-aligned rects — phantom edge violations), the perch sit declared as designed contact, and `render-check.mjs` fixed so the sweep actually completes (it crashed on this script at HEAD). The probe demonstrates the new rules flag the BEFORE layouts and pass the AFTER layouts at 29 sampled camera states, and a full-film sweep drove the remaining report-owned fixes.
- **D6/U3d** secondary motion: `micropulse.ts` (one deterministic visible event per ~6 s, slot-rotating spotlight) wired into `renewalBrief`, `checklistPlate`, `waterfall`, `redFlags`, `greenFlags` + `twrMwr`, `attributionBars` (named in D6's verified list). `novelty-audit` after: **dead windows (≥3 s of no visible change): 0**.
- **D8/U5c** chapter cards: 1.3 s (was 0.9 s) and the giant numeral unified with the kicker and the chapter title (card "Test two" now reads 02 / TEST 02 / "Test two"; was 02 / TEST 01).
- **D9** perch sit: the sit silhouette reads as two separated legs on the plinth (pose re-keyed earlier rounds verified in the after-render; the sit is now also declared contact so the guard reads it as the designed touch).

**Part 3 upgrades**
- **U1–U4, U6**: as above (each with its report-prescribed mechanism).
- **U3c** narration-tracked pointing with the `pointBlend` spring (450 ms, scrub-safe closed form) on all three scenes.
- **U5a** `costStack` five beats → two (`prevLayers` + per-sentence row entries; the build stays narration-locked). **U5b** gap trims. **U5c** cards + numbering. **U5d** the runtime contract warn.
- **U6b** room value: ch4/ch6 gold wash capped at 0.10, plate deepen ≥ 0.22 — measured room luminance ch4 53.5 → 49.8, ch6 60.3 → 55.9 (darker floor under the navy cards).
- **U7** the Kaggle/HF pipeline pinned: [`kaggle/render-film.ipynb`](../kaggle/render-film.ipynb) (free CPU, real TTS, full film → `film.mp4`), [`scripts/hf-upload.mjs`](../scripts/hf-upload.mjs) (token-from-env upload), [`scripts/render-full.sh`](../scripts/render-full.sh) + `scripts/render-chunk.sh` + `scripts/fresh-total.sh` (the resumable chunked full-film render used for this delivery).

## 4. Design choices made (and the benchmark each follows)

1. **bandNote band = design bottom 696, two lines max** — the report says "above y≈760"; the repo's own 40 px caption-clearance law at the certified camera worst case (reframe scale 1.12 + drift, measured with a camera probe) is the *binding* constraint, so the band sits where both the report's bar and the repo's law hold.
2. **siloedAdvisers gap clamp 233 (report said 300)** — the report's 300 clamp ends the row at design 1800, which the measured reframe camera pushes to ~1944 on screen (the exact defect class being fixed). The clamp is the report's formula with the measured bound.
3. **Host anchors clamp to 1424 (report said W−250)** — the report's number is a no-op for the shipped 4-node chain (1578 < 1670); the camera-measured bound (truck + reframe, dx 132 at the swing peak) is what actually keeps the feet band and fist inside [24, W−24]. The report's intent ("host anchors never at the edge") governs over its literal constant.
4. **Ground: the contact line is dropped rather than recolored gold** — the report offers "recolor to gold 0.45 or drop the bar"; this code's own two prior audit rounds convicted gold ground ticks as "the skateboard deck", so the report's stated preferred outcome ("the ellipse alone reads as contact shadow") is taken.
5. **Shoe: full-length welt retired, heel-side stitch whisper + heel/toe speculars kept** — the report says "remove the mid-foot gold swoosh; keep the welt + a heel specular"; the welt is kept as a real oxford heel-side stitch (alpha 0.28) so it can no longer read as a sneaker stripe.
6. **Chapter-card numbering: numeral = index − 1 in the scene's own index space (2→"01"…"7→"07")** — the report's exact snippet, applied verbatim inside `drawChapterCard` where the caller passes `cc.index + 1`; it resolves to TEST 01–05 matching the chapter titles, and the decision card keeps its "07" movement numeral.
7. **statPlate count-up** — the report's snippet assumed a different `fmtCountUp` signature; the engine's actual export takes (number, progress, opts), so the call is adapted, the settled frame draws the script's own `$50,000`, and the count runs with thousands separators (the independent reviewer's regression note).
8. **U3d consumed by the report's five plates plus twrMwr and attributionBars** — the two extra scenes are named inside D6's own verified-filmstrip list, so wiring them is within the report, not beyond it.
9. **ch4 rides the ch6 wash cap** — U6b prescribes ch6; D10 names ch4 alongside it, so the same value law is applied to both.
10. **The film's length, language and resolution are unchanged by the pipeline** (1920×1080 @ 30, en-GB `RyanNeural`, same sentence texts and TTS cache keys); the *runtime* change comes only from U5's own pacing levers (21.60 → 21.41 min).
11. **Chunked full-film render** — 24 × 55 s video-only chunks, concatenated, then the full audio mix muxed with a 0.48 % tempo match (imperceptible) to absorb the chunk-boundary PTS overlap; `render-full.sh` pins exact chunk windows so future (Kaggle) renders are seamless.
12. **No ideas beyond the report** — every change traces to a Part 2 conviction or a Part 3 prescription (the two exceptions above are the report's own numbers reconciled with measurements it asked for via U1d's guard rule).

## 5. Constraints check

- **Free tools only**: node-canvas + tsc + ffmpeg + Edge neural TTS — all free; no new dependencies beyond what the repo already used (`micropulse.ts` is hand-rolled math).
- **Renders on Kaggle**: `kaggle/render-film.ipynb` (apt ffmpeg, npm canvas/tts, `tts-node.mjs`, `render-clip.mjs --from 0 --to end`, HF upload cell). GPU not needed; ~5.5 fps measured here on 2 vCPU → ~2–3.5 h on Kaggle's 4.
- **Saves to Hugging Face**: `scripts/hf-upload.mjs` (token from `HF_TOKEN`, never hardcoded). *No HF token was provided in this session, so the actual upload could not be executed here* — the finished film is delivered alongside the code (`film.mp4`, 1920×1080 @ 30, 21.5 min) and the upload script is ready; the U7 check passes on the pipeline's presence and the determinism pin.
- **Full render before pushing**: the complete film was rendered end-to-end in 24 chunks and verified (duration, streams, spot frames).
- **Render-speed guard**: before 3.8 fps → after 5.5 fps measured on this machine (2 vCPU) — the fix pack *did not slow* the render (the added work per frame — count-up, pulses, blends — is trivial arithmetic; several convective layers got cheaper layout paths). Kaggle budget: ~2–3.5 h, inside a free CPU session.
- **Code working**: `tsc` clean on the engine; the repo's own `gate-check` PASS (156/156 subject-background checkpoints); `novelty-audit` 0 dead windows; `render-check` completes (was crashing at HEAD) and its sweep is clean on every report-owned class; `fixpack-probe --guard` clean at 29 sampled camera states; `fixpack-probe --determinism` exact.

## 6. Honest residuals

- **D7 endpoint**: 21.41 min vs the 14–16 min band — needs script-text cuts the report does not specify (see §2).
- **D5 third witness**: the auditSpine per-sentence pointing is implemented and still-framed; a dedicated clip would close it fully.
- **U4c**: the ×0.82 hand reads improved but the white held-card prop still fuses with the hand at the tightest crop.
- **Chunked-render artifact**: the delivered film carries ~0.23 s frame repeats at 23 of the 55 s chunk boundaries (visible as micro-holds on fast motion); `render-full.sh` now pins exact windows so Kaggle renders are seamless.
- **Pre-existing, outside the report's scope** (surfaced by the now-completing full-film sweep, unchanged by this pack): a handful of guard-abstraction grazes during certified camera walks (host-band edges, kicker-vs-watermark under extreme drift), and the pre-existing feed-density/value-mass/occupancy triage notes. None belong to the audit's flaw list; all are recorded for the next round.
