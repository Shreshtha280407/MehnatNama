/** Dates are always stored and compared as "YYYY-MM-DD" strings in local time. */

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

const RELATIVE_DATE_PHRASES: Record<string, number> = {
  aaj: 0,
  today: 0,
  "आज": 0,
  kal: -1,
  yesterday: -1,
  "कल": -1,
  parso: -2,
  "परसों": -2,
};

/** Returns an ISO date for a recognized relative-day phrase, or null if unrecognized. */
export function resolveRelativeDate(phrase: string, reference: Date): string | null {
  const key = phrase.trim().toLowerCase();
  if (!(key in RELATIVE_DATE_PHRASES)) return null;
  return toIsoDate(addDays(reference, RELATIVE_DATE_PHRASES[key]));
}

export function formatDateForDisplay(iso: string, language: "hi" | "en" = "en"): string {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString(language === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
