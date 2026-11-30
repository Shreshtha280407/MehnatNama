# MehnatNama (मेहनतनामा)

**Har Mehnat Ka Hisaab.** · Every Effort Counts. Every Rupee Matters.

A voice-first, worker-maintained earnings and payments ledger for piece-rate, home-based, and daily-wage workers in India. Built for the Scaler × Wispr Flow hackathon.

> **Important:** Records are entered and confirmed by the worker. MehnatNama does not independently verify work, wages, transfers, employer acknowledgements, or legal entitlement.

## What it does

A worker can speak or type a supported Hindi, Hinglish, or English command about piece-rate work, payments, or advances. The application interprets supported phrases using **deterministic patterns, not an LLM**, validates the proposed action, computes wages with integer-paise arithmetic, asks for corrections/clarification, and **only saves after explicit confirmation**. Saved records can be queried by payer and used to prepare payment statements.

**Workflow:** Speak/type → Interpret → Validate → Calculate → Correct/clarify → Confirm → Save → Query → Share.

## Implementation status (Phase 1 + Phase 1.5 + Phase 2)

- **Voice:** Web Speech API speech-recognition adapter with Hindi (`hi-IN`) and English (`en-IN`) selection, microphone-state handling, and typed-input fallback. Real microphone performance remains **unverified** until physical-device testing.
- **Interpretation:** A bounded, deterministic command interpreter supporting work entries, payments, advances, pending-action corrections, missing-field clarifications, balance/history queries, and statement requests. Unsupported/free-form utterances may not parse; the application asks for clarification rather than inventing values.
- **Money and confirmation:** Exact paise parser for rupee amounts (including supported decimals), validation at action and persistence boundaries, positive-amount constraints, explicit save confirmation, duplicate-save protection, and atomic storage transactions. Calculations are application code, not generated AI answers.
- **Private ledger:** Worker records stored in the current browser using Dexie/IndexedDB. Multi-payer balances, history search, date filters, and dispute flags (which do not alter financial totals).
- **Statements:** Hindi/English-labelled itemized statements, browser print/Save as PDF, and **user-initiated** WhatsApp text sharing. The WhatsApp action opens WhatsApp with prepared text; the user decides whether to send it. No server-based PDF generation is claimed.
- **Guided Demo:** Clearly scripted, **not live speech**. Uses its own `mehnatnama-demo` IndexedDB database; demo resets do not wipe the worker's real `mehnatnama` database.
- **Delete All My Records:** Separately labelled destructive control for the real worker database, requiring explicit UI confirmation. Unlike the demo reset, it is not demo-only.
- **Deployment readiness:** Dockerfile, Render Free blueprint, and `GET /api/healthz`. Deployment has not been verified on a public Render URL.
- **CI:** GitHub Actions validates installation, Vitest, lint, TypeScript, production build, then Docker build. Refer to the [Actions page](https://github.com/Shreshtha280407/MehnatNama/actions) for the **actual current result**; do not infer a successful deployment from a CI build.

See [architecture](docs/architecture.md) and [implementation status and release checklist](docs/implementation-status.md).

## Quick start

Requires Node.js 22 and npm.

```bash
npm ci
npm run dev
# http://localhost:3000
```

For a clean local release check:

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```

`next-env.d.ts` and some Next.js route types are generated; the root layout deliberately uses React's `ReactNode` instead of relying on a generated global type during clean-checkout CI.

### Docker

```bash
docker compose up --build
# http://localhost:3000
# http://localhost:3000/api/healthz
```

### Voice prerequisites and limitations

The Web Speech API is **browser-dependent**, may use an online recognition service, and may not work offline or on every Android browser. Microphone use requires a compatible browser, permission, and a secure context (HTTPS or localhost). Speech recognition and spoken-response synthesis are optional; **typing remains supported**.

No Groq API key is necessary for the current deterministic workflow. `GROQ_API_KEY` in [`.env.example`](.env.example) is an optional reserved configuration value: **the current application does not automatically switch to Groq simply because the key is set**. Never place real keys in the repository or browser code.

## Example commands

The following illustrate supported patterns, not unrestricted multilingual natural-language understanding.

```text
Aaj Sharma Garments ke 18 pieces silai kiye, 22 rupaye per piece, 150 rupaye mil gaye.
18 nahi, 16 pieces the.
Haan save karo.
Sharma Garments se kitna baaki hai?
Mera hisaab banao.
Sharma Garments se 150 rupaye payment mila.
Sharma Garments se 100 rupaye advance mila.
Rate 22 nahi 25 tha.
Nahi cancel karo.
```

For the example: 18 × ₹22 = ₹396 earned; ₹150 received gives ₹246 outstanding. Correcting the quantity to 16 before saving gives ₹352 earned and ₹202 outstanding. **These amounts are sample/demo data, not actual earnings.**

Supported numbers, Hindi word variants, date phrases, units, and command forms are intentionally bounded. Multiple employers in one sentence, unrestricted conversations, and some Hindi variants remain outside the supported scope. Do not assume any particular utterance will be transcribed correctly without an actual device test.

## Tests

```bash
npm test
npm run test:watch
```

The Phase 1.5 + Phase 2 GitHub Actions run on 30 November 2026 reported **105 passing tests across 14 files**, while the TypeScript job failed on a clean-checkout generated `LayoutProps` type. The subsequent fix removes that generated-type dependency; consult the GitHub Actions page for its latest verification.

Automated tests do not substitute for physical-microphone, device-specific, or deployed-site acceptance tests.

## Data, privacy and exports

Work entries, payer names, transactions, and disputes are stored **locally in IndexedDB** in this browser profile. This is not cross-device synchronization or a server backup: clearing site data, switching browsers, or using private mode may remove or hide records. Do not use it as the sole archival copy of important financial records.

The app's ledger data is not intentionally uploaded to MehnatNama's server for persistence. However, **browser speech recognition may send audio to the browser vendor's service**, and WhatsApp sharing hands the selected text to WhatsApp only after the worker chooses to share it. The on-device-only statement applies to the **IndexedDB ledger**, not to all third-party services or speech processing.

Export/print functionality and user-directed WhatsApp sharing are not employer verification, legal evidence, bank integration, or automatic payment.

## Deployment

Render configuration lives in [`render.yaml`](render.yaml), targeting a free Docker web service with `/api/healthz` as its health check. Free services can spin down after inactivity and restart on demand. Browser financial data remains local; there is no persistent server-side store or account synchronization.

**Do not claim a public deployment, proven microphone accuracy, or a fully green release unless those have been independently checked.**

## Next steps

After CI is green: verify real Hindi/Hinglish microphone interaction on at least one laptop and Android phone, run production and accessibility checks, finish the mobile-first frontend, deploy to Render, and perform full Phase 3 release testing. See [the release checklist](docs/implementation-status.md).
