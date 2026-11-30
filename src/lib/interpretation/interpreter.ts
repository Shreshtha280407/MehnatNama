import type { ActionType, Payer, ProposedFields } from "@/types";
import { resolveRelativeDate, toIsoDate } from "@/lib/dates/dates";
import { MAX_REASONABLE_PAISE, parseRupeesToPaise } from "@/lib/money/money";
import { normalizeTranscript } from "./normalize";
import type { InterpretationContext, InterpretationProvider, InterpretationResult } from "./types";

const WORK_TYPE_KEYWORDS: Record<string, string> = {
  silai: "Stitching",
  stitching: "Stitching",
  kadhai: "Embroidery",
  embroidery: "Embroidery",
  bunai: "Knitting",
  knitting: "Knitting",
  kaatna: "Cutting",
  cutting: "Cutting",
};

const CONNECTOR_WORDS = new Set(["ke", "ka", "ki", "se"]);
const LEADING_STOPWORDS = new Set([
  "aaj",
  "kal",
  "mujhe",
  "mera",
  "meri",
  "unhone",
  "usne",
  "maine",
  "humein",
]);

const CANCEL_KEYWORDS = /\b(cancel|radd|rad|nahi\s*karo|no)\b/i;
const CONFIRM_AFFIRMATIVE = /\b(haan|han|yes|theek\s*hai|sahi\s*hai)\b/i;
const CONFIRM_ACTION_VERB = /\b(save|confirm|karo|kar\s*do|kardo)\b/i;
const EXPLICIT_SAVE_WORD = /\b(save|confirm)\b/i;
const MAX_CONFIRMATION_WORDS = 6;

/**
 * A real confirmation is a short, unambiguous phrase. "karo" / "kar do" by
 * themselves are too generic — they're the normal Hindi way to say "do X"
 * for almost any verb ("payment karo", "kaam karo"), not a dedicated
 * save-confirmation word. So a bare action verb only counts as confirmation
 * when paired with an explicit affirmative ("haan"/"yes"/"theek hai"), or
 * when the utterance contains the unambiguous word "save"/"confirm" itself.
 * Longer sentences are rejected outright, even if they happen to contain
 * "haan" and "karo" somewhere — those words being merely present in a longer
 * sentence about something else must never be read as permission to save.
 */
function isUnambiguousConfirmation(normalized: string): boolean {
  const wordCount = normalized.trim().split(/\s+/).filter(Boolean).length;
  if (wordCount === 0 || wordCount > MAX_CONFIRMATION_WORDS) return false;
  const hasAffirmative = CONFIRM_AFFIRMATIVE.test(normalized);
  const hasActionVerb = CONFIRM_ACTION_VERB.test(normalized);
  const hasExplicitSaveWord = EXPLICIT_SAVE_WORD.test(normalized);
  return (hasAffirmative && hasActionVerb) || hasExplicitSaveWord;
}

// Both capture groups allow an arbitrary decimal tail (\.\d+) so a number
// like "22.567" is captured WHOLE rather than being split mid-number by a
// regex that only expects integers — splitting it would silently read the
// amount as something else entirely (e.g. just "567"). Whether the decimal
// part is actually valid currency (1-2 digits) is checked afterwards by
// parseRupeesToPaise / the integer-only check in detectQuantity, which
// reject rather than guess when it isn't.
const QUANTITY_UNIT = /(\d+(?:\.\d+)?)\s*(pieces?|पीस|नग)\b/i;
const RUPEE_MENTION = /(\d+(?:\.\d+)?)\s*rupa(?:ye|iye|i|ya)?\b([^,.]{0,40})/gi;
const RATE_CONTEXT = /\bper\s*piece|\bek\s*piece\s*ke\b|\bprati\s*piece\b|प्रति\s*पीस/i;
const ADVANCE_CONTEXT = /\badvance\b|\bpeshgi\b|पेशगी/i;
const PAYMENT_CONTEXT = /\bmil\s*ga(?:ye|ya)\b|\bmila\b|\bmile\b|\bpayment\b|\breceived\b/i;

const RATE_CONTEXT_GLOBAL = /\bper\s*piece\b|\bek\s*piece\s*ke\b|\bprati\s*piece\b|प्रति\s*पीस/gi;
const RUPEE_MENTION_STRIP = /\d+(?:\.\d+)?\s*rupa(?:ye|iye|i|ya)?/gi;
const QUANTITY_UNIT_STRIP = /\d+(?:\.\d+)?\s*(?:pieces?|पीस|नग)/gi;

/** Removes numeric/rate/quantity phrases so they can never be mistaken for a payer name. */
function stripNumericNoise(text: string): string {
  return text
    .replace(RATE_CONTEXT_GLOBAL, " ")
    .replace(RUPEE_MENTION_STRIP, " ")
    .replace(QUANTITY_UNIT_STRIP, " ");
}

