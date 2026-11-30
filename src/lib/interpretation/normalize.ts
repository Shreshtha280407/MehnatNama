import { devanagariDigitsToAscii, parseNumberWordPhrase } from "./numberWords";

/**
 * Normalizes a raw transcript so every downstream pattern only needs to look
 * for ASCII digits: Devanagari digits are converted, and recognized
 * multi-word number phrases ("ek sau pachaas", "twenty two") are collapsed
 * into their digit form. Everything else about the text is left untouched.
 */
export function normalizeTranscript(raw: string): string {
  const withAsciiDigits = devanagariDigitsToAscii(raw.trim());
  const tokens = withAsciiDigits.split(/\s+/);
  const output: string[] = [];

  let i = 0;
  while (i < tokens.length) {
    // "ek piece ke" / "ek piece" is the idiomatic Hindi phrase for "per
    // piece" — a rate connector, not a standalone quantity of one. Leave the
    // bare word "ek" untouched here so downstream rate-pattern matching
    // (which looks for this exact phrase) still sees it.
    const currentLower = tokens[i].toLowerCase();
    const nextStripped = (tokens[i + 1] ?? "").toLowerCase().replace(/[,.?!]/g, "");
    if ((currentLower === "ek" || currentLower === "एक") && nextStripped.startsWith("piece")) {
      output.push(tokens[i]);
      i += 1;
      continue;
    }

    let matched = false;
    for (const windowSize of [3, 2, 1]) {
      if (i + windowSize > tokens.length) continue;
      const window = tokens.slice(i, i + windowSize).join(" ");
      // Strip only LEADING/TRAILING punctuation (sentence commas/periods
      // like the one in "16 pieces the."). Stripping periods anywhere in
      // the window would corrupt an internal decimal point — "22.50" must
      // never become "2250" (a 100x rate inflation).
      const stripped = window.replace(/^[,.?!]+/, "").replace(/[,.?!]+$/, "");
      const value = parseNumberWordPhrase(stripped);
      if (value !== null) {
        const trailingPunct = window.match(/[,.?!]+$/)?.[0] ?? "";
        output.push(`${value}${trailingPunct}`);
        i += windowSize;
        matched = true;
        break;
      }
    }
    if (!matched) {
      output.push(tokens[i]);
      i += 1;
    }
  }

  return output.join(" ");
}
