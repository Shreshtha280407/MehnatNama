# MehnatNama — Architecture (Phase 1 + Phase 1.5 + Phase 2)

This document describes the *implemented* keyless workflow at the November 30, 2026 Phase 2 release candidate, not future AI integrations.

## Pipeline

```text
Worker speech (Web Speech API, where supported) or typed text
    ↓
Recognized transcript / typed command
    ↓
Deterministic intent interpreter (bounded Hindi/Hinglish/English patterns)
    ↓
Zod-backed numeric and required-field validation
    ↓
PendingAction and clarification/correction state machine
    ↓
Exact paise wage calculations and proposal preview
    ↓
Explicit worker confirmation or cancellation
    ↓
Idempotent atomic Dexie/IndexedDB commit
    ↓
Payer balances, searchable work/payment history, dispute flags, statements
```

No transcript is directly persisted as a financial record. `CONFIRM_ACTION` must transition a complete pending action to `SAVING`; `commitPendingAction` checks `operationId` for idempotency. Existing and proposed data use integer paise. The LLM is **not** involved in calculations and no LLM is required by the current application.

## Modules

| Path | Responsibility |
| --- | --- |
| `src/lib/interpretation/` | Deterministic command patterns, Hindi and Devanagari number normalization, payer/quantity/rate/payment extraction, restricted confirmation phrases, missing-field clarification |
| `src/lib/conversation/` | PendingAction reducer; isolated corrections; explicit confirmation, cancellation and query responses |
| `src/lib/money/` | Exact rupee-to-paise parsing, money arithmetic, payer balances, statement line items |
| `src/lib/validation/` | Zod schemas and additional financial-input checks |
| `src/lib/storage/` | Dexie database schema, atomic confirmed writes, payer and dispute records, isolated reset methods |
| `src/lib/speech/` | Web Speech recognition adapter, optional browser speech synthesis and provider interfaces |
| `src/hooks/` | State and storage orchestration, current-reference callback for speech events |
| `src/components/voice/` | Microphone controls, capability warnings and typed-input fallback |
| `src/components/ledger/` | Payer balances, searchable/date-filtered ledger, dispute UI and statement view |
| `src/components/demo/` | Scripted walkthrough on an independent demo database |
| `src/components/dashboard/` | App shell and integration of voice, statements, ledger and demo |

## Data separation and trust boundaries

- Real records use IndexedDB database **`mehnatnama`**; scripted demonstration uses independent **`mehnatnama-demo`**.
- Clearing demo records operates on the demo database; **Delete All My Records** intentionally deletes the worker database only after a separate confirmation step.
- Local IndexedDB is browser-profile data, **not a server backup or multi-device account**. Removing browser site data may remove entries.
- Speech recognition may use an external service chosen by the browser vendor. Local-only financial persistence **must not be confused with fully offline speech processing**.
- Statement PDF is generated through the browser's Print/Save as PDF experience; WhatsApp sharing is initiated by the user with a prepared message. Neither implies the employer validated a transaction.
- The `GROQ_API_KEY` variable is reserved for a possible future provider. Current implementation does not activate Groq processing merely because a variable exists.
- The application is not a payment service, employer authentication mechanism, or legal wage-dispute arbitrator.

## Confirm/correct example

```text
"Aaj Sharma Garments ke 18 pieces silai kiye, 22 rupaye per piece, 150 rupaye mil gaye."
→ proposal: ₹396 earned, ₹150 paid, ₹246 outstanding
"18 nahi, 16 pieces the."
→ proposal: ₹352 earned, ₹150 paid, ₹202 outstanding
"Haan save karo."
→ confirmed atomic save
"Sharma Garments se kitna baaki hai?"
→ current balance loaded from the saved ledger
```

Speech and typed paths use the same interpreter; real microphone behavior is **not verified** by typed-path or mocked speech tests.

## CI and deployment

`.github/workflows/ci.yml` runs, in order: `npm ci`, `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, followed by Docker build. The root layout accepts `ReactNode` directly because Next.js-generated `LayoutProps` may be unavailable before type generation on a clean checkout.

`Dockerfile` and `render.yaml` build a standalone Next.js application for a Render Free Docker service. `GET /api/healthz` is the configured health endpoint. No durable database runs in the Render container.

For actual release readiness and outstanding physical tests, see [implementation-status.md](implementation-status.md).
