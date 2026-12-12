# Remediation Rubric — one pass/fail check per FLAW, BUG and UPGRADE

Built from the Market-Standard Visual Audit (The_Counsellor_Visual_Audit.pdf).
A flaw PASSES when the problem no longer appears in the after-render at the
same scene + scene-relative timestamp. An upgrade PASSES when the after-render
shows the new capability working. Evidence pairs:
`download/evidence/BEFORE_<ID>_<scene>_t*.png` / `AFTER_<ID>_<scene>_t*.png`.

| ID | Check (pass/fail) |
|----|-------------------|
| F-01 | At hero scale the chest reads as a suit in 3 committed shapes — no gold ornament glyph, no chest-band clutter, no satchel strap at rest marks. |
| F-02 | No reading text below the 26px floor anywhere in the sampled frames; ledger items, node sub-copy, door sub-copy and source tags are legible at feed scale. |
| F-03 | The previously figure-less scenes (standardCompare, noteAnatomy, waterfall, redFlags, caseFile, nuancePanel, …) show the presenter beside their hero object with an aimed arm; the fourDoors payoff shows him pointing at the narrated door. |
| F-04 | The long single-staging holds are gone: c2-stack is re-timed (~40s class), the cold open's staging changes inside 15s, merged host groups keep one continuous staging with body events. |
| F-05 | During the character-exit window only ONE body is on screen (the mark hands off to the exit walker); no double-exposure frames. |
| F-06 | The collision guard is enabled in the production render path (render-clip.mjs) and the render fails on violations (exit 2). |
| F-07 | The cold-open presenter's near arm lands on the ledger's clearance band at/below shoulder height — no salute-above-the-plate. |
| F-08 | The perch sitter's hips rest ON the plinth's top edge; the plinth is one value step lighter than the floor (navy separates from navy). |
| F-09 | No symmetric overhead-V: the count family counts with one hand; the host's fallback gestures come from the sentence-semantic scheduler. |
| F-10 | A timeline past 16 minutes THROWS (hard gate); the shipped film measures 15.30 min. |
| F-11 | The moneyFlow presenter stands clear of the YOU card (presenterX = lastNodeX + nodeW/2 + 130); the chain's endpoint is fully visible. |
| F-12 | The reaction close-up is FELT: the hook-50k window shows a visible face push (faceScale → 1.32) and jaw change across the strip. |
| F-13 | Chapter cards hold 2.1s — kicker + numeral + title + rail parse comfortably. |
| F-14 | Mid-sentence at hero scale the mouth visibly opens (registers lifted; not a thin line). |
| F-15 | The hair crest is ONE continuous silhouette — no light triangular shard inside the band. |
| F-16 | Figure scale rides the three-rung ladder: hero 2.6 / cameo 1.7 / wide 1.2 — no postage-stamp register beside data. |
| F-17 | Statement plates carry the motif: seal watermark, lifted desk slab, gold rule framing the serif line — no empty dark band. |
| F-18 | The caption pill is VISIBLE (dimmed 0.45) on the statement-slam frames — the pacing cue survives dedup. |
| F-19 | bigLine renders at the 0.10 statement grain tier (the dead branch is reachable). |
| F-20 | README numbers match the measured film (15.30 min / 27,537 frames / 66 beats / 136 lines). |
| U-01 | The film renders inside the 13–15 minute band with the cut map applied and the gate enforced. |
| U-02 | The suit = jacket + ONE shirt triangle + champagne tie (flat knot + tapered ribbon) + two lapel strokes; survives a 2x close-up crop and the 320px feed. |
| U-03 | The cameo system stages the presenter into ≥12 data scenes at the ladder rigs; fourDoors gets the hero-rung presenter counting then pointing at the door the VO names. |
| U-04 | setTypeFloorMode('throw') rides the production render; a sub-floor request stops the render ('fit' lifts in the studio). |
| U-05 | The guard rides production AND the two layout bugs it would catch are fixed by construction (moneyFlow anchor, perch geometry). |
| U-06 | gestureForSentence maps the beat's narration (questions lean in, numbers count, rules serious, reveals present); the walk smear is ONE fused ghost (alpha 0.20, count 1). |
| U-07 | Reaction beats push the face to 1.32 and lift the jaw ceiling to 1.5 during the window; HEAD_LOCK untouched outside windows. |
| U-08 | CHAPTER_CARD_DUR = 2100 with the K-wipe ending at 420ms — the plate reads clean for 1.7s. |
| U-09 | bigLine/closingPlate show the seal watermark + lifted desk slab + top gold rule. |
| U-10 | The cold open re-cut: the $50,000 card slams FIRST on the report's cold line, the ledger follows as the explanation. |
| U-11 | FIGURE_SCALE = { hero 2.6, cameo 1.7, wide 1.2 } — call sites name a rig; no other values. |
| U-12 | The publishing loop is wired: publish-kit.mjs renders the thumbnail variants + the two Test & Compare pairs + the three vertical feeders and writes the loop contract (cadence + retention ingest). |
| U-13 | The Kaggle notebook fails loudly on a flagged film and runs the determinism manifest; the HF upload only receives a film that passed every gate. |

