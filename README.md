# MehnatNama (मेहनतनामा)

**Har Mehnat Ka Hisaab.** · Every Effort Counts. Every Rupee Matters.

India's voice-first personal earnings and payment-record assistant for piece-rate, home-based, and
daily-wage workers. Built for the Scaler × Wispr Flow Hackathon.

> MehnatNama is a **worker-maintained financial record**, not independently verified proof of
> employment, payment, or legal entitlement.

## What it does

A worker speaks (or types) a sentence in Hindi, Hinglish, or English describing the work they did,
the rate agreed, and any payment received. MehnatNama extracts the details, calculates earnings and
outstanding balance with exact integer-paise arithmetic, asks for confirmation (and accepts spoken
corrections first), and only then saves it to a local, private ledger.

Pipeline: **Speak → Understand → Calculate → Correct → Confirm → Save → Query → Share.**

## Phase 1 status (this build)

This is Phase 1 of a 3-phase, ~12-hour build. Phase 1 delivers a complete, working vertical slice:

- Browser-based voice input (Web Speech API) with Hindi/English language selection, capability
  detection, and an honest unsupported-browser fallback.
- A typed-input fallback that runs through the **exact same** interpretation → validation →
  calculation → confirmation → persistence pipeline as voice.
- A deterministic, explicitly-scoped Hindi/Hinglish/English command interpreter (not an LLM) that
  recognizes the command set documented below.
- Exact integer-paise money math — quantities, rates, payments, and advances are never floating point.
- A conversation state machine (IDLE → LISTENING → … → SAVING → SUCCESS/ERROR) with an explicit
  `PendingAction` that gates every database write behind a spoken/typed confirmation.
- Local persistence via Dexie/IndexedDB, scoped to the browser, idempotent on confirmation.
- A mobile-first dashboard: voice input, live transcript, proposed-entry preview, confirm/cancel
  controls, saved ledger, and outstanding-balance summary per payer.
- A clearly labelled **Guided Demo** that replays a scripted conversation through the real pipeline.
- An automated test suite (Vitest) covering number normalization, money math, corrections,
  confirmation/cancellation, idempotent persistence, and the full end-to-end workflow.
- Docker + Render Free deployment config, buildable and runnable without any API key.

See [`docs/architecture.md`](docs/architecture.md) for the module layout and data flow, and
[`docs/phase1-report.md`](docs/phase1-report.md) for the detailed release-gate report.

## Running locally

```bash
npm install
npm run dev
# open http://localhost:3000
```

Voice input requires a browser with Web Speech API support (e.g. desktop Chrome) and microphone
permission, served over `http://localhost` or HTTPS. If unsupported, the app shows an honest message
and the typed-input box works identically.

## Tests

```bash
npm run test        # one-shot
npm run test:watch  # watch mode
```

## Production build

```bash
npm run build
npm run start
```

## Docker

```bash
docker compose up --build
# open http://localhost:3000
```

No `GROQ_API_KEY` is required to build, run, or demo the core workflow. `.env.example` documents the
one optional, server-side-only variable reserved for a future Groq-backed provider.

## Supported voice/typed commands (Phase 1)

- `Aaj <Payer> ke <N> pieces <silai/kadhai/...> kiye, <R> rupaye per piece[, <P> rupaye mil gaye].`
- `<N> piece banaye, <R> rupaye ek piece ke.`
- `<Payer> se <P> rupaye payment mila.`
- `<Payer> se <P> rupaye advance mila.`
- `<N> nahi, <M> pieces the.` (quantity correction on a pending action)
- `Rate <R1> nahi <R2> tha.` (rate correction on a pending action)
- `<Payer> se kitna baaki hai?`
- `Aaj ka hisaab dikhao.`
- `Mera hisaab banao.` / `Mera payment statement banao.`
- `Haan, save karo.` / `Nahi, cancel karo.`

Unknown or ambiguous speech returns an honest "didn't understand" response and asks the worker to
repeat or type instead — it never guesses a payer, quantity, rate, or amount.

## Deployment

Designed for Render Free (`render.yaml`), Docker-based, Singapore region, with `/api/healthz` as the
health-check path. Render Free can sleep after inactivity and cold-start on the next request — this
is expected and documented, not a bug. **No deployment has been performed from this session; deploying
requires explicit authorization.**

## Data & privacy

All data is stored locally in the browser's IndexedDB via Dexie — nothing is sent to a server, no
banking or UPI integration exists, and every write requires an explicit spoken/typed confirmation.
"Reset Demo Data" in the header is an explicit, confirmed action and is the only way data is ever
cleared.
