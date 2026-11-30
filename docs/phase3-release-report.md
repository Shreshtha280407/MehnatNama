# MehnatNama — Phase 3 Release Report

**Date of execution:** 2026-11-30
**Source commit (HEAD = origin/main):** `4d50c5f6d34959827dc435554fa3306344e12529`
**Executed by:** Claude Code (Sonnet 5), acting as release engineer for this session only. No commit or push was made — see "Git operations" at the end of this report.
**Node:** v26.12.0 (local shell) / Node 22 (Docker image + GitHub Actions)
**npm:** 12.2.1

This report covers what was actually run and observed in this Phase 3 session. It does not repeat unchanged prior-phase findings as if freshly re-verified; where a check reused Phase 2 test infrastructure, that is stated.

## 1. Repository state at session start

- `git status --short`: clean, no untracked or modified files.
- Branch: `main`.
- `git fetch origin main` → local `HEAD` and `origin/main` are identical (`4d50c5f`). The repository has **not** advanced beyond the commit named in the task brief; no divergence to document.
- `.env` exists locally (gitignored, 69 bytes, holds a real `GROQ_API_KEY`). It is **not** tracked by git and **not** present in any commit. The code never reads `process.env` anywhere in `src/` (verified by grep), so this key is not wired into the keyless build at all — it is inert. No action needed; flagged only for completeness (see §9 Security).
- Seven PNG screenshots (`app-desktop.png`, `hero-desktop.png`, `landing*.png`, ~900 KB total) are tracked at the repo root from the prior "frontend designing" commit. These are design-review artifacts, not application assets — harmless but worth relocating to `docs/` or deleting in a future cleanup commit. Not changed in this session (no commit authorized).

## 2. Baseline verification (local re-run of the CI pipeline)

| Check | Command | Result |
| --- | --- | --- |
| Install | `npm ci` | Clean install, 442 packages, **0 vulnerabilities** |
| Unit/integration tests | `npm test` (vitest) | **15 test files, 109 tests — all passing**, 0 failed, 0 skipped |
| Lint | `npm run lint` | **0 errors, 0 warnings** |
| Type check | `npx tsc --noEmit` | **0 errors** |
| Production build | `npm run build` | Succeeds; all 8 routes compile (`/`, `/_not-found`, `/api/healthz`, `/app`, `/app/records`, `/app/records/[payerId]`, `/app/settings`, `/demo`) |

Cross-checked against the live GitHub Actions run named in the brief:

```
gh run view 46448347122 --repo Shreshtha280407/MehnatNama
✓ main CI · 46448347122
✓ Install, test, lint, typecheck, build (37s)
✓ Docker image build (52s)
```

Both jobs are green at exactly `4d50c5f`. **Gate A (Repository and CI) = PASS**, confirmed independently (not merely cited from the brief).

No test, lint, or type configuration was weakened to obtain these results — the commands above are the exact ones in `.github/workflows/ci.yml`.

## 3. Financial correctness and data-integrity audit (source review, no code changes)

Reviewed in full: `src/lib/money/money.ts`, `src/lib/money/ledger.ts`, `src/lib/validation/financialGuards.ts`, `src/lib/conversation/stateMachine.ts`, `src/lib/interpretation/interpreter.ts`, `src/lib/storage/repository.ts`, `src/lib/storage/db.ts`.

Findings: **no correctness bugs found.** Specifically verified by direct code trace (not just trusting test names):

- All money is integer paise; `parseRupeesToPaise` never routes a decimal through floating-point multiplication, and rejects (rather than rounds) more than 2 decimal digits.
- `computeGrossEarnedPaise`, `sumPaise`, `computeOutstandingPaise` all assert integer inputs and never silently coerce.
- Quantity/rate/amount are validated at **three independent trust boundaries**: `interpreter.ts` extraction, `stateMachine.ts` field sanitization (`sanitizeFields`), and `repository.ts` immediately before the Dexie write (`commitPendingAction`). A value that defeats the first two still throws at persistence rather than being written.
- `commitPendingAction` runs as a single atomic Dexie `rw` transaction across `payers/workEntries/transactions/corrections/committedOperations`, and is **idempotent by `operationId`** — a repeated confirm event returns the previously recorded result and writes nothing new.
- `computePayerBalance` only ever counts `status === "CONFIRMED"` work entries; a cancelled or still-pending entry never contributes to earnings.
- Dispute flags (`createDisputeFlag` / `resolveDisputeFlag`) only ever add/update a separate `disputeFlags` row — they cannot modify the underlying `WorkEntry`/`MoneyTransaction`.
- `resetAllData` is only ever called from an explicit user action (not referenced from any automatic code path) and wipes `committedOperations` along with the rest, so it cannot leave an inconsistent idempotency ledger behind.
- Demo (`mehnatnama-demo`) and real (`mehnatnama`) ledgers are two entirely separate Dexie/IndexedDB database instances (`db.ts`), not a shared store with a flag.