## Production-render gate pass (the final full-film render)

The full film (26,998 frames, 1920x1080/30, H.264+AAC) rendered with the
collision guard ON for every frame. The continuous pass stopped the render
four times on layout defects the sampled evidence had missed — each was fixed
and the render resumed. This is F-06/U-05/U-13 working as designed: the gate
fails the render, not the viewer.

| Stop | Defect the gate caught | Fix |
|------|------------------------|-----|
| chunk 6, t=384967 | the watermark's top-left band collided with the camera-riding kicker; the terms kicker ran off-frame; the cameo aimed across the terms card | watermark to the bottom-left strip; the kicker wraps inside the card; the cameo takes the present register |
| chunk 12, t=714967 | the figure band was a hero-host full-extension estimate — a phantom corner crossed the left edge | the band reads the pose's honest hand reach |
| chunk 14, t=824967 | the designed perch contact re-flagged (plinth id no longer matched the declaration) | the plinth registers under the contact's id |
| chunk 15, t=879967 | the closingPlate's two serif bands overlapped at the camera peak | glyph-box band heights |

Independent panel (final pass): the gate demonstrably works end-to-end; the
shipped film is collision-free at the sampled frames and the four stops are
resolved. Panel scores: identity 8/10 · interaction 8/10 · pacing 8.5/10.

## P2 — the pointAt elbow sign: the mirrored site (render-review pass)

Reviewing the renders produced TWO findings, and the first hypothesis died on
its own evidence:

1. **The observed fold-up is the MIRRORED site.** The fourDoors hero (the
   only left-pointing solve behind a MIRRORED rig, `flip: true`) renders the
   raised-wing fold with the solver's default `bend: 1`: the upper arm rides
   high, the forearm drops onto the pointed door. The flip mirrors the aim,
   and the F-07 elbow doctrine (`bend −1` = elbow-down on a solved point)
   must flip WITH the rig — the P1 fix flipped the aim and left the sign.
2. **`bend −1` is the WRONG sign for the UNFLIPPED left-pointing sites.** The
   first attempt swept −1 onto the seven unflipped solves (statPlate,
   costStack, auditSpine, checklistPlate ×2, moneyFlow, endScreen); the
   BEFORE/AFTER pairs + the independent panel convicted every one of them —
   bend −1 WINGS an unflipped left point (elbow to chin height, forearm
   dropping), with new head-crowding on endScreen/auditSpine. The controlled
   matrix (one pose, one target per height, only the bend varies —
   `tools/probe-p2-bend.mjs`, `evidence/p2-matrix/`) settles it: bend +1 is
   the natural sign at every target height; bend −1 wings it at every height,
   for the pointR AND the pointL pose classes. The sweep was REVERTED; the
   reverted builds render byte-identical to the shipped state (8/8 cmp).

| ID | Check (pass =) | Evidence pair |
|----|----------------|---------------|
| P2-a | the fourDoors elbow seats BELOW the shoulder→hand line (bend −1 through the mirrored rig) — no wing on the pointed door | `evidence/BEFORE_P2_fourDoors_753.6s.png` / `AFTER_P2_fourDoors_753.6s.png` |
| P2-b | the seven unflipped left-pointing solves stay on the solver default (+1) and render BYTE-IDENTICAL to the shipped state after the revert (the −1 attempt archived as the disproven direction) | `cmp` 8/8 identical (statPlate, invoiceHook, costStack, auditSpine, checklistPlate ×2, moneyFlow, endScreen); attempt set: `evidence/p2-matrix/AFTER-bendN1-attempt-*` |
| P2-c | the bend flip moves the elbow, never the wrist target: the fingertip pads are identical before/after in every pair, and hand-vs-text stays CLEAN | `evidence/BEFORE_P2_*_guard.txt` / `AFTER_P2_fourDoors_guard.txt` (tools/guard-rects.mjs) |
| P2-d | the controlled matrix reproduces the finding synthetically: bend +1 natural / bend −1 winged, at above/at/below-shoulder targets, pointR and pointL poses | `evidence/p2-matrix/bend-matrix-panel.jpg`, `pointL-bend-pair.jpg`, `coststack-3way.jpg` |

Panel ledger note: the archived invoiceHook attempt pair is a zero-delta
(byte-identical) render — by design: the cold-open host's pointAt already
carried `bend: -1` in shipped code (F-07), so the −1 attempt never touched
that scene; its archive entry records the sweep's untouched control, not a
stale render.


