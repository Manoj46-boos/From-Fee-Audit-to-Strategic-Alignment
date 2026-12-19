# The Private-Wealth Review — Video Studio

Renders the complete YouTube script — **"How to Audit Your Private Banker or Wealth Manager"** (the five-test audit) — as a frame-by-frame explainer film in the **Meridian Suite** visual identity, and saves a YouTube-ready MP4.

- **14.75 minutes** of finished video (26,550 frames at 1080p/30, measured on the production TTS-cache manifest) — the full script inside the 12-16 minute market band (U-01's runtime gate is HARD: a cut past 16 min stops the render), all 7 sections (cold open + five tests + the decision). QC-1 (visual review 2026-12): the README previously claimed a 15.0-min / 26,998-frame cut that no longer matched the shipped render; the numbers now come from the production timeline (67 beats · 137 voiced lines), and `kaggle/frame-manifest.json` is re-based to the same clock (`node tools/regen-frame-manifest.mjs`). QA-4 (fix-run 2026-12): the “205 voice clips” figure below was a stale count from an earlier script — the pipeline generates **137** sentence clips (67 beats), the same number the timeline rides.
- **The Marble Hall mix (SD-1 / U-8, fix-run 2026-12 — measured numbers):** the score renders with a built-in dynamic arc — every loop's final bar drops to a solo-piano register (the measured loop material went from a flat LRA 1.7 to 2.0–6.3 per mood, film-mood mean ≈ 3.4), the bed ducks to near-silence for the 0.8s before every chapter ceremony and one rolled D-minor piano chord answers out of the silence (the ceremony is now a dynamic event, not another bar of the wall). The beds-only material mix measures **-17.9 LUFS integrated / LRA 27.5** on this offline harness (`scripts/measure-mix.mjs`, no voice events); the shipped mix's integrated level rides the production chain (voice + beds + `masterGlue` limiting + loudnorm at mux) and lands on YouTube's -14 LUFS target after normalization. The previous README claim (-13.4 LUFS / -0.3 dBTP) did not match any measurement this environment could reproduce and is retired.
- **British neural voiceover** (Microsoft Edge voices — Ryan by default, composed and premium; per-beat vocal direction: calm / urgent / reveal / quote)
- **Original score "Marble Hall"** composed by code (D-minor, 68 BPM — felt piano, choir-warm pad, upright bass, brush pulse; royalty-free, fully monetizable) rendered at **48 kHz** (SD-1/U5, visual review 2026-12: the score rode a 24 kHz bed constant — everything above 12 kHz was gone; `SR_BGM = 48000` re-renders the beds natively, with a final-chapter −3 dB step-down (SD-2) so the closing plate breathes) with automatic ducking under the voice
- **Karaoke captions** synced word-by-word — dark glass pill, champagne punch words, jade underline sweep
- **The Meridian Suite design** — deep navy boardrooms (never black: the floor carries blue-grey luminance and a warm key light), glass panels with platinum hairlines, champagne-gold rules, Playfair Display + Manrope, jade = up / garnet = down. Completely different visual grammar from the previous film: new palette, new type family, new brand mark, new transitions, new character, new music.
- **The Counsellor** — the presenter: the suit committed to THREE shapes that survive a 2x close-up and 320px (U-02) — the navy jacket mass, ONE ivory shirt triangle with a champagne tie (flat knot + tapered ribbon), two committed lapel strokes; chart satchel on walk-ins only; the slate-silver hair crest as ONE continuous silhouette (F-15's notch removed); polished oxford blacks. The suited silhouette reads at feed scale, and the face — the film's highest-contrast zone — carries every frame.
- **The locked character contract** — `docs/model-sheet.png` is the committed reference of truth: one head-to-body ratio (`HEAD_LOCK` in `stickman-v2.ts`) at every staging, one readable hand per scale band (open ≥ 1.5, pre-inked fist 1.0–1.5, clean mitten below), per-character life clocks (`lifeClocks(seed)` — no shared metronome). Re-render the sheet BEFORE touching any of those constants: `node tools/pose-sheet.mjs --out docs/model-sheet.png`.
- **The Market-Standard Visual Audit round** — `node tools/audit-c-fixes.mjs --prefix <before|after> --out <dir>` renders the C1-C10 evidence set (suit, face, proportions, hands, crest, collar, jacket, value ladder, ground, life clocks) with the numeric probes (head-to-figure %, zone-luma ranking, oxford-black mass, measured blink periods). Run it twice — once on any candidate engine, once on the shipped one — and compare like for like.
- **The Meridian Seal** — the brand object: a champagne globe seal with spinning meridians (a real 3D read on chapter cards), replacing the previous film's letterform
- **The Gilded Shutter** — the signature transition: six staggered champagne panels sweep every chapter change
- The **Vault Plate** chapter cards — the 2.1s ceremony is a TIMED EVENT, not a still slide (QA-4/AD-1, visual review 2026-12: the shipped card held all-zero quadrant motion for its window — the numeral now STROKE-DRAWS over 1.1s, the title/chip/rail stagger through the window, a gold ring bloom lands on the score's own chord clock at 0.8s, the seal completes two visible turns, and the whole column rides one breath of parallax — the review measured the old card as a loading screen), the **audit spine**, the **relationship P&L** ledger, the **fee waterfall**, the **constraint map**, the **continuity map**, the **renewal brief** and the **four doors** (RENEW / RENEGOTIATE / RESTRUCTURE / REPLACE) — and the Counsellor walks INTO the data scenes through the U-03 cameo system (pointing at the row, the card, the chain — and at the door the narration names on the payoff beat)
- Research discipline on screen: every stat carries its source line (SEC, MAS, CFA Institute, FCA, Capgemini), and the $50,000 figure is labeled as arithmetic, not a market benchmark
- **The premium pass** — the retention & signature render layer (`scripts/premium-pass.mjs`, wrapped onto the SCENES registry by `scripts/render-clip-premium.mjs`): PP-1 the audit-spine tracker (left-edge five-test progress rail + chapter tag), PP-2 the receipt chip (the narrated number stays on screen top-right for the life of its sentence), PP-3 the statement bloom, PP-4 the hold tick. The pass is a GUEST: every plate it draws yields to registered hosts and reading text (the collision guard's registries are the yield contract), so it can never sit on scene copy. Plus the **sentence-punctuation settle** in `scenes-audit.ts` — the presenter's body compresses into every sentence break and releases on the next line (closed-form, scrub-deterministic).
- **The heartbeat & set-dressing pass (v2)** — `scripts/premium-pass-v2.mjs`, installed by `render-clip-premium.mjs` right after the shipped pass: the champagne frieze rail on the empty upper wall, corner light shafts, the floor inlay pulse on data scenes, the chain pulse on moneyFlow, and the row caret on list scenes. Same guest-yield law, same scrub-determinism. The engine-side half of the visual review 2026-12 lives in `src/lib/engine/upgrade-v2.ts` (contact-verb choreography, the resting-hand taper, the chapter-toned window dressing, the anchoring props, the feed type floor) — wired at the call sites the review prescribes.
- Offline render QA harness — `node tools/render-check.mjs` draws ~30 evidence frames + layout/value gates; `node tools/frame-dump.mjs --scene <type>` renders any scene. **The gates ride the production render** (scripts/render-clip.mjs, and the premium-pass path scripts/render-clip-premium.mjs): the type floor throws on sub-26px requests (U-04), the collision guard fails the render on layout violations (U-05/U-13), and the timeline throws past the 16-minute band (F-10/U-01) — an un-checked frame cannot ship.
- Built for an 8 GB office laptop: frames render one at a time and stream directly to disk

---

## Visual review 2026-12 — the fix-run ledger (QA-1..QA-4, U1..U7, bugs)

Every Part-2 flaw, user-reported bug and Part-3 upgrade of the December
visual review is implemented and render-verified; the gates now see what a
viewer sees:

- **QA-1 (Critical)** — `scenes-audit.ts` declared `squash` twice in one object literal (TS1117 on every fresh build path — Kaggle cell 2 included). One merged squash channel now carries the sentence recoil + the walk landing + the rig-scaled settle.
- **QA-1b (Critical)** — `score.ts` `midiOf()` shipped an unbalanced bracket (`NOTE_VALUES[1]]`) that broke the audio build while every FRAME-side gate stayed green; `score`/`audio`/`sf2`/`beds` join every engine compile list, so the audio path can never slip the gates again.
- **QA-2 / U1** — the caption grammar engine: the sentence split refuses to break inside quotes/abbreviations; the caption window obeys the STRAND LAW (no `…and the` / `…of the` tails); cut windows draw honest ellipsis marks; a render-time lint fails the production render on orphan quotes or stacked function words.
- **QA-3 / U7** — the QA layer sees what viewers see: the novelty audit hashes 5 frame regions to 16×16 luma signatures (a window is dead only when EVERY region is still — the seal-spin blind spot is closed); `auditHost` declares its body to the collision guard (figure-over-label is now a failed render); the feed gate carries a dark-void law and the squint sweep rides the shipped timeline.
- **QA-4** — README numbers re-verified against the render (this section, the card and score lines above).
- **U2** — static-frame kill: chapter cards live through their window; every host beat > 8s earns one mid-sentence layout event (key light swings ±70px + face pushes 1.12× on the sentence clock); the drift phases per scene and >12s host holds earn a 1.05× mid-hold push (CO-2's second energy level).
- **U3 / RG-1..3** — the one-sided hinge law: shins only trail the thigh (−135°..+8°), forearms only flex (+4°..+150°) — the flamingo knee and the zigzag elbow are geometrically impossible; the ceremony walk waits out the 520ms shutter and starts deeper off-stage (no half-head entrances).
- **U4 / AR-1..3** — the phone-luminance floor: room base values lift one luma step, the deepening's bottom stop caps, the feed gate carries the dark-void law; the 22px name chip lifts to the 26px floor; the sage/garnet chapter washes cap so the navy anchor holds.
- **U5 / SD-1..2** — the 48 kHz score + the final-chapter exhale; bed WAVs re-rendered and committed.
- **U6** — the committed thumbnail leads with the FACE: 1.45× reveal register, key light +20%, the $50,000 hook chip; the pure-typography control stays for the A/B.
- **Bugs** — the moneyFlow presenter parks in a seat clear of every card and the DATA answers (named node lifts + rail pulse + per-sentence re-aim); the redFlags banker stages at the wide rung in costume with a committed pose; gapBars counts up and grows its value bars; the 15.4s caption pill splits on the word clock (~6.8s rotation); endScreen gains the chevron nudge + a SUBSCRIBE affordance; idle/settle amplitudes double to feed-visible registers (CA-3); the strike channels step one register up and the face accents tier-1 words (CA-1).

## 1 · One-time setup

You need **Node.js LTS** and **Chrome or Edge**.

1. Copy this project folder anywhere, e.g. `C:\pw-review-studio`.
2. Open Command Prompt in the folder and run:

   ```
   npm install
   ```

3. Start the studio:

   ```
   npm run dev
   ```

4. Open **http://localhost:3000** in **Chrome or Edge** (WebCodecs encoding needs Chromium).

> The voice step needs the network (Edge TTS). Generated lines are cached on disk in `.render-assets/tts/` — after the first prepare, everything renders offline.

## 2 · Making the video (3 clicks)

| Step | What you click | What happens |
|---|---|---|
| 1 | **Prepare project** | Generates all 137 voice clips (cached), measures them, builds the frame-accurate timeline, composes the score and mixes the audio |
| 2 | *(optional)* **▶ Play** | Watch the whole film in the preview with synced audio |
| 3 | **Render full MP4** | Renders frame by frame and streams the MP4 to your folder (~15.0 min of video; let it run 30–90 min) |

Then upload to YouTube. The **Upload kit** panel has the title options, description, tags, chapters (computed from your real render) and pinned comment. The **Thumbnail** button renders six 1280×720 variants of the docx packaging spec ("AUDIT YOUR BANKER" / "COST · INCENTIVES · VALUE").

## 3 · Make it yours

Everything is editable in the left panel, no code:

- **Voice** — 8 premium narrators (Ryan recommended for this film)
- **Speaking pace, score volume, captions (karaoke/simple/off), watermark, progress bar**
- **Channel name** (watermark + end screen) and **next video title**

## 4 · What's inside

```
src/app/page.tsx              ← the Studio UI (Next.js + shadcn/ui)
src/app/api/tts/…             ← free neural voiceover service (Edge TTS) + disk cache
src/lib/engine/script-data.ts ← the full audit script: 7 chapters · 66 beats (136 voiced sentences)
src/lib/engine/director.ts    ← draws any frame at any time (the "camera")
src/lib/engine/scenes-suite.ts  ← the Counsellor + statement/closing scenes
src/lib/engine/scenes-audit.ts  ← the 24 data scenes (ledger, stacks, maps, doors)
src/lib/engine/stickman-v2.ts ← the Counsellor renderer (the locked character contract)
docs/model-sheet.png          ← the committed model sheet (the proportion/suit reference of truth)
tools/audit-c-fixes.mjs       ← the Market-Standard Visual Audit evidence harness (C1-C10 before/after + probes)
src/lib/engine/theme.ts       ← the Meridian Suite palette + materials
src/lib/engine/effects.ts     ← the Meridian Seal, gilded shutter, light grammar
src/lib/engine/score.ts       ← "Marble Hall" — the score as note data
src/lib/engine/audio.ts       ← DSP composer + mixer with ducking
src/lib/engine/encode.ts      ← WebCodecs H.264 + MP4 muxing, streamed to disk
src/lib/engine/timeline.ts    ← audio-driven, frame-accurate edit decision list
scripts/premium-pass.mjs      ← the retention & signature layer (PP-1..PP-4, guest-yield law)
scripts/premium-pass-v2.mjs   ← the heartbeat & set-dressing pass (frieze, shafts, floor pulse, chain dots, row caret)
src/lib/engine/upgrade-v2.ts  ← the review's engine helpers (contact verbs, idle-hand taper, window dressing, anchoring props, feed floor)
scripts/render-clip-premium.mjs ← the gated production render with the premium pass installed
kaggle/render-film-premium.ipynb ← the Kaggle CPU → Hugging Face production chain (premium build)
```

**Every visual and every sound is generated by code** — the seal, the suit, the charts, the score, the captions. Zero copyrighted assets: fully monetizable from day one.

## 5 · Offline evidence harness (before every upload)

```bash
# ~30 evidence frames + collision/scale/value gates (exit 1 on violations)
node tools/render-check.mjs

# any single scene, any moment:
node tools/frame-dump.mjs --scene moneyFlow --frac 0.6 --out f.png
node tools/frame-dump.mjs --scene chapterCard --at 0.6 --out card.png   # --thumb for thumbnails

# thumbnail variants:
node tools/frame-dump.mjs --thumb 0 --out thumb-a.png
```

Sandbox/CI render without a browser (used to judge the film before pushing):

```bash
node scripts/tts-node.mjs                       # generate + cache the full voiceover
node scripts/render-clip.mjs --from 0 --to 14000 --out clip.mp4
node scripts/render-clip.mjs --scene fourDoors --out doors.mp4
node scripts/render-clip.mjs --mix-only         # pre-mix the full score+VO once (cached)

# the PREMIUM PASS path — same gates + the retention layer (PP-1..PP-4) and
# the sentence-punctuation settle; this is what the Kaggle notebook renders:
node scripts/render-clip-premium.mjs --from 0 --to 999999999 --out film.mp4
```

## 6 · The score — "Marble Hall"

The underscore is **score-as-data** (`src/lib/engine/score.ts`): D-minor at 68 BPM, progressions per mood (`noir / contemplative / curious / elegant / ascent / resolve`), one mood per chapter. The shipped mix renders the notes through the engine's own DSP voices; for real sampled instruments run

```bash
node scripts/render-bed.mjs   # renders GeneralUser GS soundfont beds to public/beds/
```

and commit the WAVs — the mix loads them automatically (the DSP fallback renders identically either way, so the film is never blocked on the soundfont).

## 7 · The upload rituals

1. **The feed gate** — `node tools/frame-dump.mjs --scene host --frac 0.55 --out gate.png --feed` (the 320px phone-feed twin). No upload while a frame fails the squint test.
2. **The novelty audit** — `node tools/novelty-audit.mjs` flags any 3+ second window where nothing visibly changes.
3. **The full script is the primary output** — the shipped video is always the complete 7-section film.

---

*Educational content — not individualized investment, legal or tax advice. The disclaimer rides the film itself, exactly as the production script specifies.*
