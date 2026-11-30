# MehnatNama — Implementation Status and Release Checklist

Updated: **30 November 2026**. This report distinguishes code present in GitHub from completed tests and still-unverified capabilities.

## Implemented on main as of `bb4a53dd`

| Area | Status | Evidence / caveat |
| --- | --- | --- |
| Phase 1: deterministic voice/typed-to-wage pipeline | Implemented | Typed-path integration exercised; speech recognizer's physical microphone path unverified |
| Phase 1.5: latest-callback speech events, safer confirmation, clarification, decimal validation | Implemented | Regression tests in `tests/` |
| Phase 2: multi-payer ledger, filters, dispute flags | Implemented | UI and storage code present |
| Phase 2: statement and sharing | Implemented | Browser Print/Save as PDF and user-triggered WhatsApp text; not a server-generated PDF |
| Demo data isolation | Implemented | Separate `mehnatnama-demo` vs `mehnatnama` IndexedDB |
| GitHub Actions (original Phase 2 push) | **Failed** | Run [46374816800](https://github.com/Shreshtha280407/MehnatNama/actions/runs/46374816800) had 105/105 passing tests, 14/14 suites, lint PASS, but TS2304 at `src/app/layout.tsx` (generated `LayoutProps` unavailable) |
| Clean-checkout type error | Fix proposed in current branch | Root layout now uses React `ReactNode` instead of generated `LayoutProps`. Must still confirm on a *new* GitHub CI run |
| Production build + Docker on new branch | **Not yet verified in GitHub CI** | The earlier failed run skipped these jobs; previous local build claims do not establish CI success |
| Actual microphone tests | **Unverified** | Required on supported laptop/mobile browser |
| Public Render deployment | **Unverified** | Docker/Render configuration exists, not evidence of a live production deployment |
| Cinematic landing and revised dashboard | **Not yet implemented** | Planned UI task after CI fix and basic real-mic smoke test |

## Release gate — before Phase 2.5 frontend redesign

- [ ] GitHub Actions `verify` job is green at the **latest pushed SHA**.
- [ ] GitHub Actions `docker` job is green at the same SHA.
- [ ] Verify that the speech capture lifecycle works with a real microphone and a supported browser. If hardware unavailable, label the gate as pending instead of blocking all UI planning.
- [ ] Confirm no accidental secret files in tracked source; `.env*` except `.env.example` is ignored.
- [ ] Confirm existing ledger records are preserved through deploy and frontend changes; no real-data reset during tests.

## Phase 2.5 — frontend task

Build an original, mobile-first MehnatNama landing and dashboard, using a dramatic storytelling intro only on suitable devices. Maintain direct access to the app, Hindi-first controls, legible totals, large buttons, accessible reduced-motion fallback, and low-bandwidth performance. Protect the existing state machine and IndexedDB data. Do not describe animated promotional visuals as live features.

## Phase 3 — final acceptance

- [ ] Real Hindi/Hinglish speech recordings with truth labels; record actual transcription and financial-field extraction accuracy.
- [ ] Test corrections, confirmations, repeated confirmations, unknown input, noisy environment and microphone-denied fallback.
- [ ] Test at least one real Android phone, narrow screen, low bandwidth and reduced-motion mode.
- [ ] Validate statement export/printing and privacy/dispute behavior.
- [ ] Deploy to Render Free only when authorized, check `/api/healthz`, HTTPS microphone permission, app behavior after idle spin-down, and no server-side storage assumptions.
- [ ] Save a screen-recorded, unedited real speech-to-balance demo; clearly label any scripted footage.
- [ ] Prepare final README, pitch, exact tested metrics, known limitations and judge walkthrough.

**Claims discipline:** 105 passing automated tests on the earlier Phase 2 push are confirmed by GitHub Actions. They do **not** prove live speech, a green CI release, or production deployment. Check [Actions](https://github.com/Shreshtha280407/MehnatNama/actions) for the current run before announcing release readiness.
