# MehnatNama — Phase 3 Test Matrix

**Source commit:** `4d50c5f6d34959827dc435554fa3306344e12529`
**Command:** `npm test` (vitest run) — executed 2026-11-30
**Result:** 15 test files, 109 tests, **109 passed, 0 failed, 0 skipped**

This matrix lists every automated test file that exists and ran, grouped by the workflow area it covers, with an explicit column for whether each Phase 3 brief requirement is covered by an **automated test** vs. still **not automated** (and why). "Automated-tested" below means the test actually executed and passed in this session — it does not mean "physically tested" or "production-tested"; see `phase3-release-report.md` §5–6 for that distinction.

## Financial correctness and money math

| File | Covers | Status |
| --- | --- | --- |
| `money.test.ts` | Integer-paise parsing (no float drift), rejection of malformed decimals, gross-earned multiplication, negative/non-integer rejection, outstanding-balance math (including negative/overpaid), paise summation, rupee formatting (whole/fractional/negative) | Automated — PASS |
| `financialBoundaries.test.ts` | ₹22.50 exact parse (not ₹50/₹2250), 3-decimal rejection, fractional-piece rejection, over-ceiling rejection, zero-rate/negative-quantity rejection at the state-machine boundary, invalid-rate rejection at the persistence boundary | Automated — PASS |
| `ledger.test.ts` | Only `CONFIRMED` entries count toward earnings; cancelled entries excluded; payments+advances combine without double-counting; statement line items sorted by date with correct grand totals; empty-statement case | Automated — PASS |
| `storage.test.ts` | Atomic payer+entry+transaction creation; existing-payer reuse (no duplicate payer); idempotent confirmation by `operationId` (no duplicate record on repeat); persistence across a fresh DB handle (simulated reload); explicit-only demo/data reset; payment and advance counted separately, never double-counted | Automated — PASS |

## Conversation / interpretation pipeline

| File | Covers | Status |
| --- | --- | --- |
| `interpreter.test.ts` | Full combined-utterance extraction (payer+quantity+rate+payment), alternate rate phrasing, missing-rate flagging, honorific ("ji") stripping, known-payer resolution, standalone payment/advance classification, "never guess a rate" rule, UNKNOWN fallback, quantity/rate corrections, confirm/cancel recognition, balance/statement/history query recognition | Automated — PASS |
| `normalize.test.ts` | Devanagari-digit conversion, Hindi/English spoken-number collapsing, protecting the idiomatic "ek piece ke" rate phrase from being misread as the number 1 | Automated — PASS |
| `numberWords.test.ts` | Devanagari numerals, irregular Hindi tens, composed hundreds, idiomatic "dedh sau" (150), English ones/teens/tens/hundreds, null-not-guess on unrecognized input | Automated — PASS |
| `clarificationAnswers.test.ts` | Missing-rate/missing-payer follow-up answers merge into the existing pending action rather than starting a new one; bare numeric answers resolved only when unambiguous; guardrails against misreading "cancel karo" as a payer name or guessing between two missing numeric fields; a full new sentence is treated as a new entry, not absorbed | Automated — PASS |
| `confirmationRestriction.test.ts` | "Haan save karo" confirms; "Nahi cancel karo" cancels (not confirms); "Mera hisaab banao" generates a statement (not a confirmation); bare "Payment karo" does **not** confirm; "haan" appearing inside a longer unrelated sentence does **not** accidentally save; bare "karo" alone does not confirm; "Save karo" alone confirms via the explicit save word; a confirmation with no pending action cannot mutate storage | Automated — PASS |

## State machine and persistence safety

