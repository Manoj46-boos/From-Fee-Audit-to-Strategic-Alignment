# Market-Standard Visual Audit — fix pack evidence report

Implements every flaw fix (Part 2) and upgrade (Part 3) of
`Market-Standard_Visual_Audit_Stick-Man_Finance_Film.pdf` (December 2026).

## Rubric — independent panel score

| Group | Checks | Resolved |
|---|---|---|
| S-flaws (S-1..S-10) | 10 | 10 |
| P-bugs (P-1..P-5) | 5 | 5 |
| U-upgrades (U-1..U-10) | 10 | 10 |
| **Total** | **25** | **25** |

Every item verified on BEFORE/AFTER renders of the same scene (the AFTER clock
runs +5.6s from the hook-promise beat, U-9). Evidence pack: `evidence/`
(`BEFORE_<ID>_<scene>.png` / `AFTER_<ID>_<scene>.png`, motion clips for the
temporal fixes, guard sweep logs). Independent reviewer verdict: 25/25.

## Verification (all measured, not asserted)

- Collision guard sweep, 4s step over the film: BEFORE 25 violations → AFTER **0**.
- Manifest gate: 137/137 lines missing → exit 3 in seconds (before: warn-and-continue).
- Runtime gate computed before frame 0 (exit 4 past the 16-minute band).
- Kaggle cell 3: exactly ONE render; determinism baseline keyed to the input
  manifest (`kaggle/frame-manifest.json`).
- Render speed: 206 → 209 ms/frame (+1.5%) — inside the Kaggle CPU budget.
- Full render: `film.mp4` 1920x1080 @ 30 FPS, H.264, 25,020 frames, 13.9 min
  (estimated word timings; the en-GB Edge-TTS path is unchanged on Kaggle).

## Design choices (each follows the report's own patch)

1. **U-2A** — the report binds `drawScreenSource` via `opts.maxRight`; the
   shipped code centralizes the call in `director.ts`, so the bound travels
   through a per-frame `declareSourceBound()` (ungated from the QA guard) and
   statPlate additionally wraps its arithmetic note INSIDE the plate width
   (the occluded text was the note band, not the VO source tag).
2. **U-2B** — `anchor` added to the pointAt target; the clearance solve parks
   the fingertip on the shoulder→anchor axis. Out-of-reach keeps the rig's A5
   92%-reach clamp (the report's own reach law); the index line aims collinear
   at the numeral.
3. **U-3** — sitBack re-key (58/-22/76/-10) and thigh wedges drawn between the
   split-draw far/rest passes, exactly as patched.
4. **U-4A** — the 12s run-clock budget fires ON the budget line (the report's
   seam formula re-derived so the walk starts at the 12s mark); quiet 8s+
   beats keep the certified 52% seam; the leanIn take holds from the 55% seam.
5. **U-4B** — the report's cutaway slot (1180, 470) is honoured while it fits;
   deep text columns fall back to the top-left slot (the only zone clear of
   the 2.6-rung figure envelope, the type column and the caption band).
6. **U-7** — two-mass hand rides the glyph unit `s` (flooring the unit first
   doubled the mass); the two masses separate via a DRAWN INK CREASE (the
   film's own line language) — destination-out notches exposed the film grain;
   the wrist break is a transverse ivory bar drawn AFTER the cuff.
7. **U-8** — row descriptors become keyword chips (34px type in a 48px pill =
   8.0px at the 320 twin, the gate's floor); checklist items raise to 34px;
   the P&L columns keep headers+values and drop the descriptor line.
8. **S-9** — chapter wash drift capped toward the navy/sage family (indices
   3-6); the report's own bar is "polish, not surgery".
9. **S-10** — the previous register (~140ms ago) pulls the close-up slot
   dimensions 45% toward itself; feed-scale articulation untouched.
10. **U-9** — the promise beat uses the report's line ("by the end you will
    have the five questions…"), landing at 16.5s; pattern interrupts reuse the
    shipped `dropOut` silence windows (5 chapters); packaging renders the
    suited-figure thumb vs the pure-typography control ('ARE YOU THE 3%?' +
    the 97/17 pair) — the report's A/B pair.
11. **U-10** — the satchel-open ritual is ledger-governed (`c2-stack`,
    `c4-twr` join the satchel ledger); flap + rising K-chart ride one
    deterministic openP clock.
12. **P-4** — the determinism baseline binds to its input manifest (manifestKey):
    a warm re-run with the same TTS cache compares and fails loud on drift; a
    new cache re-bases with a note (no false drift block in production).
13. **P-3** — production renders fail fast on an incomplete manifest; an
    explicit `--allow-estimated` flag fills gaps with the audit's estimated
    word timings for offline preview renders (the evidence path used here).
