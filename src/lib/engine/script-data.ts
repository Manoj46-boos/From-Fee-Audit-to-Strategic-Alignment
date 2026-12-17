/**
 * THE SCRIPT — "How to Audit Your Private Banker or Wealth Manager"
 * (The Private-Wealth Review). The complete production-ready narration,
 * structured as chapters → beats. Every beat carries the exact voiceover
 * text from the production script plus its on-screen scene direction.
 * 7 chapters · the five-test audit · the four-way decision.
 */

export interface BeatSpec {
  /** Voiceover text (verbatim from the production script) */
  vo: string;
  /** ms of silence after this beat */
  pauseAfter?: number;
  /** scene props; `sceneKey` groups consecutive beats into one continuous scene */
  scene: { type: string; sceneKey: string; [k: string]: unknown };
  /** per-beat vocal direction — maps to TTS rate/pitch offsets */
  voStyle?: 'calm' | 'neutral' | 'urgent' | 'reveal' | 'quote';
  /** a different Edge voice for this beat (quoted questions get their own) */
  voice?: string;
  /** duck the BGM to near-silence just before this beat's payoff line */
  dropOut?: boolean;
}

export interface ChapterSpec {
  id: string;
  title: string;
  beats: BeatSpec[];
}

const P = (type: string, sceneKey: string, props: Record<string, unknown> = {}) => ({
  type,
  sceneKey,
  ...props,
});

const SOURCES = {
  // U9 (visual review 2026-12 — VERIFY OR RELABEL THE HEADLINE STATISTIC,
  // flaw QC-2): every figure verified against Capgemini's own WWR 2026
  // page (capgemini.com/insights/research-library/world-wealth-report):
  // 97% of firms still segment clients primarily by wealth bands; 17% of
  // HNWIs call the experience seamless and personalized; the 2026 Global
  // HNWI Insights Survey questioned 6,510 HNWIs, administered January
  // 2026; the executive survey drew 144 responses across 10 markets. The
  // source line now names the survey instrument itself so a viewer's
  // search lands on the primary source in one query.
  // U9: the gapBars plate displays THIS line — it now names BOTH survey
  // instruments (the 97% firm figure rides the 144-response executive
  // survey; the 17% client figure rides the 6,510-respondent HNWI survey),
  // so either number a viewer searches lands on the primary source.
  wwr: 'Capgemini World Wealth Report 2026 · HNWI survey 6,510 · firm survey 144 (10 markets)',
  wwrHnwi: 'Capgemini World Wealth Report 2026 · Global HNWI Insights Survey · 6,510 HNWIs · Jan 2026',
  secFees: 'SEC Investor.gov · How Fees and Expenses Affect Your Portfolio',
  secWells: 'SEC press release 2023-159 · Wells Fargo advisory billing matter (settled)',
  secStd: 'SEC staff · Standards of Conduct, BDs & IAs: Conflicts of Interest (2022)',
  secNote: 'SEC Investor.gov · Structured Notes bulletin',
  masPb: 'MAS · Private Banking Sales and Advisory Practices (2020)',
  gips: 'CFA Institute · GIPS Guidance on Benchmarks for Firms',
  fca: 'UK FCA FG12/16 · suitability, replacement business & CIPs',
};