function findPayerMention(textInput: string): string | null {
  const text = stripNumericNoise(textInput);
  const regex = new RegExp(
    `\\b([a-zA-Zऀ-ॿ]+(?:\\s+(?:ji|garments|[a-zA-Zऀ-ॿ]+))?)\\s+(${[...CONNECTOR_WORDS].join("|")})\\b`,
    "i",
  );
  const match = text.match(regex);
  if (!match) return null;
  const candidateWords = match[1].trim().split(/\s+/);
  if (LEADING_STOPWORDS.has(candidateWords[0].toLowerCase())) {
    candidateWords.shift();
  }
  if (
    candidateWords.length > 1 &&
    candidateWords[candidateWords.length - 1].toLowerCase() === "ji"
  ) {
    candidateWords.pop();
  }
  if (candidateWords.length === 0) return null;
  const name = candidateWords.join(" ");
  if (/^\d+$/.test(name)) return null;
  return name
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function resolveKnownPayer(text: string, knownPayers: Payer[]): Payer | null {
  const lower = text.toLowerCase();
  for (const payer of knownPayers) {
    if (lower.includes(payer.displayName.toLowerCase())) return payer;
  }
  return null;
}

/**
 * Parses a matched rupee-amount token to exact integer paise, rejecting
 * (returning null) rather than guessing when the token has more than two
 * decimal digits (not a valid currency amount), or is unreasonably large
 * (almost certainly a misrecognition, not a real wage/payment).
 */
function parseExactRupeeToken(token: string): number | null {
  const paise = parseRupeesToPaise(token);
  if (paise === null || paise > MAX_REASONABLE_PAISE) return null;
  return paise;
}

function classifyRupeeMentions(text: string) {
  let ratePaise: number | null = null;
  let paymentPaise: number | null = null;
  let advancePaise: number | null = null;

  for (const match of text.matchAll(RUPEE_MENTION)) {
    const amountPaise = parseExactRupeeToken(match[1]);
    if (amountPaise === null) continue;
    const trailingContext = match[2] ?? "";

    if (RATE_CONTEXT.test(trailingContext)) {
      ratePaise = amountPaise;
    } else if (ADVANCE_CONTEXT.test(trailingContext)) {
      advancePaise = amountPaise;
    } else if (PAYMENT_CONTEXT.test(trailingContext) || ADVANCE_CONTEXT.test(text)) {
      if (ADVANCE_CONTEXT.test(text) && advancePaise === null && ratePaise !== null) {
        advancePaise = amountPaise;
      } else {
        paymentPaise = amountPaise;
      }
    } else {
      // Unclassified rupee mention with no rate context seen yet: treat as payment
      // only when nothing else claims it; otherwise it stays unclassified (ignored).
      if (paymentPaise === null && ratePaise === null) {
        paymentPaise = amountPaise;
      }
    }
  }

  return { ratePaise, paymentPaise, advancePaise };
}

/** Rejects (rather than truncates) a fractional piece count — "18.5 pieces" is not a valid quantity. */
function detectQuantity(text: string): number | null {
  const match = text.match(QUANTITY_UNIT);
  if (!match) return null;
  return /^\d+$/.test(match[1]) ? Number.parseInt(match[1], 10) : null;
}

function detectWorkType(text: string): string | null {
  for (const [keyword, label] of Object.entries(WORK_TYPE_KEYWORDS)) {
    if (new RegExp(`\\b${keyword}\\b`, "i").test(text)) return label;
  }
  return null;
}

function detectWorkDate(text: string, reference: Date): string {
  for (const phrase of ["aaj", "kal", "parso", "today", "yesterday"]) {
    if (new RegExp(`\\b${phrase}\\b`, "i").test(text)) {
      const resolved = resolveRelativeDate(phrase, reference);
      if (resolved) return resolved;
    }
  }
  return toIsoDate(reference);
}

function interpretCorrection(
  text: string,
  context: InterpretationContext,
): InterpretationResult | null {
  if (!context.pendingAction) return null;

  const rateMatch = text.match(/\brate\b[^0-9]*(\d+(?:\.\d+)?)[^0-9]*nahi[^0-9]*(\d+(?:\.\d+)?)/i);
  if (rateMatch) {
    const ratePaise = parseExactRupeeToken(rateMatch[2]);
    if (ratePaise !== null) {
      return buildResult("CORRECT_PENDING_ACTION", { ratePaise }, [], text, "rate-correction");
    }
  }

  const quantityMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:nahi|nahin)\s*,?\s*(\d+(?:\.\d+)?)\s*(pieces?|पीस)?/i);
  if (quantityMatch && /^\d+$/.test(quantityMatch[2])) {
    return buildResult(
      "CORRECT_PENDING_ACTION",
      { quantity: Number.parseInt(quantityMatch[2], 10) },
      [],
      text,
      "quantity-correction",
    );
  }

  const paymentMatch = text.match(/payment\b[^0-9]*(\d+(?:\.\d+)?)[^0-9]*nahi[^0-9]*(\d+(?:\.\d+)?)/i);
  if (paymentMatch) {
    const paymentAmountPaise = parseExactRupeeToken(paymentMatch[2]);
    if (paymentAmountPaise !== null) {
      return buildResult("CORRECT_PENDING_ACTION", { paymentAmountPaise }, [], text, "payment-correction");
    }
  }

  return null;
}