| File | Covers | Status |
| --- | --- | --- |
| `stateMachine.test.ts` | CLARIFYING vs AWAITING_CONFIRMATION transitions; corrections touch only the targeted field and record a before/after `CorrectionEvent`; confirmation is gated on zero missing fields; **repeated confirmation while already SAVING is a no-op** (duplicate-save guard); confirming with no pending action is a harmless no-op; pending action is cleared after success (no re-save); cancellation never persists; unknown input asks the user to repeat instead of erroring | Automated — PASS |
| `integration.workflow.test.ts` | The brief's mandatory end-to-end scenario, driven through `interpret → reduce → persist` exactly as the real UI hook does, across 5 sequential turns (create → correct → confirm → balance query → statement); a second scenario confirms a cancelled entry is never persisted | Automated — PASS |
| `demoDataIsolation.test.ts` | Resetting the demo database never touches the real database; the two are genuinely separate Dexie instances, not a shared store with a flag | Automated — PASS |
| `disputeFlags.test.ts` | Creating an OPEN dispute flag referencing a work entry; dispute creation does **not** alter the underlying quantity/rate/earned amount; empty dispute reason is rejected; resolving a dispute flips its status without touching the record | Automated — PASS |

## Speech lifecycle and UI rendering

| File | Covers | Status |
| --- | --- | --- |
| `useSpeechRecognition.staleState.test.tsx` | The Phase 1.5 stale-callback regression: a simulated voice session (create → correct → confirm → query) always reaches the *latest* conversation state, not whatever state existed when the recognition controller was first constructed | Automated — PASS |
| `uiKit.render.test.tsx` | `Money` component renders exact paise as en-IN rupees (never a rounded float); `Chip` always carries a visible text label (never color/icon alone — a baseline accessibility guarantee); `EntryReview` shows a "Not saved yet" chip whenever a pending action exists | Automated — PASS |

## Requirements from the Phase 3 brief and their automation status

| Brief requirement (§4–§8) | Automated? | Where / why not |
| --- | --- | --- |
| Main acceptance scenario (18→16 pieces, ₹22/piece, ₹150 payment) | Yes | `integration.workflow.test.ts` |
| New payer creation | Yes | `storage.test.ts` ("creates the payer, work entry, and payment transaction atomically") |
| Multiple entries / existing-payer reuse | Yes | `storage.test.ts` ("reuses an existing payer instead of creating a duplicate") |
| Separate payments vs. advances, no double-counting | Yes | `storage.test.ts`, `ledger.test.ts` |
| Corrections before confirmation | Yes | `stateMachine.test.ts`, `clarificationAnswers.test.ts`, `financialBoundaries.test.ts` |
| Cancellation before confirmation | Yes | `stateMachine.test.ts`, `integration.workflow.test.ts` |
| Missing payer/quantity/rate clarification | Yes | `clarificationAnswers.test.ts` |
| Balance queries / work-history / statement generation | Yes | `interpreter.test.ts`, `integration.workflow.test.ts`, `stateMachine.test.ts` |
| Repeated confirmation / interrupted save | Yes | `stateMachine.test.ts` ("ignores further transcripts while already SAVING"), `storage.test.ts` ("idempotent confirmation") |
| Invalid financial input (decimals, overflow, negative, fractional pieces) | Yes | `financialBoundaries.test.ts`, `money.test.ts` |
| Negative outstanding balance after overpayment | Yes | `money.test.ts` ("allows a negative outstanding balance when overpaid/advanced") |
| Browser refresh / persistence | Partially | `storage.test.ts` simulates a fresh DB handle re-open; a real browser-tab refresh was **not** exercised via Playwright this session (tool failure, see release report §5) |
| Route navigation with unsaved draft, dispute resolution | Partially | Dispute create/resolve is automated (`disputeFlags.test.ts`); draft-loss-on-navigation was **not** exercised via a real browser session this session |
| Record search / date filters | Not exercised this session | No dedicated test file found for search/filter UI in `tests/`; not covered by this pass — flagged as a gap, not claimed as passing |
| Real microphone (Hindi/Hinglish/English) | No | No physical microphone available this session — see `voice-evaluation.md` |
| Statement export / PDF / WhatsApp share | Not exercised this session | Browser print and `window.open`-based share are not unit-testable in jsdom and were not exercised via Playwright this session |
| Desktop/mobile responsive viewports (360/390/768/1280/1440) | Not exercised this session | Playwright viewport pass did not complete — see `phase3-release-report.md` §5 |

Where a row says "not exercised," that is a deliberate disclosure, not an oversight glossed over — do not read it as "passed."
