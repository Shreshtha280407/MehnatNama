# MehnatNama — Phase 1 Architecture

## Pipeline

```
Worker speech / typed text
  -> Speech transcription        (src/lib/speech)
  -> Intent interpretation       (src/lib/interpretation)
  -> Validated proposed action   (src/lib/validation, src/lib/conversation)
  -> Deterministic wage calc     (src/lib/money)
  -> Spoken + visual confirmation (src/components/conversation, src/lib/speech/synthesis.ts)
  -> Explicit approval           (CONFIRM_ACTION, gated by src/lib/conversation/stateMachine.ts)
  -> Local database transaction  (src/lib/storage)
  -> Updated ledger & balances   (src/lib/money/ledger.ts, src/components/ledger)
```

Each layer is independently unit-testable and has no hidden dependency on React — `src/hooks` is the
only place that wires them into component state.

## Module map

| Path | Responsibility |
| --- | --- |
| `src/lib/money` | Integer-paise arithmetic only. No floats. The single source of truth for earnings/outstanding math. |
| `src/lib/interpretation` | Deterministic pattern interpreter: number-word/Devanagari normalization, payer/quantity/rate/amount extraction, intent classification. Not an LLM. |
| `src/lib/conversation` | Pure state-machine reducer: `ConversationState` transitions, `PendingAction` lifecycle, correction merging, confirmation gating. |
| `src/lib/storage` | Dexie/IndexedDB schema + repository functions. `commitPendingAction` is the only place that writes confirmed data, inside one atomic transaction, idempotent on `operationId`. |
| `src/lib/speech` | `SpeechRecognitionProvider` / `TranscriptionProvider` / `InterpretationProvider` interfaces. The Web Speech API implementation requires no key; a future Groq provider can implement the same interfaces. |
| `src/lib/validation` | Zod schemas for every persisted/transient record. |
| `src/hooks` | `useSpeechRecognition` (mic plumbing) and `useConversationEngine` (orchestrates interpret → reduce → persist, the only impure glue code). |
| `src/components` | Mobile-first UI: `voice/`, `conversation/`, `ledger/`, `dashboard/`, `demo/`, `shared/`, `ui/`. |

## Why a `PendingAction` gate exists

No transcript is ever written directly to the database. Every create/payment/advance intent first
becomes a `PendingAction` with `proposedFields` and `missingFields`. The UI always shows the computed
preview before any write. `CONFIRM_ACTION` is the only event that can move state to `SAVING`, and the
reducer ignores further events while `SAVING` — combined with an `operationId`-keyed idempotency check
in `commitPendingAction`, a duplicate confirmation can never create a duplicate record.

## Provider interfaces (for Phase 2+)

`TranscriptionProvider` and `InterpretationProvider` (in `src/lib/speech/types.ts` and
`src/lib/interpretation/types.ts`) are designed so a server-side Groq Whisper transcription provider
and/or a Groq LLM interpretation provider can be added later without changing any caller — as long as
the LLM provider still never performs the final monetary arithmetic itself, per the hackathon's
hard constraint that money math is always deterministic.
