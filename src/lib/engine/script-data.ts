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
  wwr: 'Capgemini World Wealth Report 2026 · executive survey (144 responses, 10 markets)',
  wwrHnwi: 'Capgemini World Wealth Report 2026 · 6,510 HNWIs surveyed · January 2026',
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
      {
        vo: "Your private banker may be doing an excellent job. That is not the same as knowing what you are paying for.",
        pauseAfter: 600,
        voStyle: 'urgent',
        scene: P('invoiceHook', 'hook-invoice', { opening: true }),
      },
      {
        vo: "Before you look at your portfolio's return, ask for something most clients never see in one place: the economic invoice for the relationship.",
        pauseAfter: 550,
        scene: P('invoiceHook', 'hook-invoice'),
      },
      {
        vo: "Not necessarily a literal invoice. A reconciliation of what you paid directly, what was deducted inside your investments, what the institution earned from your transactions, and what anyone was paid to put those investments in front of you.",
        pauseAfter: 650,
        scene: P('invoiceHook', 'hook-invoice'),
      },
      {
        vo: "On a ten-million-dollar portfolio, half a percentage point is fifty thousand dollars a year at that portfolio value. That is not a rounding error.",
        pauseAfter: 700,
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
        vo: "It might be excellent value. It might buy coordinated tax planning, carefully structured financing, concentrated-stock risk management and access to specialists who actually work together.",
        pauseAfter: 500,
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
        vo: "Or it might buy a model portfolio, a quarterly meeting and a very good lunch. The percentage alone cannot tell you which.",
        pauseAfter: 650,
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
        vo: "Capgemini's 2026 World Wealth Report gives this conversation a useful starting point. Among traditional firms in its executive survey, 97 percent still segment clients primarily by wealth bands. Yet only 17 percent of the high-net-worth clients surveyed described their advisory experience as seamless and personalized.",
        pauseAfter: 650,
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
      {
        vo: "That does not diagnose your banker. It tells you that having enough assets to enter the private bank is not evidence that the service is built around your life.",
        pauseAfter: 550,
        voStyle: 'calm',
        scene: P('host', 'hook-notdiagnosis', {
          stage: 'spot',
          gesture: 'calm',
          headline: 'NOT A DIAGNOSIS.',
          sub: 'A starting point for the conversation — with evidence, not adjectives.',
        }),
      },
      {
        vo: "There is another number worth treating carefully. You may see headlines about 1.5 trillion dollars moving away from traditional wealth managers. Capgemini's underlying estimate is more nuanced: it describes new investable wealth that traditional firms failed to capture between 2022 and 2025. Their absolute assets under advice continued to grow.",
        pauseAfter: 650,
        scene: P('nuancePanel', 'hook-1p5tn', {
          title: 'Read the headline carefully',
          kicker: 'the $1.5 trillion claim',
          headline: '"$1.5 TRILLION ON THE MOVE"',
          nuance: 'Estimated uncaptured new assets under advice, 2022–2025 — not demonstrated net withdrawals. Absolute assets under advice kept growing.',
          note: 'Capgemini endnote 37: a conservative lower bound inside a modeled range.',
        }),
      },
      {
        vo: "So the important question is not automatically, \u201cShould I fire my bank?\u201d It is, \u201cDoes every part of this relationship still earn its place?\u201d",
        pauseAfter: 700,
        voStyle: 'reveal',
        scene: P('host', 'hook-earnplace', {
          stage: 'spot',
          gesture: 'heroPresent',
          headline: 'DOES EVERY PART\nSTILL EARN ITS PLACE?',
          sub: 'Not \u201cshould I fire my bank\u201d — that answer comes at the end, with evidence.',
        }),
      },
      {
        vo: "Here are five tests: the real cost, the incentives, the investment mandate, the evidence of personalization, and the resilience of the relationship.",
        pauseAfter: 600,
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
      {
        vo: "And at the end, you will have a one-page brief for deciding whether to renew, renegotiate, restructure—or replace.",
        pauseAfter: 750,
        voStyle: 'calm',
        scene: P('host', 'hook-promise', {
          stage: 'spot',
          gesture: 'close',
          headline: 'ONE PAGE AT THE END.',
          sub: 'Renew · renegotiate · restructure · or replace — with evidence for the choice.',
          kicker: 'the contract for the next 17 minutes',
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
        vo: "Start with twelve months of statements, the signed fee schedule and the investment agreement. Ask for the costs in separate layers.",
        pauseAfter: 500,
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
        vo: "First, what was actually debited from my accounts? Advisory fees, discretionary management fees, custody or administration charges, and any separately billed planning services.",
        pauseAfter: 450,
        scene: P('costStack', 'c2-stack', {
          title: 'The five layers to ask for',
          kicker: 'one at a time',
          source: SOURCES.secFees,
          layers: [
            { label: 'DIRECTLY DEBITED', sub: 'advisory · discretionary · custody · planning', tone: 'gold' },
          ],
          note: 'Recurring separate from one-off. Billed separate from estimated.',
        }),
      },
      {
        vo: "Second, what was deducted inside the investments? Fund operating expenses, manager fees, performance fees and any additional fee layer in a feeder fund or fund-of-funds structure.",
        pauseAfter: 450,
        scene: P('costStack', 'c2-stack', {
          layers: [
            { label: 'DIRECTLY DEBITED', sub: 'advisory · discretionary · custody · planning', tone: 'gold' },
            { label: 'DEDUCTED INSIDE PRODUCTS', sub: 'fund expenses · performance fees · feeder layers' },
          ],
        }),
      },
      {
        vo: "Third, what was embedded in execution? Commissions, bond markups or markdowns, transaction charges and foreign-exchange spreads.",
        pauseAfter: 450,
        scene: P('costStack', 'c2-stack', {
          layers: [
            { label: 'DIRECTLY DEBITED', sub: 'advisory · discretionary · custody · planning', tone: 'gold' },
            { label: 'DEDUCTED INSIDE PRODUCTS', sub: 'fund expenses · performance fees · feeder layers' },
            { label: 'EMBEDDED IN EXECUTION', sub: 'commissions · bond markups · FX spreads' },
          ],
        }),
      },
      {
        vo: "Fourth, what did the bank or adviser receive from someone else in connection with my holdings or transactions? Distribution payments, trailing commissions, placement economics, referral payments or other benefits, where applicable.",
        pauseAfter: 450,
        scene: P('costStack', 'c2-stack', {
          layers: [
            { label: 'DIRECTLY DEBITED', sub: 'advisory · discretionary · custody · planning', tone: 'gold' },
            { label: 'DEDUCTED INSIDE PRODUCTS', sub: 'fund expenses · performance fees · feeder layers' },
            { label: 'EMBEDDED IN EXECUTION', sub: 'commissions · bond markups · FX spreads' },
            { label: 'PAID BY THIRD PARTIES', sub: 'distribution · trailing · placement · referral' },
          ],
        }),
      },
      {
        vo: "Finally, show me the economics of cash and borrowing: the rate paid on my cash, the rate charged on my credit, and the associated fees and conditions.",
        pauseAfter: 550,
        scene: P('costStack', 'c2-stack', {
          layers: [
            { label: 'DIRECTLY DEBITED', sub: 'advisory · discretionary · custody · planning', tone: 'gold' },
            { label: 'DEDUCTED INSIDE PRODUCTS', sub: 'fund expenses · performance fees · feeder layers' },
            { label: 'EMBEDDED IN EXECUTION', sub: 'commissions · bond markups · FX spreads' },
            { label: 'PAID BY THIRD PARTIES', sub: 'distribution · trailing · placement · referral' },
            { label: 'FINANCING & CASH', sub: 'rate paid on cash · rate charged on credit · conditions', tone: 'up' },
          ],
        }),
      },
      {
        vo: "Keep recurring costs separate from one-off costs. Keep amounts actually billed separate from estimates of embedded economics. And do not subtract product expenses twice if your performance is already reported net of them.",
        pauseAfter: 500,
        scene: P('host', 'c2-keep', {
          stage: 'spot',
          gesture: 'present',
          headline: 'THREE DISCIPLINES',
          sub: 'Recurring ≠ one-off. Billed ≠ estimated. Never net twice.',
          kicker: 'the arithmetic rules',
        }),
      },
      {
        vo: "Then check the fee base. Are you charging me on cash? On assets financed with your loan? On assets held elsewhere? Are family accounts aggregated for pricing breakpoints, or priced separately? What valuation dates and billing periods apply, and what happens to prepaid fees if I leave?",
        pauseAfter: 550,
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
        vo: "A negotiated discount is only useful if the billing system actually applies it.",
        pauseAfter: 500,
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
        vo: "That is not a hypothetical concern. In 2023, the SEC said Wells Fargo advisory entities had overcharged more than 10,900 accounts by over 26.8 million dollars because agreed fee reductions were not correctly entered into billing systems. The firms settled without admitting or denying the SEC's charges. The SEC said affected account holders received approximately forty million dollars including interest.",
        pauseAfter: 650,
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
      {
        vo: "For foreign exchange, ask for the execution rate, the reference rate used, the spread and any additional charge. For lending, ask for the reference rate plus the contractual spread, fees, collateral haircuts and the conditions that can trigger a call.",
        pauseAfter: 500,
        scene: P('checklistPlate', 'c2-fxlend', {
          title: 'FX and lending, in writing',
          items: [
            'FX: execution rate · reference rate · the spread',
            'FX: any additional charge on top',
            'Lending: reference rate + contractual spread',
            'Lending: fees · collateral haircuts',
            'Lending: what triggers a call',
          ],
        }),
      },
      {
        vo: "A securities-backed loan can be a useful liquidity tool. It can also turn a temporary market decline into a forced sale. \u201cFlexible liquidity\u201d is not a complete risk assessment.",
        pauseAfter: 600,
        voStyle: 'calm',
        scene: P('host', 'c2-sbl', {
          stage: 'spot',
          gesture: 'serious',
          headline: '"FLEXIBLE LIQUIDITY"',
          sub: '…can turn a temporary decline into a forced sale. It is not a complete risk assessment.',
        }),
      },
      {
        vo: "The question to put in writing is: \u201cPlease reconcile my signed pricing terms to the last twelve months of charges, and separately identify product costs, execution economics and third-party remuneration associated with this relationship.\u201d",
        pauseAfter: 650,
        voStyle: 'quote',
        scene: P('questionPlate', 'c2-question', {
          kicker: 'PUT IT IN WRITING',
          q: 'Please reconcile my signed pricing terms to the last twelve months of charges, and separately identify product costs, execution economics and third-party remuneration.',
          note: 'If something cannot be quantified precisely, ask for the methodology and the limitation — not a reassuring adjective.',
        }),
      },
      {
        vo: "If something cannot be quantified precisely, ask for the methodology and the limitation — not a reassuring adjective. But a completely transparent fee can still fund an incentive you do not want. That is test two.",
        pauseAfter: 750,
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
        vo: "The most useful conflicts question is not, \u201cDo you have conflicts?\u201d Every business model has incentives.",
        pauseAfter: 500,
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
        vo: "Ask: \u201cWho gets paid if I accept this recommendation — and does anyone get paid differently if I choose the alternative?\u201d Ask it at two levels: the institution and the individual advising you.",
        pauseAfter: 550,
        voStyle: 'quote',
        scene: P('questionPlate', 'c3-question', {
          kicker: 'THE TWO-LEVEL QUESTION',
          q: 'Who gets paid if I accept this recommendation — and does anyone get paid differently if I choose the alternative?',
          note: 'Ask it at two levels: the institution, and the individual advising you.',
        }),
      },
      {
        vo: "Does the bank manufacture the fund? Does it distribute the private fund? Does it act as principal on the trade? Does it earn more from proprietary products, from keeping cash on deposit, or from extending credit?",
        pauseAfter: 550,
        scene: P('moneyFlow', 'c3-flow', {
          title: 'Follow one recommendation through the chain',
          source: SOURCES.secStd,
          nodes: [
            { label: 'THE BANK', sub: 'manufactures · distributes · lends', tone: 'gold' },
            { label: 'THE FUND', sub: 'fees on assets under management' },
            { label: 'THE TRADE', sub: 'principal or agency · the spread' },
            { label: 'YOU', sub: 'the recommendation lands here', tone: 'up' },
          ],
          question: 'Who earns more if you accept — and who earns more if you choose the alternative?',
        }),
      },
      {
        vo: "None of those facts, by itself, proves bad advice. An in-house fund can be competitive. An external fund can be expensive. An independent adviser can still have incentives to retain assets, use leverage or keep a relationship more complicated than it needs to be. \u201cIndependent\u201d is a claim to investigate, not a certificate of purity.",
        pauseAfter: 600,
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
        vo: "The legal label also needs precision. In the United States, an SEC-registered investment adviser owes a fiduciary duty that includes care and loyalty. A broker-dealer making recommendations to retail customers is subject to Regulation Best Interest, including care, disclosure, conflict and compliance obligations. The old shorthand that brokers merely have to meet a suitability test is no longer an adequate description.",
        pauseAfter: 600,
        scene: P('standardCompare', 'c3-standards', {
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
        vo: "So ask: \u201cIn what legal capacity are you acting for this account and this recommendation, and what written standard applies?\u201d For a proprietary investment, request a comparison with credible external alternatives: total costs, strategy, liquidity, risk and relevant performance — not simply a list of other products the bank happens to sell.",
        pauseAfter: 550,
        voStyle: 'quote',
        scene: P('questionPlate', 'c3-capacity', {
          kicker: 'THE CAPACITY QUESTION',
          q: 'In what legal capacity are you acting for this account and this recommendation, and what written standard applies?',
          note: 'Proprietary products: demand a comparison against credible external alternatives — not a bigger sales shelf.',
        }),
      },
      {
        vo: "\u201cOpen architecture\u201d should mean a meaningful selection process, not a larger sales shelf. Structured products deserve their own test. The SEC explains that a structured note's estimated initial value will generally be below its issue price because selling, structuring and hedging costs are included. That difference is not automatically all profit, but it is a question you should understand.",
        pauseAfter: 550,
        scene: P('noteAnatomy', 'c3-note', {
          title: 'The structured note, opened up',
          source: SOURCES.secNote,
          risks: ['what upside you give up', 'what barrier exposes principal', 'whether dividends are forgone', "the issuer's credit risk"],
        }),
      },
      {
        vo: "Ask what upside you give up, what barrier can expose your principal, whether you forgo dividends, what issuer credit risk you take, and what an early exit could cost. \u201cPrincipal protected,\u201d where offered, is not the same as risk-free.",
        pauseAfter: 500,
        scene: P('host', 'c3-protected', {
          stage: 'kclimb',
          gesture: 'serious',
          headline: '"PRINCIPAL PROTECTED"',
          sub: '…is not the same as risk-free. Ask what an early exit costs.',
        }),
      },
      {
        vo: "Private-market access needs the same discipline. Ask for the complete fee waterfall: management fees, performance fees, fund expenses, any feeder layer, the hurdle, catch-up and clawback provisions. Then ask when you can actually get money back: lock-ups, redemption gates and suspension provisions.",
        pauseAfter: 550,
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
        vo: "Exclusive access is not the same as a suitable investment. The standard is not \u201cno conflicts.\u201d It is conflicts identified, disclosed where required, and genuinely managed — and a recommendation you can understand without relying on the salesperson's conclusion.",
        pauseAfter: 750,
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
        pauseAfter: 550,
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
        vo: "Suppose your real job for the manager is to fund a business acquisition in eighteen months, reduce dependence on one listed company, and provide income in another currency. Beating a domestic equity index is not the same assignment.",
        pauseAfter: 550,
        scene: P('host', 'c4-open', {
          stage: 'chartstand',
          gesture: 'present',
          // S8: the satchel rides this chapter walk-in too
          satchel: true,
          headline: 'THE REAL ASSIGNMENT',
          sub: 'Fund an acquisition in 18 months · reduce single-stock dependence · provide income in another currency.',
        }),
      },
      {
        vo: "Before discussing performance, write down the mandate in plain language: required liquidity, spending needs, tax constraints, acceptable losses, concentration limits, borrowing limits and the currency in which success should be measured.",
        pauseAfter: 500,
        scene: P('checklistPlate', 'c4-mandate', {
          title: 'Write the mandate in plain language',
          items: [
            'Required liquidity',
            'Spending needs',
            'Tax constraints',
            'Acceptable losses',
            'Concentration limits',
            'Borrowing limits — and the currency of success',
          ],
        }),
      },
      {
        vo: "Then agree how performance will be judged. Use a benchmark that reflects the actual asset mix and currency exposure. Compare total returns on a consistent basis. Make clear whether the portfolio number is gross or net, which costs it includes, and whether dividends and interest are reinvested.",
        pauseAfter: 500,
        scene: P('host', 'c4-judging', {
          stage: 'spot',
          gesture: 'present',
          headline: 'HOW WILL PERFORMANCE BE JUDGED?',
          sub: 'A benchmark that reflects the real asset mix and currency exposure. Gross or net, stated. Reinvestment, stated.',
        }),
      },
      {
        vo: "CFA Institute's GIPS guidance emphasizes appropriate benchmarks, fair representation and disclosure of benchmark changes. A benchmark should define the job—not be chosen after the result to make the result look good.",
        pauseAfter: 600,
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
        vo: "For your own account, distinguish two questions. A time-weighted return helps evaluate the investment management process while reducing the effect of when you added or withdrew money. A money-weighted return reflects the timing and size of your actual cash flows. Neither is universally \u201cbetter\u201d; they answer different questions.",
        pauseAfter: 550,
        scene: P('twrMwr', 'c4-twr', {
          title: 'TWR and MWR answer different questions',
          cols: [
            { tag: 'TWR', name: 'Time-weighted', answers: 'evaluates the management process', sub: 'strips out the effect of when you added or withdrew money', tone: 'up' },
            { tag: 'MWR', name: 'Money-weighted', answers: 'reflects your actual experience', sub: 'includes the timing and size of your cash flows', tone: 'gold' },
          ],
          note: 'Neither is universally better. Ask which one you are looking at, and why.',
        }),
      },
      {
        vo: "Then look beyond the return number: drawdowns, concentration, liquidity and the risks taken to produce it. Ask for a short performance attribution as well: what came from asset allocation, security selection, currency and fees? If the manager cannot explain the main drivers of the result, the return number is doing too much of the talking.",
        pauseAfter: 550,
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
        vo: "One bad year does not establish incompetence. A strategy can be sound and temporarily out of favor. What deserves investigation is persistent, unexplained underperformance after comparable costs, repeated departures from the mandate, or risk that was never part of the agreement.",
        pauseAfter: 550,
        voStyle: 'calm',
        scene: P('host', 'c4-badyear', {
          stage: 'spot',
          gesture: 'calm',
          headline: 'ONE BAD YEAR ≠ INCOMPETENCE.',
          sub: 'Investigate: persistent unexplained underperformance · mandate departures · risk you never agreed to.',
        }),
      },
      {
        vo: "And do not confuse customization with complexity. A model portfolio can be efficient and well researched. The FCA has explicitly recognized benefits from centralized investment propositions, while warning against forcing clients into them without considering individual needs and costs.",
        pauseAfter: 550,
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
        vo: "The right question is not, \u201cHow many bespoke holdings do I have?\u201d It is, \u201cWhich constraints in this portfolio exist because of my circumstances — and what would be different if those circumstances changed?\u201d That question leads directly to the personalization test.",
        pauseAfter: 750,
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
      {
        vo: "Here is the question that cuts through the private-banking brochure: \u201cTell me three things about my financial life that change your recommendation compared with another client who has the same assets and the same risk score.\u201d",
        pauseAfter: 650,
        voStyle: 'quote',
        scene: P('questionPlate', 'c5-question', {
          kicker: 'THE QUESTION THAT CUTS THROUGH',
          q: 'Tell me three things about my financial life that change your recommendation, compared with another client who has the same assets and the same risk score.',
          note: 'Strong answers draw on employer-stock exposure, property timing, business cash needs, tax residence, family governance, unfunded commitments.',
        }),
      },
      {
        vo: "A strong answer might involve your employer-stock exposure, a future property purchase, business cash needs, tax residence, family governance or an unfunded private-market commitment. A weak answer is that you receive a more senior banker. Seniority is a service tier. It is not a strategy.",
        pauseAfter: 600,
        scene: P('strongWeak', 'c5-strongweak', {
          title: 'Strong answers vs a service tier',
          strong: ['employer-stock exposure', 'a future property purchase', 'business cash needs', 'tax residence · family governance'],
          weak: ['a more senior banker', 'a better lounge', 'a birthday card'],
          verdict: 'Seniority is a service tier — not a strategy.',
        }),
      },
      {
        vo: "Then ask what changed since the last review—and why. Not what the bank's investment committee changed. What changed in your plan? A genuinely coordinated relationship should leave a trail: a decision, a reason, an owner and a deadline.",
        pauseAfter: 550,
        scene: P('host', 'c5-trail', {
          stage: 'spot',
          gesture: 'present',
          headline: 'THE TRAIL',
          sub: 'A decision · a reason · an owner · a deadline — for every personalized change.',
          kicker: 'what coordination leaves behind',
        }),
      },
      {
        vo: "If your banker says tax and estate planning are included, ask which external accountant or lawyer was contacted, what issue was resolved, and what still needs implementation. An introduction to a specialist is access. Getting the specialist's recommendation implemented consistently across your accounts is coordination. Those are different services.",
        pauseAfter: 550,
        scene: P('host', 'c5-access', {
          stage: 'spot',
          gesture: 'serious',
          headline: 'ACCESS ≠ COORDINATION.',
          sub: 'An introduction is access. Implemented consistently across accounts — that is coordination.',
        }),
      },
      {
        vo: "Imagine you are selling a business. Your lawyer designs the transaction structure. Your accountant models the tax. Your banker manages the proceeds. Your investment manager prepares for the cash. If those four people never reconcile the timing, you have four expert opinions—not a coordinated plan.",
        pauseAfter: 550,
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
        vo: "Tax-aware management also needs evidence. Ask which tax lots were used, what gains were realized, how losses were harvested, and how purchases across your accounts and relevant household accounts were checked under the applicable rules. Do not accept a theoretical \u201ctax alpha\u201d number as proof of your actual outcome. And do not import a U.S. trust or tax strategy into a different country because it sounded sophisticated in a presentation.",
        pauseAfter: 600,
        scene: P('host', 'c5-tax', {
          stage: 'spot',
          gesture: 'calm',
          headline: '"TAX ALPHA" IS A CLAIM.',
          sub: 'Ask for lots, realizations, harvesting, household checks — your jurisdiction, your facts.',
        }),
      },
      {
        vo: "Now test the information architecture. Can the bank show your holdings, liabilities and commitments across the accounts it actually sees? Are values dated? Are private assets distinguished from daily-priced assets? Can you export the information securely? The digital experience does not need to imitate a consumer trading app. But repeated manual errors, stale data and unclear payment controls are operational risks—not aesthetic complaints.",
        pauseAfter: 600,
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
        vo: "This matters because clients increasingly use several providers. Capgemini reports that the share of surveyed HNWIs using only one firm fell from 39 percent in 2019 to 19 percent in 2025. That can be rational. One provider may be best at lending, another at investments, another at family-office administration.",
        pauseAfter: 550,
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
        vo: "But more specialists can also mean duplicated fees, overlapping exposures and nobody seeing the whole balance sheet. You do not necessarily need one custodian. You do need one coherent view of the risks and responsibilities. And consolidation is not automatically the answer: transferring assets can realize taxes, trigger exit costs or disturb financing arrangements.",
        pauseAfter: 650,
        scene: P('host', 'c5-coherent', {
          stage: 'spot',
          gesture: 'present',
          headline: 'ONE COHERENT VIEW.',
          sub: 'Not necessarily one custodian — one view of risks and responsibilities. Consolidation has its own costs.',
        }),
      },
      {
        vo: "Personalization is not the bank knowing your birthday. It is the bank knowing what must not happen to your balance sheet—and organizing the relationship around that.",
        pauseAfter: 750,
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
      {
        vo: "Now ask the question that matters when markets are falling and your relationship manager is on a plane: \u201cIf you leave tomorrow, who can make decisions, where is the mandate documented, and who has authority to act?\u201d",
        pauseAfter: 650,
        voStyle: 'quote',
        scene: P('questionPlate', 'c6-question', {
          kicker: 'THE STRESS QUESTION',
          q: 'If you leave tomorrow, who can make decisions, where is the mandate documented, and who has authority to act?',
          note: 'The question for the day markets fall — asked on a calm one.',
        }),
      },
      {
        vo: "Check the backup contact, escalation route, investment authority and secure payment-verification process. Test continuity before you need it. Can the backup locate your liquidity requirements and restricted holdings? Can your authorized representative reach the right team? Is the knowledge stored in the institution's records, or mostly in one person's memory?",
        pauseAfter: 550,
        scene: P('checklistPlate', 'c6-check', {
          title: 'Test continuity before you need it',
          items: [
            'The backup contact — by name',
            'The escalation route — in writing',
            'Investment authority — who holds it',
            'Payment verification — the secure process',
            'The institution\u2019s records, not one person\u2019s memory',
          ],
        }),
      },
      {
        vo: "For international families, identify the legal entity holding the relationship, the custody arrangement and the jurisdiction involved. A global brand is not itself a description of your legal protections.",
        pauseAfter: 500,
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
        vo: "Then review the warning signs as a pattern—not as a social-media checklist for declaring every banker corrupt. A refusal to reconcile agreed fees with actual charges. Compensation that cannot be explained. A risk profile adjusted to accommodate the product being sold. A performance comparison whose benchmark keeps changing without a clear explanation. Complexity offered instead of a comparison. Urgency used to bypass documents.",
        pauseAfter: 550,
        scene: P('redFlags', 'c6-flags', {
          title: 'The pattern worth a review',
          kicker: 'investigate further',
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
        vo: "Or the assumption that every problem is best solved by another product from the same institution. Any one of these deserves a question. Several together deserve a formal review. But the green flags matter just as much.",
        pauseAfter: 550,
        scene: P('host', 'c6-both', {
          stage: 'kflip',
          gesture: 'leanIn',
          headline: 'PATTERNS, NOT GOTCHAS.',
          sub: 'This is not a checklist for declaring every banker corrupt. The green flags matter just as much.',
        }),
      },
      {
        vo: "A banker who explains the economics clearly. Who compares outside alternatives. Who brings in your existing lawyer rather than automatically replacing them. Who documents a conflict and changes the process around it. Who tells you when a product does not fit. And who sometimes recommends doing nothing.",
        pauseAfter: 600,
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
        vo: "Those are signs of advice—not distribution dressed up as advice. The objective is not to catch someone out. It is to distinguish a relationship worth keeping from one you keep because changing it feels difficult.",
        pauseAfter: 700,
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
        vo: "At the end of the review, ask for a one-page renewal brief. It should contain six things.",
        pauseAfter: 450,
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
        vo: "The mandate. The services actually included. The reconciled cost and any material unquantified economics. The conflicts and how they are managed. The evidence of progress and personalized work. And the unresolved issues, with an owner and a date.",
        pauseAfter: 600,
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
        vo: "Then make one of four decisions. Renew, because the relationship demonstrably earns its cost. Renegotiate, because the advice is valuable but the pricing or service scope is wrong. Restructure, because different providers should handle different jobs—or because investment management, custody, lending and planning need clearer separation. Or replace, because the relationship cannot provide the evidence, controls or alignment you need.",
        pauseAfter: 650,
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
        vo: "If you replace, compare the transition—not just the new manager's pitch. Check in-kind transfer options, unrealized gains, product exit restrictions, custody arrangements and lending covenants. A lower headline fee is not a saving if the switch creates a larger tax bill or breaks a credit facility you still need.",
        pauseAfter: 550,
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
        vo: "Save this framework for your next review. Send it to the person who joins you in that meeting—your spouse, business partner or family-office principal—so you are not auditing different things.",
        pauseAfter: 550,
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
        vo: "And in the comments, leave the one question you would put on the agenda first: the real cost, the incentive, the benchmark, the personalization, or the continuity. You do not have to disclose your wealth, your bank or your portfolio.",
        pauseAfter: 650,
        scene: P('commentPrompt', 'c7-comments', {
          question: 'Which question goes on your agenda first?',
          sub: 'You do not have to disclose your wealth, your bank or your portfolio.',
          chips: ['the real cost', 'the incentive', 'the benchmark', 'the personalization', 'the continuity'],
        }),
      },
      {
        vo: "Because the point is not to prove that private banking is expensive. Sometimes the answer is to pay less. Sometimes it is to unbundle. Sometimes it is to pay the premium because the work genuinely earns it.",
        pauseAfter: 600,
        voStyle: 'calm',
        scene: P('quotePlate', 'c7-point', {
          kicker: 'THE POINT',
          lines: [
            'Sometimes the answer is to pay less.',
            'Sometimes it is to unbundle.',
            'Sometimes it is to pay the premium —',
            'because the work genuinely earns it.',
          ],
          soft: true,
        }),
      },
      {
        vo: "The point is to make the premium a decision—not a default. Every basis point, and every decision, should have a job.",
        pauseAfter: 800,
        dropOut: true,
        voStyle: 'reveal',
        scene: P('closingPlate', 'c7-close', {
          lines: ['MAKE THE PREMIUM A DECISION —', 'NOT A DEFAULT.'],
          kicker: 'every basis point should have a job',
        }),
      },
      {
        vo: "If you want the audit kit — the six-part brief, the written questions, and the four-decision grid in one printable page — that is next week's video. Subscribe if you want it in your feed. See you in the next one.",
        pauseAfter: 400,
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
  'The Private-Banker Audit Kit: the Six-Part Brief, the Written Questions, and the Four-Decision Grid (One Printable Page)';

export const VIDEO_TITLE = 'How to Audit Your Private Banker: 5 Tests Before You Renew';

export function totalBeats(): number {
  return SCRIPT.reduce((n, c) => n + c.beats.length, 0);
}
