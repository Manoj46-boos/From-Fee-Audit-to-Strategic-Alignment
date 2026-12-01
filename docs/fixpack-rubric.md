# The Counsellor — Fix-Pack Rubric (Part 2 flaws + Part 3 upgrades)

One pass/fail check per flaw (F), per bug (D) and per upgrade sub-item (U), scored on
BEFORE/AFTER pairs rendered from the compiled engine at identical scene + timestamp.
"A flaw passes when the problem no longer appears in the after-render. An upgrade
passes when the after-render shows the new capability working."

## Flaws (Part 2, A1–6 / B7–15)

| ID | Check (pass =) | Evidence pair |
|---|---|---|
| F1 | `siloedAdvisers`: all four role cards fully inside the frame at rest and at the sampled camera states; the word "MANAGER" renders | BEFORE/AFTER_F1_siloedAdvisers |
| F2 | `commentPrompt`: all five agenda chips fully inside the frame | BEFORE/AFTER_F2_commentPrompt |
| F3 | `moneyFlow`: raised pointing fist and the source line fully inside [24, W−24] at every sampled camera state | BEFORE/AFTER_F3_moneyFlow |
| F4 | caption pill plates no scene content on `auditSpine` / `caseFile` / `constraintMap` / `continuityMap` | BEFORE/AFTER_F4_<scene> |
| F5 | `statPlate`: hero numeral counts up, underline sweeps, and ≥1 visible micro-event lands inside the 11.5 s hold | BEFORE/AFTER_F5_statPlate (+clip) |
| F6 | `fourDoors`: the narrated door lifts/lights with the other three dimming — a 4-act sequence, not a still page | BEFORE/AFTER_F6_fourDoors (+clip) |
| F7 | hero host: sleeve base joins the shoulder line (no gap); the near arm reads against the jacket | BEFORE/AFTER_F7_hostHero |
| F8 | champagne tie blade visible against the jacket at hero scale | BEFORE/AFTER_F8_tie |
| F9 | no all-round ivory piping on jacket/trousers; one key-side hairline only | BEFORE/AFTER_F9_contour |
| F10 | hand glyph at rig ≥ 2.0 scaled ~0.82× — proportional to the head | BEFORE/AFTER_F10_hand |
| F11 | pocket square sits at the breast over a pocket slit, not as a hem sticker | BEFORE/AFTER_F11_pocket |
| F12 | no full-length gold stripe on the shoe; heel/toe specular only | BEFORE/AFTER_F12_shoe |
| F13 | hair crest hugs the skull arc in silver — no floating beret blob, no blank band | BEFORE/AFTER_F13_hair |
| F14 | no detached dark plank under the host; ellipse-only contact shadow | BEFORE/AFTER_F14_ground |
| F15 | reaction close-up face visibly engages the shock/wry keys (brow/jaw), not a neutral read | BEFORE/AFTER_F15_reaction |

## Bugs (Part 2 §D, systemic)

| ID | Check (pass =) | Evidence pair |
|---|---|---|
| D1 | no sub-floor reading text: source lines ≥ 26 px screen-space; `siloedAdvisers` subs, `costStack` note, `attributionBars` labels raised to ≥ 24 px equivalents | BEFORE/AFTER_D1_<scene> |
| D2 | render path contains zero `Date.now()`; two renders of the same frame seconds apart are pixel-identical | determinism probe output |
| D3 | one brand mark: the "PW" monogram no longer renders anywhere; the meridian globe alone | BEFORE/AFTER_D3_commentPrompt |
| D4 | the guard covers scene-drawn camera-space text/rows and contact hands: new rules demonstrably flag the BEFORE layout and pass the AFTER layout | guard probe output |
| D5 | pointing is per-item: `costStack` → newest row, `auditSpine` → narrated test, `moneyFlow` → current node, with a spring blend between targets | BEFORE/AFTER_D5_<scene> clips |
| D6 | data plates carry secondary motion: `microPulse` events verified on `renewalBrief`, `checklistPlate`, `waterfall`, `redFlags`, `greenFlags` (+ `twrMwr`, `attributionBars` named in D6's verified list) | novelty-audit output + pairs |
| D7 | runtime reduced by the report's own levers; timeline guard warns above 16 min (the 14–16 min endpoint needs script-text cuts the report does not specify — reported honestly) | scene-map before/after |
| D8 | chapter cards hold 1.3 s; giant numeral matches the kicker and the chapter title on every card | BEFORE/AFTER_D8_chapterCard |
| D9 | perch sit: two separated legs, no crossing thigh masses | BEFORE/AFTER_D9_perch |
| D10 | ch4/ch6 rooms keep a dark value floor: gold wash capped, deepen ≥ 0.22, navy cards keep contrast | BEFORE/AFTER_D10_room |

## Upgrades (Part 3)

| ID | Check (pass =) | Evidence |
|---|---|---|
| U1a | `commentPrompt` chips wrap inside the card column (report's own snippet) | F2 pair |
| U1b | `siloedAdvisers` row centered from a computed `x0`; labels shrink-to-fit over up to 3 lines, never dropped | F1 pair |
| U1c | sources drawn in screen space after `ctx.restore()` (`drawScreenSource`), 26 px, ink-soft — fixed for every data scene at once | F3 pair |
| U1d | host anchors clamped against the frame; collision guard asserts the contact/fist rect inside [24, W−24] per camera state | F3 pair + guard probe |
| U2 | caption-zone rule in `collision.ts` + the four layouts moved above the band | F4 pairs + guard probe |
| U3a | `statPlate` count-up via `fmtCountUp` + gold rule sweep + `microPulse` glint | F5 pair |
| U3b | `fourDoors` active-door lift/dim/gold-rule keyed to the narration | F6 pair |
| U3c | narration-tracked pointing with arm-pop blend ≤ 450 ms | D5 clips |
| U3d | `microPulse` scheduler consumed by the five holdiest plates (+ D6's two) | D6 pairs |
| U4a | tie = champagne blade (TIE.blade) + deep knot | F8 pair |
| U4b | shoulder-cap disc at each arm base in sleeve color, before each limb solve | F7 pair |
| U4c | hand disc × 0.82 at rig ≥ 2.0 | F10 pair |
| U4d | garment contour one light-side line, half width, alpha 0.7 | F9 pair |
| U4e | breast-pocket square, 6 px peek over a 22 px slit | F11 pair |
| U4f | mid-foot gold swoosh removed; heel/toe specular kept | F12 pair |
| U4g | silver crest anchored to the skull arc (200°→320°), 6–9 units thick | F13 pair |
| U4h | stage bar recolored-or-dropped per the report's own preference; ellipse alone reads as contact | F14 pair |
| U5a | five `costStack` beats merged to two (layers 1–2, 3–5), build still continuous | costStack clip |
| U5b | `gapAfter` dramatics +240→+120; `pauseAfter` −25% | scene-map diff |
| U5c | `CHAPTER_CARD_DUR` 1300 ms; numeral unified with the kicker | D8 pair |
| U5d | timeline assert warns when `durationMs > 16 × 60_000` | build log line |
| U6a | "PW" monogram branch dropped from `drawK3D` | D3 pair |
| U6b | ch6 (and D10's ch4) wash capped at 0.10, deepen ≥ 0.22 | D10 pair |
| U7 | Kaggle runner notebook + HF upload script in-repo; `drawRoomRail` breathes on film time | files + determinism probe |

Scoring: checks passed / total, flaws and upgrades reported separately (bugs reported with the flaws' severity scale).