I manually traced the mandatory acceptance scenario (§4.1 of the brief) through `interpretTranscript` → `reduceTranscript` by hand against the actual regex/field logic, then confirmed it against the automated test that encodes the same scenario:

```
tests/integration.workflow.test.ts
  "reproduces the spec's worked example exactly"
  → step1: AWAITING_CONFIRMATION, ₹396 / ₹246, 0 entries persisted
  → step2 ("18 nahi, 16 pieces the."): ₹352 / ₹202, still 0 persisted
  → step3 ("Haan save karo."): exactly 1 work entry, quantity 16, grossEarnedPaise 35200
  → balance query: outstandingPaise 20200 (₹202)
  → statement query: contains both ₹352 and ₹202
```

This matches the brief's expected numbers exactly. **This is an automated test, run via `npm test` in this session — not a manual UI click-through** (the typed-browser and real-microphone legs of the same scenario are addressed in §5/§6 below).

Adversarial financial cases from the brief (`tests/financialBoundaries.test.ts`, `tests/money.test.ts`) were run, not just read: ₹22.50 parses to exactly 2250 paise (not 50, not 2250 rupees); ₹22.567 (3 decimals) is rejected as missing, not rounded; 18.5 pieces is rejected as missing, not truncated to 18; an amount over `MAX_REASONABLE_PAISE` (₹10,00,000) is rejected at both the interpreter and the state-machine trust boundary; a negative quantity/zero rate is rejected at pending-action creation; `commitPendingAction` throws rather than persisting a negative rate even when called directly with one.

**Gate B (Financial correctness) = PASS**, on automated evidence plus manual source trace. Not independently re-verified via live UI interaction in this session (Playwright browser automation did not complete — see §5).

## 4. Speech recognition resilience (source review)

Reviewed `src/hooks/useSpeechRecognition.ts`, `src/lib/speech/webSpeechProvider.ts`, `src/components/capture/RecordingPanel.tsx`.