export const SCRIPT: ChapterSpec[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'ch1',
    title: 'The invoice you may never see',
    beats: [
      // U-10 (Counsellor audit — RE-CUT THE FIRST 30 SECONDS): the cold open
      // spent 33s on one staging with the build landing at 4.4s. Market
      // standard: conflict by 3s, promise by 12s, map by 25s. The $50,000
      // card SLAMS FIRST — the number is the hook the thumbnail promised —
      // on the report's cold line; the ledger beat then follows as the
      // EXPLANATION of where the number comes from. (Frame-zero fade-in
      // stays 320ms; the card lands on frame ~40.)
      {
        vo: "This is the invoice your statements will never show you: fifty thousand dollars a year.",
        pauseAfter: 420,
        voStyle: 'reveal',
        dropOut: true,
        scene: P('statPlate', 'hook-50k', {
          big: '$50,000',
          label: 'a year — on a $10,000,000 portfolio at 0.5%',
          tag: 'half a point, priced in dollars',
          tone: 'gold',
          note: 'Arithmetic at the stated portfolio value: $10,000,000 × 0.5%. Not a market fee benchmark.',
        }),
      },
      {
        vo: "Your private banker may be excellent — and you may still not know what you are paying for.",
        pauseAfter: 380,
        voStyle: 'urgent',
        scene: P('invoiceHook', 'hook-invoice', { opening: true }),
      },
      // U-9 (Market-Standard Visual Audit — THE 30-SECOND STACK): pain →
      // truth → PROMISE, inside the first 25 seconds. The cold open had the
      // pain (the invoice line) and the number ($50,000) but never the
      // explicit promise — the viewer's contract for the next 15 minutes.
      // The report's own promise line, staged as a compact spot beat so the
      // ledger explanation that follows lands as the METHOD, not the pitch.
      {
        vo: "By the end, you will have the five questions that reprice this relationship.",
        pauseAfter: 340,
        voStyle: 'reveal',
        scene: P('host', 'hook-promise', {
          stage: 'spot',
          gesture: 'present',
          entrance: 'none',
          headline: 'FIVE QUESTIONS.',
          sub: 'That is the whole toolkit — and it reprices the relationship.',
          kicker: 'the promise',
        }),
      },
      // UPGRADE P8 (visual audit — THE MAP BY 25 SECONDS): the film's own
      // hook standard is "conflict by 3s, promise by 12s, MAP by 25s" —
      // conflict and the promise were already right, but the five-test map
      // (auditSpine) sat at beat 10, landing at ~96s: the first 90 seconds
      // ran pain → promise → evidence with no map, against the hook chain
      // the code itself encodes (conflict → promise → MAP → evidence). The
      // spine moves to beat 4, directly after the promise, and its
      // pauseAfter shortens to 380 (it now sits mid-hook, not at the
      // chapter's end). The Capgemini gapBars evidence then SUPPORTS the
      // map (pain → map → evidence → nuance) — the standard hook-deliver
      // chain the niche's best retainers run. The sceneKey runs stay
      // contiguous per run (buildTimeline is order-driven); the VO texts
      // are unchanged so the TTS cache keys are unaffected.
      {
        vo: "Five tests: the real cost, the incentives, the mandate, the personalization evidence, and the resilience.",
        pauseAfter: 380,
        scene: P('auditSpine', 'hook-spine', {
          title: 'The five tests',
          focus: -1,
          brief: 'at the end: a one-page decision brief',
          tests: [
            { n: '01', label: 'The real cost', sub: 'price the relationship, not the headline fee' },
            { n: '02', label: 'The incentives', sub: 'follow the money behind the recommendation' },
            { n: '03', label: 'The mandate', sub: 'audit it before the return' },
            { n: '04', label: 'The personalization', sub: 'ask it to produce evidence' },
            { n: '05', label: 'The resilience', sub: 'make sure it survives stress' },
          ],
        }),
      },
      // U-01 cut map item 4: the ledger build keeps its 4.4s choreography;
      // the restatement VO after the build lands loses ~8s.
      {
        vo: "Before you look at returns, ask for the economic invoice: what you paid, what was deducted, what the institution earned, and who was paid to put it in front of you.",
        pauseAfter: 420,
        scene: P('invoiceHook', 'hook-invoice'),
      },
      {
        vo: "It might buy coordinated tax planning, structured financing, concentrated-stock risk management — specialists who actually work together.",
        pauseAfter: 380,
        scene: P('host', 'hook-value', {
          stage: 'spot',
          gesture: 'present',
          entrance: 'walk',
          // S8 (Market-Standard Visual Audit): the fee card in hand — the
          // beat presents "what the fee might buy" while he holds the fee
          // itself (the $50,000 arithmetic the film already wrote), ledger-
          // governed like every prop.
          prop: 'holdCard',
          cardValue: '$50,000',
          cardLabel: 'the direct fee, a year at 0.5%',
          headline: 'WHAT THE FEE MIGHT BUY',
          sub: 'Coordinated tax planning · structured financing · concentrated-stock risk management · specialists who actually work together.',
          kicker: 'the case for paying it',
        }),
      },
      {
        vo: "Or a model portfolio, a quarterly meeting and a very good lunch. The percentage alone cannot tell you which.",
        pauseAfter: 490,
        voStyle: 'reveal',
        scene: P('host', 'hook-value', {
          stage: 'spot',
          gesture: 'wry',
          // S8: the wry sit — "a very good lunch" plays seated: the Counsellor
          // settles onto the Suite plinth (sitBack) and rises into the ask
          // (sitRise) at the beat's turn. The shipped pose pair, staged.
          // The fee card of beat 1 is explicitly SET DOWN here (undefined
          // overrides the group-prop inheritance — he sits without it).
          stageStyle: 'perch',
          prop: undefined,
          cardValue: undefined,
          cardLabel: undefined,
          headline: 'OR A VERY GOOD LUNCH',
          sub: 'The percentage alone cannot tell you which.',
          kicker: 'the case for asking',
        }),
      },
      {
        vo: "Capgemini's 2026 World Wealth Report gives the conversation a starting point: 97 percent of traditional firms still segment clients by wealth band — only 17 percent of surveyed clients call their experience seamless and personalized.",
        pauseAfter: 490,
        scene: P('gapBars', 'hook-wwr', {
          title: 'Two numbers from the same industry',
          kicker: 'capgemini · world wealth report 2026',
          source: SOURCES.wwr,
          bars: [
            { big: '97%', label: 'of traditional firms still segment clients primarily by wealth bands', tone: 'neutral', note: 'the executive survey' },
            { big: '17%', label: 'of surveyed HNWIs call their advisory experience seamless and personalized', tone: 'down', note: 'the client survey' },
          ],
          verdict: 'having enough assets is not evidence the service is built around your life',
        }),
      },
      // U-01 cut map item 6: two host beats merge where the pose does not
      // change — the NOT A DIAGNOSIS line rides the hook-value group (the
      // separate run and its pause leave the film).
      {
        vo: "That does not diagnose your banker. Enough assets is not evidence the service is built around your life.",
        pauseAfter: 380,
        voStyle: 'calm',
        scene: P('host', 'hook-value', {
          stage: 'spot',
          gesture: 'calm',
          headline: 'NOT A DIAGNOSIS.',
          sub: 'A starting point for the conversation — with evidence, not adjectives.',
        }),
      },
      // F-04 (the 26s wall-of-text hold): the nuance beat trims its VO one
      // sentence — the distinction survives, the dead hold does not.
      {
        vo: "One more number, treated carefully: Capgemini's estimate covers new investable wealth traditional firms failed to capture \u2014 not demonstrated withdrawals. Assets under advice kept growing.",
        pauseAfter: 420,
        scene: P('nuancePanel', 'hook-1p5tn', {
          title: 'Read the headline carefully',
          kicker: 'the $1.5 trillion claim',
          headline: '"$1.5 TRILLION ON THE MOVE"',
          nuance: 'Estimated uncaptured new assets under advice, 2022–2025 — not demonstrated net withdrawals. Absolute assets under advice kept growing.',
          note: 'Capgemini endnote 37: a conservative lower bound inside a modeled range.',
        }),
      },
      {
        vo: "So the question is not automatically, \u201cShould I fire my bank?\u201d It is: does every part of this relationship still earn its place?",
        pauseAfter: 520,
        voStyle: 'reveal',
        scene: P('host', 'hook-earnplace', {
          stage: 'spot',
          gesture: 'heroPresent',
          headline: 'DOES EVERY PART\nSTILL EARN ITS PLACE?',
          sub: 'Not \u201cshould I fire my bank\u201d — that answer comes at the end, with evidence.',
        }),
      },
      {
        vo: "At the end: a one-page brief for deciding — renew, renegotiate, restructure, or replace.",
        pauseAfter: 560,
        voStyle: 'calm',
        scene: P('host', 'hook-promise', {
          stage: 'spot',
          gesture: 'close',
          headline: 'ONE PAGE AT THE END.',
          sub: 'Renew · renegotiate · restructure · or replace — with evidence for the choice.',
          kicker: 'the contract for the next fifteen', // R-12 (market-standard visual audit): the film runs 13.9-15.0 — '17 minutes' was the one internal inconsistency a careful viewer catches; the pack's exact wording keeps the chip inside the frame edge (the longer 'fifteen minutes' variant ran the kicker 99px past the bound in the guard sweep)
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'ch2',
    title: 'Test one · price the relationship, not the headline fee',
    beats: [
      {
        vo: "Start with twelve months of statements, the signed fee schedule and the investment agreement — and ask for the costs in separate layers.",
        pauseAfter: 380,
        scene: P('host', 'c2-open', {
          stage: 'chartstand',
          gesture: 'present',
          expression: 'warm',
          entrance: 'walk',
          // S8: the data-chapter signature — the slim chart satchel rides the
          // chapter walk-ins (ledger-governed; the journeyman presenter on
          // the road through the audit chapters).
          satchel: true,
          headline: 'TWELVE MONTHS.\nTHREE DOCUMENTS.',
          sub: 'Statements · the signed fee schedule · the investment agreement.',
          kicker: 'test one · the real cost',
        }),
      },
      {
        // U5a (Counsellor fix pack — THE FIVE LAYERS LAND AS TWO BEATS): the
        // five costStack beats each rebuilt the same framing for ~13s (the
        // film's longest static build). The layers land as two narration
        // beats — layers 1–2, then 3–5 — with `prevLayers` telling the scene
        // which rows persist from the run and which enter on this beat's
        // sentences. Same sentences, same TTS cache; ~30s of dead hold gone.
        vo: "First: what was debited from my accounts — advisory, discretionary, custody, planning? Second: what was deducted inside the investments — fund expenses, manager and performance fees, feeder layers?",
        pauseAfter: 410,
        scene: P('costStack', 'c2-stack', {
          title: 'The five layers to ask for',
          kicker: 'one at a time',
          source: SOURCES.secFees,
          // U-10: the satchel-open ritual fires here — chapter two's first
          // data beat, the bag comes off the road.
          satchel: true,
          layers: [
            { label: 'DIRECTLY DEBITED', sub: 'advisory · discretionary · custody · planning', tone: 'gold' },
            { label: 'DEDUCTED INSIDE PRODUCTS', sub: 'fund expenses · performance fees · feeder layers' },
          ],
          prevLayers: 0,
          note: 'Recurring separate from one-off. Billed separate from estimated.',
        }),
      },
      {
        vo: "Third: embedded in execution — commissions, bond markups, FX spreads. Fourth: received from others — distribution, trailing, placement. Finally: cash and borrowing — the rate paid, the rate charged, the conditions.",
        pauseAfter: 410,
        scene: P('costStack', 'c2-stack', {
          layers: [
            { label: 'DIRECTLY DEBITED', sub: 'advisory · discretionary · custody · planning', tone: 'gold' },
            { label: 'DEDUCTED INSIDE PRODUCTS', sub: 'fund expenses · performance fees · feeder layers' },
            { label: 'EMBEDDED IN EXECUTION', sub: 'commissions · bond markups · FX spreads' },
            { label: 'PAID BY THIRD PARTIES', sub: 'distribution · trailing · placement · referral' },
            { label: 'FINANCING & CASH', sub: 'rate paid on cash · rate charged on credit · conditions', tone: 'up' },
          ],
          prevLayers: 2,
        }),
      },
      {
        vo: "Keep recurring separate from one-off. Billed separate from estimated. Never subtract product expenses twice if performance is reported net.",
        pauseAfter: 380,
        scene: P('host', 'c2-keep', {
          // U-9: the chapter's pattern interrupt — a full-frame silence window
          // on the discipline payoff (the mix ducks ~1.2s before the line).
          dropOut: true,
          stage: 'spot',
          gesture: 'present',
          headline: 'THREE DISCIPLINES',
          sub: 'Recurring ≠ one-off. Billed ≠ estimated. Never net twice.',
          kicker: 'the arithmetic rules',
        }),
      },
      // U-01 cut map item 1: five checklistPlate beats -> three. The fee
      // base and the FX/lending checklists merge into one two-block list —
      // the same-staging repetition the audit convicted (F-04) leaves, and
      // the checklist device stays.
      {
        vo: "Then check the fee base: cash? Financed assets? Held elsewhere? Family accounts aggregated or separate? Valuation dates, billing periods — and prepaid fees if I leave?",
        pauseAfter: 400,
        scene: P('checklistPlate', 'c2-feebase', {
          title: 'Check the fee base',
          items: [
            'On cash?',
            'On assets financed with your loan?',
            'On assets held elsewhere?',
            'Family accounts — aggregated or separate?',
            'Valuation dates, billing periods, prepaid fees on exit?',
          ],
        }),
      },
      {
        vo: "A negotiated discount only counts if the billing system applies it.",
        pauseAfter: 380,
        voStyle: 'reveal',
        scene: P('host', 'c2-discount', {
          stage: 'spot',
          gesture: 'leanIn',
          headline: 'A DISCOUNT IS A PROMISE —',
          sub: '…until the billing system applies it.',
          kicker: 'the sentence that saves money',
        }),
      },
      {
        vo: "Not hypothetical: in 2023 the SEC said Wells Fargo advisory entities overcharged more than 10,900 accounts by over 26.8 million dollars — agreed fee reductions never entered the billing systems. The firms settled; clients recovered about forty million dollars with interest.",
        pauseAfter: 490,
        scene: P('caseFile', 'c2-case', {
          title: 'When the discount never reaches the bill',
          kicker: 'SEC 2023-159 · settled, without admissions',
          source: SOURCES.secWells,
          stats: [
            { big: '10,900+', label: 'accounts overcharged', tone: 'down' },
            { big: '$26.8M', label: 'total overcharges the SEC alleged', tone: 'down' },
            { big: '~$40M', label: 'returned to affected clients, including interest', tone: 'up' },
          ],
          lesson: 'Do not just ask what fee was promised. Reconcile it to what was charged.',
        }),
      },
      // U-01 cut map item 1 (continued): the FX/lending checklist folds its
      // questions into the fee-base beat's family — one checklist staging
      // per chapter block, not two.
      {
        vo: "For FX: execution rate, reference rate, spread, extra charges. For lending: reference rate plus spread, fees, haircuts, what triggers a call. A securities-backed loan can turn a temporary decline into a forced sale \u2014 \u201cflexible liquidity\u201d is not a complete risk assessment.",
        pauseAfter: 450,
        voStyle: 'calm',
        scene: P('host', 'c2-sbl', {
          stage: 'spot',
          gesture: 'serious',
          // R5 guard arbitration: the banker body stands at the frame's left
          // edge, so the host arrives PRE-PLACED (the shipped entrance
          // 'none') — a walk-in transit would cross the banker's envelope
          // (the gate caught 23 hard stickman⇄stickman frames at the seam).
          entrance: 'none',
          headline: '"FLEXIBLE LIQUIDITY"',
          sub: '…can turn a temporary decline into a forced sale. It is not a complete risk assessment.',
          // R5 (report Part 4 · one adversarial body, flaw CD-01): the
          // banker who sells the pitch joins the frame, mirrored to face
          // the Counsellor.
          secondBody: 'banker',
          // U-4 Patch B (Market-Standard Visual Audit): the 18.8s pure-quote
          // hold's second visual layer — the beat's own data flashes as a
          // glass plate at the midpoint. The value is the beat's subject:
          // the headline fee the statement shows (the film's own 0.5%).
          cutaway: { value: '0.5%', label: 'the headline fee the statement shows' },
        }),
      },
      {
        vo: "The question to put in writing: \u201cPlease reconcile my signed pricing terms to the last twelve months of charges, and separately identify product costs, execution economics and third-party remuneration.\u201d",
        pauseAfter: 490,
        voStyle: 'quote',
        scene: P('questionPlate', 'c2-question', {
          kicker: 'PUT IT IN WRITING',
          q: 'Please reconcile my signed pricing terms to the last twelve months of charges, and separately identify product costs, execution economics and third-party remuneration.',
          note: 'If something cannot be quantified precisely, ask for the methodology and the limitation — not a reassuring adjective.',
        }),
      },
      {
        vo: "If something cannot be quantified, ask for the methodology and the limitation — not a reassuring adjective. But a transparent fee can still fund a misaligned incentive. That is test two.",
        pauseAfter: 560,
        dropOut: true,
        scene: P('bigLine', 'c2-big', {
          lines: ['A TRANSPARENT FEE', 'CAN STILL FUND A MISALIGNED INCENTIVE.'],
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'ch3',
    title: 'Test two · follow the money behind the recommendation',
    beats: [
      {
        vo: "The useful conflicts question is not \u201cdo you have conflicts\u201d \u2014 every model has incentives. The question is who gets paid, and how differently.",
        pauseAfter: 380,
        scene: P('host', 'c3-open', {
          stage: 'kclimb',
          gesture: 'present',
          expression: 'serious',
          entrance: 'walk',
          headline: 'EVERY MODEL HAS INCENTIVES.',
          sub: 'The useful question is who gets paid — and how differently.',
          kicker: 'test two · the incentives',
        }),
      },
      {
        vo: "Ask: \u201cWho gets paid if I accept this recommendation \u2014 and does anyone get paid differently if I choose the alternative?\u201d At two levels: the institution, and the individual.",
        pauseAfter: 410,
        voStyle: 'quote',
        scene: P('questionPlate', 'c3-question', {
          kicker: 'THE TWO-LEVEL QUESTION',
          q: 'Who gets paid if I accept this recommendation — and does anyone get paid differently if I choose the alternative?',
          note: 'Ask it at two levels: the institution, and the individual advising you.',
        }),
      },
      {
        vo: "Does the bank manufacture the fund, distribute it, act as principal on the trade — earn more from proprietary products, from deposits, from credit?",
        pauseAfter: 410,
        scene: P('moneyFlow', 'c3-flow', {
          title: 'Follow one recommendation through the chain',
          source: SOURCES.secStd,
          nodes: [
            // R8 (report Part 4 · feed-density pass, flaw DV-03): the chain's
            // evidence rides two-word kernels — the full who-does-what lives
            // in the narration; the card survives the 320px twin.
            { label: 'THE BANK', sub: 'manufactures · lends', tone: 'gold' },
            { label: 'THE FUND', sub: 'asset fees' },
            { label: 'THE TRADE', sub: 'principal · spread' },
            { label: 'YOU', sub: 'your decision', tone: 'up' },
          ],
          question: 'Who earns more if you accept — and who earns more if you choose the alternative?',
        }),
      },
      {
        vo: "None of that proves bad advice. In-house can be competitive; external expensive. Independence carries its own incentives \u2014 assets, leverage, complexity. \u201cIndependent\u201d is a claim to investigate, not a certificate of purity.",
        pauseAfter: 450,
        voStyle: 'calm',
        scene: P('host', 'c3-independent', {
          stage: 'kclimb',
          gesture: 'calm',
          // S8: the measured sit — "independent is a claim to investigate"
          // plays seated (entrance none: the cut lands him on the perch), the
          // rise at the beat's turn. A considered verdict gets a considered
          // staging.
          stageStyle: 'perch',
          entrance: 'none',
          headline: '"INDEPENDENT" IS A CLAIM —',
          sub: '…not a certificate of purity. In-house can be competitive; external can be expensive.',
        }),
      },
      {
        vo: "The legal label needs precision. An SEC-registered adviser owes a fiduciary duty — care and loyalty. A broker-dealer recommending to retail customers works under Regulation Best Interest: care, disclosure, conflict, compliance.",
        pauseAfter: 450,
        scene: P('standardCompare', 'c3-standards', {
          // U-9: chapter three's pattern interrupt — the silence window.
          dropOut: true,
          title: 'Two legal standards, two capacities',
          source: SOURCES.secStd,
          cols: [
            { title: 'Investment adviser', points: ['fiduciary duty', 'care + loyalty', 'SEC-registered'], tone: 'up' },
            { title: 'Broker-dealer', points: ['Regulation Best Interest', 'care · disclosure', 'conflict · compliance'], tone: 'neutral' },
          ],
          note: 'The standards are not interchangeable; the applicable duty depends on the service and capacity. Outside the U.S., rules differ again.',
        }),
      },
      {
        vo: "So ask: \u201cIn what capacity are you acting here, and what written standard applies?\u201d For a proprietary product, demand the comparison \u2014 costs, strategy, liquidity, risk \u2014 not a bigger sales shelf.",
        pauseAfter: 410,
        voStyle: 'quote',
        scene: P('questionPlate', 'c3-capacity', {
          kicker: 'THE CAPACITY QUESTION',
          q: 'In what legal capacity are you acting for this account and this recommendation, and what written standard applies?',
          note: 'Proprietary products: demand a comparison against credible external alternatives — not a bigger sales shelf.',
        }),
      },
      {
        vo: "Structured products deserve their own test: the SEC explains a note's estimated initial value is generally below its issue price \u2014 selling, structuring and hedging costs are included. Not automatically all profit; a question you should understand.",
        pauseAfter: 410,
        scene: P('noteAnatomy', 'c3-note', {
          title: 'The structured note, opened up',
          source: SOURCES.secNote,
          risks: ['what upside you give up', 'what barrier exposes principal', 'whether dividends are forgone', "the issuer's credit risk"],
        }),
      },
      {
        vo: "Ask what upside you give up, what barrier exposes principal, what issuer risk you take, what an early exit costs. \u201cPrincipal protected\u201d is not risk-free.",
        pauseAfter: 380,
        scene: P('host', 'c3-protected', {
          stage: 'kclimb',
          gesture: 'serious',
          headline: '"PRINCIPAL PROTECTED"',
          sub: '…is not the same as risk-free. Ask what an early exit costs.',
        }),
      },
      {
        vo: "Private markets need the same discipline: the complete fee waterfall — management, performance, expenses, feeder layers, hurdle, catch-up, clawback — and the exit: lock-ups, gates, suspensions.",
        pauseAfter: 410,
        scene: P('waterfall', 'c3-waterfall', {
          title: 'The complete fee waterfall',
          source: 'SEC Investor.gov · private-fund guidance',
          fees: [
            { label: 'Management fees' },
            { label: 'Performance fees' },
            { label: 'Fund expenses' },
            { label: 'Any feeder layer', tone: 'gold' },
            { label: 'Hurdle · catch-up · clawback' },
          ],
          terms: ['lock-ups', 'redemption gates', 'suspension provisions'],
        }),
      },
      {
        vo: "Exclusive access is not a suitable investment. The standard is conflicts identified, disclosed, genuinely managed \u2014 and a recommendation you can understand without the salesperson's conclusion.",
        pauseAfter: 560,
        dropOut: true,
        scene: P('bigLine', 'c3-big', {
          lines: ['EXCLUSIVE ACCESS', 'IS NOT A SUITABLE INVESTMENT.'],
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'ch4',
    title: 'Test three · audit the mandate before the return',
    beats: [
      {
        vo: "A portfolio can beat the wrong benchmark and still fail you.",
        pauseAfter: 410,
        voStyle: 'reveal',
        scene: P('host', 'c4-open', {
          stage: 'chartstand',
          gesture: 'present',
          entrance: 'walk',
          headline: 'THE WRONG BENCHMARK.',
          sub: 'You can win the wrong game completely.',
          kicker: 'test three · the mandate',
        }),
      },
      {
        vo: "Suppose the real job is funding an acquisition in eighteen months, reducing one-stock dependence, providing income in another currency. Beating a domestic equity index is not that assignment.",
        pauseAfter: 410,
        scene: P('host', 'c4-open', {
          stage: 'chartstand',
          gesture: 'present',
          // S8: the satchel rides this chapter walk-in too
          satchel: true,
          headline: 'THE REAL ASSIGNMENT',
          sub: 'Fund an acquisition in 18 months · reduce single-stock dependence · provide income in another currency.',
          // U-4 Patch B: the 13.3s hold's second layer — the assignment's
          // own deadline, the number the narration names.
          cutaway: { value: '18 months', label: 'the deadline the mandate serves' },
        }),
      },
      // U-01 cut map item 1: the mandate checklist merges into the c4-open
      // host group — the mandate is SPOKEN over the host, the separate
      // staging and its pause leave.
      // ED-01 (report flaw register · THE THIRD SAME-STAGING BEAT): the
      // trio shipped three consecutive stand/chartstand framings — the
      // anchor-rotation cap is 2. The mandate beat re-stages onto the
      // perch (the rig's shipped sit-pair): stand → stand → SIT, one
      // staging per beat, the 'next 10s looks like the last' tell dies
      // (benchmark: How Money Works — every few seconds a new visual state).
      {
        vo: "Write the mandate in plain language: liquidity, spending, tax constraints, acceptable losses, concentration and borrowing limits — and the currency success is measured in.",
        pauseAfter: 380,
        scene: P('host', 'c4-open', {
          stageStyle: 'perch',
          stage: 'chartstand',
          gesture: 'serious',
          headline: 'WRITE THE MANDATE\nIN PLAIN LANGUAGE.',
          sub: 'Liquidity · spending · tax · losses · concentration · borrowing · the currency of success.',
          // U-4 Patch B: the mandate beat's second layer — the constraint
          // count the narration walks through.
          cutaway: { value: '7', label: 'constraints the written mandate names' },
        }),
      },
      {
        vo: "Agree how performance is judged: a benchmark reflecting the real asset mix and currency; returns on a consistent basis — gross or net, stated; reinvestment, stated.",
        pauseAfter: 380,
        scene: P('host', 'c4-judging', {
          stage: 'spot',
          gesture: 'present',
          headline: 'HOW WILL PERFORMANCE BE JUDGED?',
          sub: 'A benchmark that reflects the real asset mix and currency exposure. Gross or net, stated. Reinvestment, stated.',
        }),
      },
      {
        vo: "CFA Institute's GIPS guidance stresses appropriate benchmarks and fair representation. A benchmark defines the job — it is not chosen after the result.",
        pauseAfter: 450,
        voStyle: 'quote',
        scene: P('quotePlate', 'c4-gips', {
          kicker: 'CFA Institute · GIPS benchmarks guidance',
          lines: [
            'A benchmark should define the job —',
            'not be chosen after the result',
            'to make the result look good.',
          ],
        }),
      },
      {
        vo: "Distinguish two questions. Time-weighted return: the management process, stripping your deposits and withdrawals. Money-weighted: your actual experience, timing and size included. Neither is better — they answer different questions.",
        pauseAfter: 410,
        scene: P('twrMwr', 'c4-twr', {
          title: 'TWR and MWR answer different questions',
          // U-10: the chapter-four satchel-open rides the first data beat.
          satchel: true,
          cols: [
            { tag: 'TWR', name: 'Time-weighted', answers: 'evaluates the management process', sub: 'strips out the effect of when you added or withdrew money', tone: 'up' },
            { tag: 'MWR', name: 'Money-weighted', answers: 'reflects your actual experience', sub: 'includes the timing and size of your cash flows', tone: 'gold' },
          ],
          note: 'Neither is universally better. Ask which one you are looking at, and why.',
        }),
      },
      {
        vo: "Look beyond the return: drawdowns, concentration, liquidity, the risks taken. Ask for a short attribution — allocation, selection, currency, fees. If the manager cannot explain the drivers, the return is doing too much of the talking.",
        pauseAfter: 410,
        scene: P('attributionBars', 'c4-attr', {
          title: 'Ask for the attribution',
          bars: [
            { label: 'asset allocation', pct: 42, tone: 'up' },
            { label: 'security selection', pct: 28 },
            { label: 'currency', pct: 18, tone: 'gold' },
            { label: 'fees', pct: 12, tone: 'down' },
          ],
          note: 'Illustrative split — the point is the question: if the drivers cannot be explained, the return is doing too much of the talking.',
        }),
      },
      {
        vo: "One bad year is not incompetence — sound strategies fall out of favor. Investigate persistent unexplained underperformance, mandate departures, risk you never agreed to.",
        pauseAfter: 410,
        voStyle: 'calm',
        scene: P('host', 'c4-badyear', {
          // U-9: chapter four's pattern interrupt — the silence window.
          dropOut: true,
          stage: 'spot',
          gesture: 'calm',
          headline: 'ONE BAD YEAR ≠ INCOMPETENCE.',
          sub: 'Investigate: persistent unexplained underperformance · mandate departures · risk you never agreed to.',
        }),
      },
      {
        vo: "Do not confuse customization with complexity. The FCA recognizes centralized investment propositions — and warns against forcing clients into them without weighing needs and costs.",
        pauseAfter: 410,
        scene: P('quotePlate', 'c4-fca', {
          kicker: 'UK FCA · centralized investment propositions',
          lines: [
            'A model portfolio can be efficient and well researched —',
            'and still be wrong if it is forced on you',
            'without considering individual needs and costs.',
          ],
        }),
      },
      {
        vo: "The right question is not \u201chow many bespoke holdings\u201d. It is: which constraints exist because of my circumstances \u2014 and what would change if they did? That leads to test four.",
        pauseAfter: 560,
        dropOut: true,
        scene: P('bigLine', 'c4-big', {
          lines: ['WHICH CONSTRAINTS EXIST', 'BECAUSE OF YOUR CIRCUMSTANCES?'],
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'ch5',
    title: 'Test four · ask personalization to produce evidence',
    beats: [
      // U-01 cut map item 2: five questionPlate beats -> three. The stress
      // question's content rides the strong/weak comparison that follows —
      // the second and fourth quote cards leave the film.
      {
        vo: "A strong answer draws on employer-stock exposure, a property purchase, business cash needs, tax residence, family governance, an unfunded commitment. A weak answer is a more senior banker — a service tier, not a strategy.",
        pauseAfter: 450,
        scene: P('strongWeak', 'c5-strongweak', {
          title: 'Strong answers vs a service tier',
          strong: ['employer-stock exposure', 'a future property purchase', 'business cash needs', 'tax residence · family governance'],
          weak: ['a more senior banker', 'a better lounge', 'a birthday card'],
          verdict: 'Seniority is a service tier — not a strategy.',
        }),
      },
      {
        vo: "Then ask what changed since the last review — and why. Not what the committee changed: what changed in your plan? Coordination leaves a trail: a decision, a reason, an owner, a deadline.",
        pauseAfter: 410,
        scene: P('host', 'c5-trail', {
          stage: 'spot',
          gesture: 'present',
          headline: 'THE TRAIL',
          sub: 'A decision · a reason · an owner · a deadline — for every personalized change.',
          kicker: 'what coordination leaves behind',
        }),
      },
      {
        vo: "If tax and estate planning are included, ask which external accountant or lawyer was contacted, what was resolved, what still needs doing. An introduction is access; implemented consistently across accounts is coordination. Different services.",
        pauseAfter: 410,
        scene: P('host', 'c5-access', {
          stage: 'spot',
          gesture: 'serious',
          headline: 'ACCESS ≠ COORDINATION.',
          sub: 'An introduction is access. Implemented consistently across accounts — that is coordination.',
        }),
      },
      {
        vo: "Selling a business: your lawyer designs the structure, your accountant models the tax, your banker manages the proceeds, your manager prepares for the cash. If the four never reconcile the timing \u2014 four opinions, not a plan.",
        pauseAfter: 410,
        scene: P('siloedAdvisers', 'c5-silos', {
          title: 'Four experts, one question',
          roles: [
            { label: 'YOUR LAWYER', does: 'designs the structure' },
            { label: 'YOUR ACCOUNTANT', does: 'models the tax' },
            { label: 'YOUR BANKER', does: 'manages the proceeds' },
            { label: 'YOUR INVESTMENT MANAGER', does: 'prepares for the cash' },
          ],
          ask: 'Ask who owns the consolidated implementation list. Then ask to see it.',
        }),
      },
      {
        vo: "Tax management needs evidence: which lots, what gains realized, losses harvested, household checks under your rules. A theoretical “tax alpha” number is not proof of your outcome.",
        pauseAfter: 450,
        scene: P('host', 'c5-tax', {
          // U-9: chapter five's pattern interrupt — the silence window.
          dropOut: true,
          stage: 'spot',
          gesture: 'calm',
          headline: '"TAX ALPHA" IS A CLAIM.',
          sub: 'Ask for lots, realizations, harvesting, household checks — your jurisdiction, your facts.',
        }),
      },
      {
        vo: "Test the information architecture: holdings, liabilities and commitments in one view? Values dated? Private assets separated? Secure export? Manual errors, stale data, unclear payment controls — operational risks, not aesthetics.",
        pauseAfter: 450,
        scene: P('checklistPlate', 'c5-info', {
          title: 'Test the information architecture',
          items: [
            'Holdings, liabilities, commitments — in one view?',
            'Values dated?',
            'Private assets separated from daily-priced?',
            'Secure export?',
            'Payment controls clear?',
          ],
        }),
      },
      {
        vo: "Clients increasingly use several providers: the share using only one firm fell from 39 percent in 2019 to 19 percent in 2025. That can be rational \u2014 lending, investments, administration, each at its best firm.",
        pauseAfter: 410,
        scene: P('trendBars', 'c5-trend', {
          title: 'The one-firm relationship is dissolving',
          kicker: 'HNWIs using only one firm',
          source: SOURCES.wwrHnwi,
          bars: [
            { year: '2019', pct: 39 },
            { year: '2025', pct: 19 },
          ],
          note: 'Survey findings, not a census — and multi-provider can be rational.',
        }),
      },
      {
        vo: "More specialists can mean duplicated fees, overlapping exposures, nobody seeing the whole sheet. You do not need one custodian \u2014 you need one coherent view. And consolidation has its own costs: taxes, exit fees, financing.",
        pauseAfter: 490,
        scene: P('host', 'c5-coherent', {
          stage: 'spot',
          gesture: 'present',
          headline: 'ONE COHERENT VIEW.',
          sub: 'Not necessarily one custodian — one view of risks and responsibilities. Consolidation has its own costs.',
        }),
      },
      {
        vo: "Personalization is not knowing your birthday. It is knowing what must not happen to your balance sheet — and organizing around that.",
        pauseAfter: 560,
        dropOut: true,
        scene: P('constraintMap', 'c5-map', {
          title: 'The constraint map',
          kicker: 'instead of a generic risk score',
          source: SOURCES.wwrHnwi,
          constraints: [
            { label: 'Concentration limits', sub: 'the single stock, the single currency' },
            { label: 'The liquidity date', sub: 'when cash is actually needed' },
            { label: 'Tax residence', sub: 'which rules actually apply' },
            { label: 'Liabilities', sub: 'lending covenants, calls' },
            { label: 'Commitments', sub: 'unfunded capital calls' },
            { label: 'Family responsibilities', sub: 'what the plan must protect' },
          ],
          note: 'The bank knowing what must NOT happen to your balance sheet — and organizing around it.',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'ch6',
    title: 'Test five · make sure the relationship survives stress',
    beats: [
      // U-01 cut map item 2 (continued): the stress question rides the
      // continuity checklist that answers it.
      // R-12 (market-standard visual audit — DUPLICATE BEAT REMOVAL, fixes
      // B-7): the second c6-check beat shipped the SAME five items on the
      // SAME staging — 26.7s of one framing with only tick marks changing.
      // Its narration folds into this beat (the sentences walk the rows via
      // the R-4b narrated-row tracker); the duplicate STAGING is gone and
      // the run saves ~11s of dead hold.
      // ED-02 (report flaw register · THE 26.4s SINGLE FRAMING): one beat
      // under the merged run predates the 12s cap's seam packing — after
      // the five ticks land (~14s) only washes and glints remain. The beat
      // seam-splits at the sentence boundary (the cap's own mechanism): two
      // framings, same sceneKey, the build replays as the narration turns
      // to the second half of the checklist (benchmark: How Money Works —
      // the 3-5s state cadence; the film's own 12s cap law).
      {
        vo: "Ask what matters when markets fall and your banker is on a plane: if you leave tomorrow, who decides, where is the mandate documented, who has authority to act? Can the backup locate your liquidity needs and restricted holdings?",
        pauseAfter: 410,
        scene: P('checklistPlate', 'c6-check', {
          title: 'Test continuity before you need it',
          items: [
            'The backup contact — by name',
            'The escalation route — in writing',
            'Investment authority — who holds it',
            'Payment verification — the secure process',
            'The institution’s records, not one person’s memory',
          ],
        }),
      },
      {
        vo: "Can your representative reach the right team? Is the knowledge in the records — or one person's memory? Test it before you need it.",
        pauseAfter: 410,
        scene: P('checklistPlate', 'c6-check', {
          title: 'Test continuity before you need it',
          items: [
            'The backup contact — by name',
            'The escalation route — in writing',
            'Investment authority — who holds it',
            'Payment verification — the secure process',
            'The institution’s records, not one person’s memory',
          ],
        }),
      },
      {
        vo: "For international families: which legal entity holds the relationship, which custody arrangement, which jurisdiction. A global brand is not a description of your protections.",
        pauseAfter: 380,
        scene: P('continuityMap', 'c6-map', {
          title: 'Draw the continuity map',
          source: SOURCES.masPb,
          spokes: [
            { label: 'PRIMARY RM', sub: 'day to day' },
            { label: 'BACKUP RM', sub: 'can locate liquidity + restricted holdings' },
            { label: 'INVESTMENT AUTHORITY', sub: 'who can act' },
            { label: 'CUSTODY ENTITY', sub: 'which legal entity, which jurisdiction' },
            { label: 'ESCALATION ROUTE', sub: 'who when it goes wrong' },
          ],
        }),
      },
      {
        vo: "Review the warning signs as a pattern: fees never reconciled, compensation that cannot be explained, a risk profile bent to fit the product, a benchmark that keeps changing, complexity instead of comparison, urgency bypassing documents.",
        pauseAfter: 410,
        scene: P('redFlags', 'c6-flags', {
          title: 'The pattern worth a review',
          kicker: 'investigate further',
          // R5 (report Part 4 · one adversarial body, flaw CD-01): the
          // banker whose pattern is under review stands at the wide rung,
          // mirrored to face the Counsellor across the flags.
          secondBody: 'banker',
          flags: [
            'Refusal to reconcile agreed fees with charges',
            'Compensation that cannot be explained',
            'A risk profile adjusted to fit the product',
            'A benchmark that keeps changing',
            'Complexity offered instead of a comparison',
            'Urgency used to bypass documents',
          ],
          note: 'Any one deserves a question. Several together deserve a formal review.',
        }),
      },
      {
        vo: "Or the assumption that every problem is solved by another product from the same institution. One deserves a question; several, a formal review. But the green flags matter just as much.",
        pauseAfter: 410,
        scene: P('host', 'c6-both', {
          // U-9: chapter six's pattern interrupt — the silence window.
          dropOut: true,
          stage: 'kflip',
          gesture: 'leanIn',
          headline: 'PATTERNS, NOT GOTCHAS.',
          sub: 'This is not a checklist for declaring every banker corrupt. The green flags matter just as much.',
        }),
      },
      {
        vo: "A banker who explains the economics clearly, compares outside alternatives, keeps your existing lawyer, documents conflicts, says when a product does not fit \u2014 and sometimes recommends doing nothing.",
        pauseAfter: 450,
        scene: P('greenFlags', 'c6-green', {
          title: 'The pattern test',
          cols: [
            {
              title: 'Investigate further',
              items: ['fees never reconciled', 'unexplained compensation', 'risk profile bends to the product'],
              tone: 'down',
            },
            {
              title: 'Evidence of good practice',
              items: ['explains the economics clearly', 'compares outside alternatives', 'keeps your existing lawyer', 'documents conflicts, changes process', 'sometimes recommends doing nothing'],
              tone: 'up',
            },
          ],
          verdict: 'Those are signs of advice — not distribution dressed up as advice.',
        }),
      },
      {
        vo: "Those are signs of advice, not distribution. The objective is not to catch someone out — it is to tell a relationship worth keeping from one you keep out of habit.",
        pauseAfter: 520,
        voStyle: 'calm',
        scene: P('host', 'c6-close', {
          stage: 'spot',
          gesture: 'close',
          headline: 'WORTH KEEPING, OR KEPT FROM HABIT?',
          sub: 'The objective is not to catch someone out. It is evidence for the decision.',
        }),
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  {
    id: 'ch7',
    title: 'The decision · renew, renegotiate, restructure or replace',
    beats: [
      {
        vo: "At the end, ask for a one-page renewal brief. Six things.",
        pauseAfter: 340,
        scene: P('host', 'c7-open', {
          stage: 'chartstand',
          gesture: 'present',
          entrance: 'walk',
          headline: 'THE ONE-PAGE BRIEF.',
          sub: 'Ask for it. Six things on one page.',
          kicker: 'the decision',
        }),
      },
      {
        vo: "The mandate. The services included. The reconciled cost and unquantified economics. The conflicts, managed. The evidence of personalized work. The unresolved issues \u2014 owner, date.",
        pauseAfter: 450,
        scene: P('renewalBrief', 'c7-brief', {
          title: 'Six things on the brief',
          items: [
            { label: 'The mandate' },
            { label: 'The services actually included' },
            { label: 'The reconciled cost', sub: '+ material unquantified economics' },
            { label: 'The conflicts', sub: 'and how they are managed' },
            { label: 'The evidence of personalized work' },
            { label: 'Unresolved issues', sub: 'with an owner and a date' },
          ],
        }),
      },
      {
        vo: "Then make one of four decisions. Renew — the relationship earns its cost. Renegotiate — the advice is valuable, the pricing or scope is wrong. Restructure — different jobs, different providers. Replace — the evidence, controls or alignment are not there.",
        pauseAfter: 490,
        dropOut: true,
        scene: P('fourDoors', 'c7-doors', {
          title: 'One of four decisions',
          doors: [
            { label: 'RENEW', because: 'the relationship demonstrably earns its cost', tone: 'up' },
            { label: 'RENEGOTIATE', because: 'the advice is valuable; the pricing or scope is wrong', tone: 'gold' },
            { label: 'RESTRUCTURE', because: 'different providers for different jobs; clearer separation', tone: 'neutral' },
            { label: 'REPLACE', because: 'the evidence, controls or alignment are not there', tone: 'down' },
          ],
        }),
      },
      {
        vo: "If you replace, compare the transition: in-kind transfers, unrealized gains, exit restrictions, custody, lending covenants. A lower fee is not a saving if the switch costs more than it saves.",
        pauseAfter: 410,
        scene: P('host', 'c7-transition', {
          stage: 'spot',
          gesture: 'serious',
          // S8: the counsel sit — the replace-transition warning plays
          // seated, the rise at the turn ("check in-kind transfers…")
          stageStyle: 'perch',
          entrance: 'none',
          headline: 'COMPARE THE TRANSITION.',
          sub: 'In-kind transfers · unrealized gains · exit restrictions · custody · lending covenants. A lower fee is not a saving if the switch costs more.',
        }),
      },
      {
        vo: "Save this framework. Send it to the person who joins you in that meeting \u2014 so you are not auditing different things.",
        pauseAfter: 410,
        scene: P('host', 'c7-save', {
          stage: 'spot',
          gesture: 'warm',
          // S8: the discount arithmetic — the retention-discount math plays
          // as a coin stack balanced on the palm (the counting beat the rig
          // certifies), ledger-governed.
          prop: 'coinStack',
          headline: 'SAVE IT. SEND IT.',
          sub: 'To the person who joins you in that meeting — so you are not auditing different things.',
        }),
      },
      {
        vo: "In the comments: which question goes on your agenda first — the cost, the incentive, the benchmark, the personalization, the continuity? No need to disclose your wealth, your bank or your portfolio.",
        pauseAfter: 490,
        scene: P('commentPrompt', 'c7-comments', {
          question: 'Which question goes on your agenda first?',
          sub: 'You do not have to disclose your wealth, your bank or your portfolio.',
          chips: ['the real cost', 'the incentive', 'the benchmark', 'the personalization', 'the continuity'],
        }),
      },
      // U-01 cut map item 3: three quotePlate beats -> two. THE POINT folds
      // into the closingPlate two-shot (the film's thesis line rides the
      // decision slam WITH its presenter — the audit's scene walk demanded
      // exactly this two-shot for c7-point).
      {
        vo: "Sometimes the answer is to pay less. Sometimes to unbundle. Sometimes to pay the premium — because the work genuinely earns it.",
        pauseAfter: 450,
        voStyle: 'calm',
        scene: P('host', 'c7-close', {
          stage: 'spot',
          gesture: 'heroPresent',
          headline: 'SOMETIMES THE ANSWER IS TO PAY LESS.',
          sub: 'Sometimes it is to unbundle. Sometimes it is to pay the premium — because the work genuinely earns it.',
          kicker: 'the point',
          // U-4 Patch B: the 18.1s close's second layer — the three answers
          // the narration just walked, as one plate.
          cutaway: { value: '3', label: 'answers: pay less · unbundle · the earned premium' },
        }),
      },
      {
        vo: "Make the premium a decision — not a default. Every basis point, and every decision, should have a job.",
        pauseAfter: 600,
        dropOut: true,
        voStyle: 'reveal',
        scene: P('closingPlate', 'c7-close', {
          lines: ['MAKE THE PREMIUM A DECISION —', 'NOT A DEFAULT.'],
          kicker: 'every basis point should have a job',
        }),
      },
      {
        vo: "If you want the audit kit \u2014 the brief, the written questions, the four-decision grid \u2014 that is next week's video. Subscribe, and see you in the next one.",
        pauseAfter: 300,
        scene: P('endScreen', 'c7-end', {}),
      },
    ],
  },
];

// ── Upload kit metadata (from the production script's packaging section) ──────
export const TITLE_OPTIONS = [
  'How to Audit Your Private Banker: 5 Tests Before You Renew',
  'Your Private Banker Works for You. Here\u2019s How to Check.',
  'The 5-Test Audit That Separates Genuine Advice from Expensive Familiarity',
];

export const DESCRIPTION_BODY =
  'Your private banker may be doing an excellent job — and you may still have no idea what you are paying for. This video walks through a five-test audit of the relationship: the real cost (billed, deducted, embedded, received), the incentives behind the recommendation, the mandate behind the returns, the evidence behind the personalization, and the continuity plan when markets fall.\n\nBuilt on primary sources: the SEC\u2019s fee guidance and the Wells Fargo billing settlement, SEC staff guidance on adviser and broker duties, structured-note disclosures, CFA Institute\u2019s GIPS benchmark guidance, the UK FCA\u2019s work on centralized investment propositions, and Capgemini\u2019s 2026 World Wealth Report. You leave with a one-page renewal brief and one of four decisions: renew, renegotiate, restructure, or replace.';

export const DESCRIPTION_TAIL =
  '\u26a0\ufe0f Educational content, not individualized investment, legal or tax advice. Fees, duties, client protections and product terms depend on jurisdiction, legal entity, client classification and contract. Review the actual documents with appropriately qualified independent professionals before acting.\n\nSubscribe for more private-wealth audits \u2192\n\n#PrivateBanking #WealthManagement #DueDiligence';

export const KEY_SOURCES_LINE =
  'SEC Investor.gov (fees bulletin · structured notes · Wells Fargo 2023-159) · SEC staff conflicts bulletin (2022) · MAS Private Banking Sales and Advisory Practices (2020) · CFA Institute GIPS benchmarks guidance · UK FCA FG12/16 · Capgemini World Wealth Report 2026';

export const TAGS = [
  'private banker audit', 'wealth manager fees', 'private banking fees', 'fiduciary vs suitability',
  'Regulation Best Interest', 'structured notes explained', 'fee reconciliation', 'wealth management due diligence',
  'private wealth review', 'renew renegotiate restructure replace', 'HNWI', 'financial advisor conflicts',
];

export const PINNED_COMMENT =
  'Which question goes on YOUR agenda first — the real cost, the incentive, the benchmark, the personalization, or the continuity? No need to disclose your wealth, your bank or your portfolio. The best audit questions from this thread will open the follow-up video.\n\nEvery source used, organized by test: [link]';

export const NEXT_VIDEO_DEFAULT =
  'From Fee Audit to Strategic Alignment: The Five Moves After Your Fee Audit — Part 2';

export const VIDEO_TITLE = 'How to Audit Your Private Banker: 5 Tests Before You Renew';

export function totalBeats(): number {
  return SCRIPT.reduce((n, c) => n + c.beats.length, 0);
}
