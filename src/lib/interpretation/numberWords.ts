/**
 * Converts Devanagari digits, and a bounded set of spoken Hindi/English
 * number words, into plain ASCII integers. This is intentionally a fixed
 * dictionary lookup — not a general NLU model — so its behavior is
 * predictable and testable.
 */

const DEVANAGARI_DIGITS: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

export function devanagariDigitsToAscii(input: string): string {
  return input.replace(/[०-९]/g, (digit) => DEVANAGARI_DIGITS[digit] ?? digit);
}

// Hindi number words 0-99, written both in common Latin transliteration and
// Devanagari script. Only a single canonical spelling per number is stored;
// recognizer output is matched case-insensitively against this table.
const HINDI_ONES_TO_NINETYNINE: Record<string, number> = {
  "शून्य": 0, shunya: 0,
  "एक": 1, ek: 1,
  "दो": 2, do: 2,
  "तीन": 3, teen: 3,
  "चार": 4, chaar: 4, char: 4,
  "पांच": 5, paanch: 5, panch: 5,
  "छह": 6, chhah: 6, che: 6,
  "सात": 7, saat: 7,
  "आठ": 8, aath: 8,
  "नौ": 9, nau: 9,
  "दस": 10, das: 10,
  "ग्यारह": 11, gyarah: 11,
  "बारह": 12, barah: 12,
  "तेरह": 13, terah: 13,
  "चौदह": 14, chaudah: 14,
  "पंद्रह": 15, pandrah: 15,
  "सोलह": 16, solah: 16,
  "सत्रह": 17, satrah: 17,
  "अठारह": 18, atthaarah: 18, atharah: 18,
  "उन्नीस": 19, unnees: 19,
  "बीस": 20, bees: 20,
  "इक्कीस": 21, ikkis: 21,
  "बाईस": 22, baais: 22, bais: 22,
  "तेईस": 23, teis: 23,
  "चौबीस": 24, chaubees: 24,
  "पच्चीस": 25, pachchis: 25, pachees: 25, pachhis: 25,
  "छब्बीस": 26, chhabbis: 26,
  "सत्ताईस": 27, sattais: 27,
  "अट्ठाईस": 28, atthais: 28,
  "उनतीस": 29, untis: 29,
  "तीस": 30, tees: 30,
  "चालीस": 40, chaalis: 40, chalis: 40,
  "पचास": 50, pachaas: 50, pachas: 50,
  "साठ": 60, saath: 60, sath: 60,
  "सत्तर": 70, sattar: 70,
  "अस्सी": 80, assi: 80,
  "नब्बे": 90, nabbe: 90,
};

const HINDI_MULTIPLIERS: Record<string, number> = {
  "सौ": 100, sau: 100,
  "हज़ार": 1000, "हजार": 1000, hazar: 1000, hazaar: 1000,
};

const HINDI_HALF_PREFIX = new Set(["dedh", "डेढ़", "ढाई", "dhai"]);
// dedh = 1.5x, dhai = 2.5x — common idiomatic multipliers before sau/hazar
const HINDI_HALF_VALUE: Record<string, number> = { dedh: 1.5, "डेढ़": 1.5, dhai: 2.5, "ढाई": 2.5 };

const ENGLISH_ONES: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19,
};

const ENGLISH_TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
};

/** Parses one whitespace-separated phrase (already lowercased) into a number, or null. */
export function parseNumberWordPhrase(phraseRaw: string): number | null {
  const phrase = devanagariDigitsToAscii(phraseRaw.trim().toLowerCase());
  if (/^\d+(\.\d+)?$/.test(phrase)) return Number.parseFloat(phrase);

  const tokens = phrase.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return null;

  // Hindi: "<half-prefix>? <ones>? <multiplier> <ones>?" e.g. "ek sau pachaas", "dedh sau"
  let total = 0;
  let matchedAny = false;
  let index = 0;
  let pendingMultiplierBase = 1;

  while (index < tokens.length) {
    const token = tokens[index];

    if (HINDI_HALF_PREFIX.has(token) && tokens[index + 1] in HINDI_MULTIPLIERS) {
      const multiplier = HINDI_MULTIPLIERS[tokens[index + 1]];
      total += HINDI_HALF_VALUE[token] * multiplier;
      matchedAny = true;
      index += 2;
      continue;
    }

    if (token in HINDI_MULTIPLIERS) {
      total += pendingMultiplierBase * HINDI_MULTIPLIERS[token];
      pendingMultiplierBase = 1;
      matchedAny = true;
      index += 1;
      continue;
    }

    if (token in HINDI_ONES_TO_NINETYNINE) {
      const value = HINDI_ONES_TO_NINETYNINE[token];
      if (index + 1 < tokens.length && tokens[index + 1] in HINDI_MULTIPLIERS) {
        pendingMultiplierBase = value;
      } else {
        total += value;
        matchedAny = true;
      }
      index += 1;
      continue;
    }

    if (token in ENGLISH_TENS) {
      let value = ENGLISH_TENS[token];
      if (index + 1 < tokens.length && tokens[index + 1] in ENGLISH_ONES) {
        value += ENGLISH_ONES[tokens[index + 1]];
        index += 1;
      }
      total += value;
      matchedAny = true;
      index += 1;
      continue;
    }

    if (token === "hundred") {
      total += pendingMultiplierBase * 100;
      pendingMultiplierBase = 1;
      matchedAny = true;
      index += 1;
      continue;
    }

    if (token in ENGLISH_ONES) {
      const value = ENGLISH_ONES[token];
      if (index + 1 < tokens.length && tokens[index + 1] === "hundred") {
        pendingMultiplierBase = value;
      } else {
        total += value;
        matchedAny = true;
      }
      index += 1;
      continue;
    }

    return null;
  }

  return matchedAny ? total : null;
}
