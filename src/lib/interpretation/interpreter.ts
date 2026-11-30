import type { ActionType, Payer, ProposedFields } from "@/types";
import { resolveRelativeDate, toIsoDate } from "@/lib/dates/dates";
import { rupeesToPaise } from "@/lib/money/money";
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
const CONFIRM_KEYWORDS = /\b(haan|han|yes|theek\s*hai|sahi\s*hai|confirm)\b/i;
const SAVE_KEYWORD = /\bsave\b|\bkar\s*do\b|\bkardo\b|\bkaro\b/i;
const QUANTITY_UNIT = /(\d+)\s*(pieces?|पीस|नग)\b/i;
const RUPEE_MENTION = /(\d+)\s*rupa(?:ye|iye|i|ya)?\b([^,.]{0,40})/gi;
const RATE_CONTEXT = /\bper\s*piece|\bek\s*piece\s*ke\b|\bprati\s*piece\b|प्रति\s*पीस/i;
const ADVANCE_CONTEXT = /\badvance\b|\bpeshgi\b|पेशगी/i;
const PAYMENT_CONTEXT = /\bmil\s*ga(?:ye|ya)\b|\bmila\b|\bmile\b|\bpayment\b|\breceived\b/i;

const RATE_CONTEXT_GLOBAL = /\bper\s*piece\b|\bek\s*piece\s*ke\b|\bprati\s*piece\b|प्रति\s*पीस/gi;
const RUPEE_MENTION_STRIP = /\d+\s*rupa(?:ye|iye|i|ya)?/gi;
const QUANTITY_UNIT_STRIP = /\d+\s*(?:pieces?|पीस|नग)/gi;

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

function classifyRupeeMentions(text: string) {
  let rateRupees: number | null = null;
  let paymentRupees: number | null = null;
  let advanceRupees: number | null = null;
  const consumedRanges: Array<[number, number]> = [];

  for (const match of text.matchAll(RUPEE_MENTION)) {
    const amount = Number.parseInt(match[1], 10);
    const trailingContext = match[2] ?? "";
    const start = match.index ?? 0;
    consumedRanges.push([start, start + match[0].length]);

    if (RATE_CONTEXT.test(trailingContext)) {
      rateRupees = amount;
    } else if (ADVANCE_CONTEXT.test(trailingContext)) {
      advanceRupees = amount;
    } else if (PAYMENT_CONTEXT.test(trailingContext) || ADVANCE_CONTEXT.test(text)) {
      if (ADVANCE_CONTEXT.test(text) && advanceRupees === null && rateRupees !== null) {
        advanceRupees = amount;
      } else {
        paymentRupees = amount;
      }
    } else {
      // Unclassified rupee mention with no rate context seen yet: treat as payment
      // only when nothing else claims it; otherwise it stays unclassified (ignored).
      if (paymentRupees === null && rateRupees === null) {
        paymentRupees = amount;
      }
    }
  }

  return { rateRupees, paymentRupees, advanceRupees };
}

function detectQuantity(text: string): number | null {
  const match = text.match(QUANTITY_UNIT);
  return match ? Number.parseInt(match[1], 10) : null;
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

  const rateMatch = text.match(/\brate\b[^0-9]*(\d+)[^0-9]*nahi[^0-9]*(\d+)/i);
  if (rateMatch) {
    return buildResult("CORRECT_PENDING_ACTION", { ratePaise: rupeesToPaise(Number.parseInt(rateMatch[2], 10)) }, [], text, "rate-correction");
  }

  const quantityMatch = text.match(/(\d+)\s*(?:nahi|nahin)\s*,?\s*(\d+)\s*(pieces?|पीस)?/i);
  if (quantityMatch) {
    return buildResult("CORRECT_PENDING_ACTION", { quantity: Number.parseInt(quantityMatch[2], 10) }, [], text, "quantity-correction");
  }

  const paymentMatch = text.match(/payment\b[^0-9]*(\d+)[^0-9]*nahi[^0-9]*(\d+)/i);
  if (paymentMatch) {
    return buildResult(
      "CORRECT_PENDING_ACTION",
      { paymentAmountPaise: rupeesToPaise(Number.parseInt(paymentMatch[2], 10)) },
      [],
      text,
      "payment-correction",
    );
  }

  return null;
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

  if (!hasCorrectionNumbers && (CONFIRM_KEYWORDS.test(normalized) || SAVE_KEYWORD.test(normalized))) {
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

  const quantity = detectQuantity(normalized);
  const { rateRupees, paymentRupees, advanceRupees } = classifyRupeeMentions(normalized);
  const workType = detectWorkType(normalized);
  const payer = resolveKnownPayer(rawText, context.knownPayers);
  const payerName = payer?.displayName ?? findPayerMention(rawText);

  if (quantity !== null || rateRupees !== null) {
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

    if (rateRupees !== null) proposedFields.ratePaise = rupeesToPaise(rateRupees);
    else missingFields.push("ratePaise");

    if (!payerName) missingFields.push("payerName");

    if (paymentRupees !== null) proposedFields.paymentAmountPaise = rupeesToPaise(paymentRupees);
    if (advanceRupees !== null) proposedFields.advanceAmountPaise = rupeesToPaise(advanceRupees);

    return buildResult("CREATE_WORK_ENTRY", proposedFields, missingFields, rawText, "create-work-entry");
  }

  if (advanceRupees !== null) {
    const missingFields = payerName ? [] : ["payerName"];
    return buildResult(
      "RECORD_ADVANCE",
      { payerName: payerName ?? undefined, payerId: payer?.id, advanceAmountPaise: rupeesToPaise(advanceRupees) },
      missingFields,
      rawText,
      "record-advance",
    );
  }

  if (paymentRupees !== null) {
    const missingFields = payerName ? [] : ["payerName"];
    return buildResult(
      "RECORD_PAYMENT",
      { payerName: payerName ?? undefined, payerId: payer?.id, paymentAmountPaise: rupeesToPaise(paymentRupees) },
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