const BARE_NUMERIC_ANSWER =
  /^(\d+(?:\.\d+)?)\s*(?:rupaye|rupiye|rs\.?|₹|pieces?|per\s*piece|prati\s*piece)?\.?$/i;
const NUMERIC_FIELDS = new Set(["quantity", "ratePaise", "paymentAmountPaise", "advanceAmountPaise"]);

/**
 * A bare numeric answer like "22", "22.", "22 rupaye", or "16 pieces" —
 * nothing else in the utterance. Returns the raw digit string (not a parsed
 * number) so each caller can apply its own exact parsing/validation rule —
 * integer-only for a piece quantity, exact-decimal paise for money.
 */
function extractBareNumericAnswer(normalizedText: string): string | null {
  const match = normalizedText.trim().match(BARE_NUMERIC_ANSWER);
  return match ? match[1] : null;
}

/** A short, bare answer to "what's the payer's name?" with no connector word required. */
function extractBarePayerName(rawText: string): string | null {
  const trimmed = rawText.trim().replace(/[.?!]+$/, "");
  if (!trimmed || /^\d+$/.test(trimmed)) return null;
  const words = trimmed.split(/\s+/);
  // A real "just the name" answer is short; longer phrases are more likely
  // to be a full new sentence than a direct answer to "which payer?".
  if (words.length > 4) return null;
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

/**
 * When a PendingAction is CLARIFYING (one or more required fields are
 * missing) and the worker answers with a short follow-up — "22 rupaye per
 * piece", "Sharma Garments", just "16" — this merges the answer into the
 * EXISTING pending action instead of letting the generic classifier below
 * start a brand new, separately-incomplete action and lose what was already
 * captured. Returns null (falling through to normal classification) when:
 *   - there is no pending clarification to answer, or
 *   - the text contains a work-type keyword, which more likely means the
 *     worker is describing a whole new, different entry rather than
 *     answering the specific missing-field question.
 */
function interpretClarificationAnswer(
  rawText: string,
  normalized: string,
  context: InterpretationContext,
): InterpretationResult | null {
  const pending = context.pendingAction;
  if (!pending || pending.missingFields.length === 0) return null;
  if (detectWorkType(normalized) !== null) return null;

  const missingNumericCount = pending.missingFields.filter((f) => NUMERIC_FIELDS.has(f)).length;
  const allowBareNumericFallback = missingNumericCount === 1;
  const answered: ProposedFields = {};

  for (const field of pending.missingFields) {
    if (field === "payerName") {
      const known = resolveKnownPayer(rawText, context.knownPayers);
      const name = known?.displayName ?? findPayerMention(rawText) ?? extractBarePayerName(rawText);
      if (name) {
        answered.payerName = name;
        if (known) answered.payerId = known.id;
      }
    } else if (field === "quantity") {
      const viaUnit = detectQuantity(normalized);
      if (viaUnit !== null) {
        answered.quantity = viaUnit;
      } else if (allowBareNumericFallback) {
        const bare = extractBareNumericAnswer(normalized);
        if (bare !== null && /^\d+$/.test(bare)) answered.quantity = Number.parseInt(bare, 10);
      }
    } else if (field === "ratePaise") {
      const viaMention = classifyRupeeMentions(normalized).ratePaise;
      const bare = viaMention === null && allowBareNumericFallback ? extractBareNumericAnswer(normalized) : null;
      const value = viaMention ?? (bare !== null ? parseExactRupeeToken(bare) : null);
      if (value !== null) answered.ratePaise = value;
    } else if (field === "paymentAmountPaise") {
      const viaMention = classifyRupeeMentions(normalized).paymentPaise;
      const bare = viaMention === null && allowBareNumericFallback ? extractBareNumericAnswer(normalized) : null;
      const value = viaMention ?? (bare !== null ? parseExactRupeeToken(bare) : null);
      if (value !== null) answered.paymentAmountPaise = value;
    } else if (field === "advanceAmountPaise") {
      const viaMention = classifyRupeeMentions(normalized).advancePaise;
      const bare = viaMention === null && allowBareNumericFallback ? extractBareNumericAnswer(normalized) : null;
      const value = viaMention ?? (bare !== null ? parseExactRupeeToken(bare) : null);
      if (value !== null) answered.advanceAmountPaise = value;
    }
  }

  if (Object.keys(answered).length === 0) return null;
  return buildResult("CORRECT_PENDING_ACTION", answered, [], rawText, "clarification-answer");
}

function buildResult(
  actionType: ActionType,
  proposedFields: ProposedFields,
  missingFields: string[],
  rawText: string,
  matchedPattern: string,
): InterpretationResult {
  return { actionType, proposedFields, missingFields, rawText, matchedPattern };
}

export function interpretTranscript(
  rawText: string,
  context: InterpretationContext,
): InterpretationResult {
  const normalized = normalizeTranscript(rawText);

  const correction = interpretCorrection(normalized, context);
  if (correction) return correction;

  const hasCorrectionNumbers = /\d+\s*(?:nahi|nahin)\s*,?\s*\d+/i.test(normalized);

  if (!hasCorrectionNumbers && CANCEL_KEYWORDS.test(normalized)) {
    return buildResult("CANCEL_ACTION", {}, [], rawText, "cancel-keyword");
  }

  if (!hasCorrectionNumbers && isUnambiguousConfirmation(normalized)) {
    return buildResult("CONFIRM_ACTION", {}, [], rawText, "confirm-keyword");
  }

  if (/\bbaaki\b|बाकी/i.test(normalized) && /\bkitna\b|कितना/i.test(normalized)) {
    const payer = resolveKnownPayer(normalized, context.knownPayers) ?? null;
    const payerName = payer?.displayName ?? findPayerMention(rawText);
    return buildResult(
      "QUERY_BALANCE",
      { payerName: payerName ?? undefined, payerId: payer?.id },
      payerName ? [] : ["payerName"],
      rawText,
      "query-balance",
    );
  }

  if (/\b(banao|bana\s*do|banado)\b/i.test(normalized) && /hisaab|statement|हिसाब/i.test(normalized)) {
    return buildResult("GENERATE_STATEMENT", {}, [], rawText, "generate-statement");
  }

  if (/\bdikhao\b|दिखाओ/i.test(normalized) && /hisaab|kaam|history|हिसाब/i.test(normalized)) {
    return buildResult("QUERY_WORK_HISTORY", {}, [], rawText, "query-history");
  }

  const clarificationAnswer = interpretClarificationAnswer(rawText, normalized, context);
  if (clarificationAnswer) return clarificationAnswer;

  const quantity = detectQuantity(normalized);
  const { ratePaise, paymentPaise, advancePaise } = classifyRupeeMentions(normalized);
  const workType = detectWorkType(normalized);
  const payer = resolveKnownPayer(rawText, context.knownPayers);
  const payerName = payer?.displayName ?? findPayerMention(rawText);

  if (quantity !== null || ratePaise !== null) {
    const proposedFields: ProposedFields = {
      payerName: payerName ?? undefined,
      payerId: payer?.id,
      workType: workType ?? "Piece work",
      unit: "pieces",
      workDate: detectWorkDate(normalized, context.referenceDate),
    };
    const missingFields: string[] = [];

    if (quantity !== null) proposedFields.quantity = quantity;
    else missingFields.push("quantity");

    if (ratePaise !== null) proposedFields.ratePaise = ratePaise;
    else missingFields.push("ratePaise");

    if (!payerName) missingFields.push("payerName");

    if (paymentPaise !== null) proposedFields.paymentAmountPaise = paymentPaise;
    if (advancePaise !== null) proposedFields.advanceAmountPaise = advancePaise;

    return buildResult("CREATE_WORK_ENTRY", proposedFields, missingFields, rawText, "create-work-entry");
  }

  if (advancePaise !== null) {
    const missingFields = payerName ? [] : ["payerName"];
    return buildResult(
      "RECORD_ADVANCE",
      { payerName: payerName ?? undefined, payerId: payer?.id, advanceAmountPaise: advancePaise },
      missingFields,
      rawText,
      "record-advance",
    );
  }

  if (paymentPaise !== null) {
    const missingFields = payerName ? [] : ["payerName"];
    return buildResult(
      "RECORD_PAYMENT",
      { payerName: payerName ?? undefined, payerId: payer?.id, paymentAmountPaise: paymentPaise },
      missingFields,
      rawText,
      "record-payment",
    );
  }

  return buildResult("UNKNOWN", {}, [], rawText, "unmatched");
}

export const deterministicInterpretationProvider: InterpretationProvider = {
  id: "deterministic-pattern-matcher",
  requiresApiKey: false,
  interpret: interpretTranscript,
};