- The stale-callback bug mentioned in the Phase 2 commit message is fixed via a ref (`onFinalTranscriptRef`) reassigned every render without retriggering the recognition-controller effect; covered by `tests/useSpeechRecognition.staleState.test.tsx`.
- `webSpeechProvider.ts` sets `recognition.continuous = false` and tracks a local `finalResultProcessed` flag inside `onresult`, so a single session can only ever deliver one final transcript to the app, even if the underlying browser event fires multiple result entries — this is the concrete mechanism preventing duplicate saves from one utterance.
- Interim transcripts are routed through a separate `interimTranscript` state and are never passed to `onFinalTranscript`, so they can never become a confirmed entry.
- `RecordingPanel.tsx` disables the language radio buttons (`languageLocked`) for the full `opening`/`listening`/`stopRequested` duration, directly satisfying "language setting must not change mid-recording," with a tooltip explaining why.
- `"aborted"` errors (caused by the app's own `stop()`/unmount) are treated as a clean idle transition, not surfaced as a user-facing error; `"no-speech"` gets a gentle retry UI; `not-allowed`, `audio-capture`, `network`, and `start-failed` each have distinct, honest error copy (none claims the issue is the user's fault when it's a browser/network condition).
- Typed input (`showTyped` / "Type instead") is always available and is forced on automatically when `capability.supported` is false, so a worker is never stuck if speech recognition is unavailable or fails.

No bugs found in this layer. **Gate C (voice engine automated lifecycle) = PASS** on source review plus the existing `useSpeechRecognition.staleState.test.tsx` regression test (run as part of §2). This gate is about the deterministic state-machine lifecycle, not transcription accuracy — see §6 for the real-microphone gate, which is separate and unverified.

## 5. Browser/UI automation — attempted, did not complete

A Playwright-driven click-through of the typed-input acceptance scenario, responsive-viewport check (360/390/768/1280/1440px), and route-navigation smoke test were attempted against the production build running locally (`npm start` on port 3200, confirmed healthy via `curl /api/healthz`). The Playwright MCP browser tool hung indefinitely on `browser_navigate` and was stopped after a 60s+ wait with no response; it did not error cleanly, it simply never returned. This is disclosed rather than silently skipped or faked.

**What was verified instead, as a substitute, using plain HTTP:**

```
curl -I http://localhost:3200/            → 200
curl -I http://localhost:3200/app         → 200
curl -I http://localhost:3200/demo        → 200
curl -I http://localhost:3200/app/records → 200
curl -I http://localhost:3200/app/settings→ 200
curl -I http://localhost:3200/app/records/doesnotexist → 200 (client-side route; missing-ID handling happens in the client component, not at the HTTP layer)
```

All routes serve successfully. This confirms the server renders every route without a 500/404 at the HTTP layer, but it is **not** equivalent to an interactive click-through, a visual responsive check, or a keyboard-navigation/axe-style accessibility audit. Those remain **not performed** in this session.

**Gate: full interactive browser E2E = UNVERIFIED in this session** (tooling failure, not a code defect). The jsdom-based component tests (`tests/uiKit.render.test.tsx`, `tests/stateMachine.test.ts`, etc., part of the 109 passing tests in §2) do exercise component rendering and state transitions, but under jsdom, not a real browser engine.

## 6. Real microphone testing — UNVERIFIED, no hardware available

This session ran in a sandboxed execution environment with no physical microphone attached and no ability to speak Hindi/Hinglish/English utterances into a real device. Per the brief's own instruction ("If no physical microphone is available, mark this gate UNVERIFIED and produce a short manual hardware test protocol"), this gate is marked **UNVERIFIED**, not PASS, and no accuracy percentages are reported — there is no real transcript data to compute them from. A full manual test protocol for the team to run on real hardware is in [`voice-evaluation.md`](voice-evaluation.md).

**Gate D (real microphone) = UNVERIFIED.**

## 7. Security and privacy audit

- `npm audit` (full and `--omit=dev`): **0 vulnerabilities**.
- Grepped `src/` for hardcoded API keys/secrets, `process.env` usage, `dangerouslySetInnerHTML`/`innerHTML`, analytics/tracker SDKs (`gtag`, `segment`, `mixpanel`, `sentry`, `posthog`), and outbound `fetch`/`XMLHttpRequest`/`axios` calls: **none found anywhere in the application source.** The app makes zero network calls of its own; the only possible outbound traffic is the browser's own Web Speech API implementation, which the README already discloses honestly (see below).
- `.env` (holding the real `GROQ_API_KEY`) is confirmed absent from git history (never committed) and absent from the built Docker image filesystem (`docker exec ... find / -iname '.env*'` returned nothing). `GROQ_API_KEY` as a *string* also does not appear anywhere in the saved image's layers (`docker save | strings | grep`, 0 matches). The key's value was never printed to any terminal output or file in this session.
- `README.md`'s privacy section (lines ~95–99) already states, accurately: ledger data is local-only in IndexedDB, browser speech recognition "may send audio to the browser vendor's service," and the on-device claim applies to the ledger, not to all third-party services. This matches what the code actually does. **No README correction was needed.**
- No cookies, no server-side session state, no user accounts, no third-party request destinations exist in this codebase to audit further.

**Gate I (Privacy and security) = PASS.**

## 8. Docker and production build

```
docker build -t mehnatnama:phase3-test .     → succeeds, ~97 MB content size
docker run -p 3100:3000 mehnatnama:phase3-test
curl /api/healthz  → {"status":"ok","service":"mehnatnama"}
curl -I /          → 200
curl -I /app        → 200
curl -I /demo       → 200
curl -I /app/records → 200
curl -I /app/settings → 200
docker exec ... whoami → nextjs   (confirmed non-root)
docker logs           → clean, no runtime errors
```

`.dockerignore` correctly excludes `node_modules`, `.next`, `.git`, `.env`/`.env.*` (keeping `.env.example`), and build artifacts. The multi-stage Dockerfile uses the Next.js standalone output, sets `HOSTNAME=0.0.0.0` and a default `PORT=3000` that Render overrides at runtime, and runs as a dedicated non-root `nextjs` user. No server-side writable-storage dependency exists (confirmed by source review — all persistence is IndexedDB, client-side).

**Gate F (Production build) = PASS.**

## 9. Render deployment

No Render CLI, no Render API token, and no connected Render session exist in this execution environment (checked: no `render` binary, no `RENDER_*` environment variables, no available MCP tool for Render). Per the brief's explicit instruction, this did not block the rest of the session's work, and no deployment was attempted or fabricated.

`render.yaml` was reviewed and is release-ready as written: Docker runtime, `plan: free`, `region: singapore`, `healthCheckPath: /api/healthz`, and `GROQ_API_KEY` declared `sync: false` (so it is never required and never auto-populated). See [`deployment-verification.md`](deployment-verification.md) for the exact manual steps to deploy this commit.

**Gate G (Render deployment) = BLOCKED** (access, not code).
**Gate H (Production end-to-end on the live URL) = BLOCKED**, as a direct consequence of Gate G.

## 10. Git operations

**No commit and no push were made in this session**, per explicit instruction. The working tree is unmodified except for the documentation files listed below, which have not been staged or committed. Exact commands to review and push them yourself are at the end of this report (see the chat response, not this file).

## 11. Summary of bugs found / fixed

**No functional bugs were found in this session.** The Phase 1.5/Phase 2 hardening already in `4d50c5f` covers every adversarial case the Phase 3 brief names (decimal precision, fractional quantities, overflow ceilings, negative/zero rejection, idempotent confirmation, stale-callback speech state, demo/real isolation). This session's job was independent verification, not remediation, and no release-blocking defect was found to fix. The only changes made are documentation (this file and three siblings, plus an accuracy update to `docs/implementation-status.md`) — zero application code was touched, consistent with "preserve the existing frontend/app" instructions.
