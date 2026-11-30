# MehnatNama — Voice Evaluation (Phase 3)

**Status: Gate D (real microphone) = UNVERIFIED.**

No physical microphone was available in the sandboxed execution environment this Phase 3 session ran in. No audio was recorded, no speech was transcribed, and no accuracy percentage below is reported, because there is no real data to compute one from. This document is intentionally a protocol for the team to run on real hardware, not a report of results that don't exist.

Per the Phase 3 brief: typed-input and simulated-event testing of the speech *state machine* (stale-callback handling, duplicate-final-transcript prevention, language-lock during recording) was done via automated test (`tests/useSpeechRecognition.staleState.test.tsx`, part of the 109 passing tests — see `phase3-test-matrix.md`). That is **not** a substitute for real microphone transcription accuracy and must not be reported as one.

## What "automated-tested" vs "physically tested" means here

- **Automated-tested:** `useSpeechRecognition` and `webSpeechProvider` were exercised with a simulated `SpeechRecognition` event sequence in jsdom. This proves the React state machine reacts correctly to the *shape* of browser speech events (start → interim → final → end, plus error codes). It proves nothing about whether a real browser, on real hardware, in a real room, correctly transcribes Hindi/Hinglish/English speech.
- **Physically tested:** a human speaks into a real microphone on a real device running a real browser, and the resulting transcript/interpretation/calculation is recorded. **Zero trials of this kind were run in this session.**

## Manual hardware test protocol

Run this on at least one real device before claiming voice accuracy publicly or in a hackathon demo.

### 1. Device/browser matrix (fill in as tested)

| Priority | Platform | Browser | Mic | Tested? | Notes |
| --- | --- | --- | --- | --- | --- |
| 1 | Desktop (Linux/Windows/Mac) | Chrome/Chromium | Built-in or USB | ☐ | |
| 2 | Android phone | Chrome | Built-in | ☐ | |
| 3 | Any other supported browser | — | — | ☐ | |
| 4 | Unsupported browser (e.g. Firefox desktop) | Firefox | — | ☐ | Confirm typed-input fallback appears automatically |
| 5 | Permission-denied | Chrome | — | ☐ | Deny the mic prompt; confirm the "not-allowed" error copy and "Type instead" path both work |

### 2. Utterance set (≥20 trials; use this table as the recording sheet)

For each trial, fill in every column — do not report only the ones that succeeded.

| # | Ground-truth sentence (Hindi/Hinglish/English) | Recognized transcript | Expected intent | Expected fields | Actual intent | Actual fields | Clarification asked? | Saved? | Error / repro steps |
| - | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | "Aaj Sharma Garments ke 18 pieces silai kiye, 22 rupaye per piece, 150 rupaye mil gaye." | | CREATE_WORK_ENTRY | payer=Sharma Garments, qty=18, rate=₹22, payment=₹150 | | | | | |
| 2 | "18 nahi, 16 pieces the." (as a correction to #1) | | CORRECT_PENDING_ACTION | qty=16 | | | | | |
| 3 | "Haan save karo." | | CONFIRM_ACTION | — | | | | | |
| 4 | "Nahi, cancel karo." | | CANCEL_ACTION | — | | | | | |
| 5 | "Sharma Garments se kitna baaki hai?" | | QUERY_BALANCE | payer=Sharma Garments | | | | | |
| 6 | "Mera hisaab banao." | | GENERATE_STATEMENT | — | | | | | |
| 7 | "Aaj kaam dikhao." | | QUERY_WORK_HISTORY | — | | | | | |
| 8 | "Rate 22 nahi 22.50 tha." (decimal rate correction) | | CORRECT_PENDING_ACTION | rate=₹22.50 | | | | | |
| 9 | Hindi number words, e.g. "Bees pieces" (20) instead of digits | | — | qty=20 | | | | | |
| 10 | Devanagari numerals spoken/typed equivalent, e.g. "१८ pieces" | | — | qty=18 | | | | | |
| 11 | "500 rupaye advance mila." | | RECORD_ADVANCE | advance=₹500 | | | | | |
| 12 | "200 rupaye payment mila." | | RECORD_PAYMENT | payment=₹200 | | | | | |
| 13 | A full English sentence, e.g. "Today I did 10 pieces of stitching for Ramesh at 15 rupees each." | | CREATE_WORK_ENTRY | payer=Ramesh, qty=10, rate=₹15 | | | | | |
| 14 | Missing-payer follow-up: just say a name after being asked | | CORRECT_PENDING_ACTION | payerName | | | | | |
| 15 | Missing-quantity follow-up: just say "16" | | CORRECT_PENDING_ACTION | qty=16 | | | | | |
| 16 | Missing-rate follow-up: just say "22 rupaye" | | CORRECT_PENDING_ACTION | rate=₹22 | | | | | |
| 17 | Gibberish / off-topic sentence | | UNKNOWN | — | | | | | |
| 18 | "Kadhai ka kaam, 5 pieces, 40 rupaye per piece." (embroidery) | | CREATE_WORK_ENTRY | workType=Embroidery | | | | | |
| 19 | Same utterance #1, spoken by a second speaker | | CREATE_WORK_ENTRY | same fields | | | | | |
| 20 | Same utterance #1, spoken with fan/background noise | | CREATE_WORK_ENTRY | same fields | | | | | |

Add rows for any additional noise scenarios actually run (quiet room / fan / nearby conversation / street noise) and label each row with which condition it was recorded under. If a trial used a pre-recorded audio file played back through a microphone (rather than a live human voice), label that row **SIMULATED**, not real-world.

### 3. Metrics to compute once the table above is filled in (not before)

Report every metric with its denominator — "X/20," never a bare percentage.

- Speech transcription success rate = (trials with a non-empty, non-garbled transcript) / (total trials)
- Intent classification accuracy = (actual intent == expected intent) / (total trials)
- Quantity-field accuracy = (correct qty) / (trials where qty was expected)
- Rate-field accuracy = (correct rate) / (trials where rate was expected)
- Payment-field accuracy = (correct payment/advance) / (trials where one was expected)
- Full-command exact-match accuracy = (every field correct, nothing missing or extra) / (total trials)
- Incorrect-save count = entries saved with any wrong field, confirmed by the worker before being told it was wrong
- Correction success rate = (corrections that produced the expected final fields) / (correction trials attempted)

### 4. Targets (from the Phase 3 brief — do not relax these)

- 100% correct deterministic arithmetic on defined valid test cases (already met — see `phase3-release-report.md` §3; this is independent of transcription accuracy).
- Zero unconfirmed financial writes.
- Zero duplicate writes from repeated confirmation.
- Zero silently accepted malformed monetary inputs.
- High accuracy on the actual supported vocabulary — report the real number from the table above, not an estimate.

If any of these financial-safety targets fail on real hardware, that is a release blocker and must be fixed before claiming a PASS, regardless of how good transcription accuracy looks.
