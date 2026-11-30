/**
 * All money values in MehnatNama are represented as integer paise.
 * No floating-point arithmetic is ever used for money — this module is the
 * only place that is allowed to convert between a human rupee string and
 * the integer paise representation used everywhere else in the app.
 */

export type Paise = number;

/**
 * Parses a rupee amount written as a string (e.g. "22", "22.5", "22.50")
 * into integer paise without going through floating-point multiplication,
 * so values like 22.10 can never drift to 2209 due to binary float error.
 */
export function parseRupeesToPaise(input: string): Paise | null {
  const trimmed = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;

  const [wholePart, fractionPartRaw = ""] = trimmed.split(".");
  const fractionPart = fractionPartRaw.padEnd(2, "0").slice(0, 2);

  const whole = Number.parseInt(wholePart, 10);
  const fraction = Number.parseInt(fractionPart, 10);
  if (!Number.isFinite(whole) || !Number.isFinite(fraction)) return null;

  return whole * 100 + fraction;
}

export function rupeesToPaise(rupees: number): Paise {
  if (!Number.isFinite(rupees)) {
    throw new Error("Cannot convert non-finite rupee value to paise");
  }
  return parseRupeesToPaise(rupees.toFixed(2)) ?? 0;
}

export function paiseToRupees(paise: Paise): number {
  assertInteger(paise);
  return paise / 100;
}

export function formatPaiseAsRupees(paise: Paise): string {
  assertInteger(paise);
  const negative = paise < 0;
  const abs = Math.abs(paise);
  const whole = Math.trunc(abs / 100);
  const fraction = abs % 100;
  const wholeFormatted = whole.toLocaleString("en-IN");
  const amount =
    fraction === 0
      ? `₹${wholeFormatted}`
      : `₹${wholeFormatted}.${fraction.toString().padStart(2, "0")}`;
  return negative ? `-${amount}` : amount;
}

/** Quantity x unit rate, in integer paise. Both operands are assumed exact integers. */
export function computeGrossEarnedPaise(
  quantity: number,
  ratePaise: Paise,
): Paise {
  assertInteger(quantity);
  assertInteger(ratePaise);
  if (quantity < 0 || ratePaise < 0) {
    throw new Error("Quantity and rate must be non-negative");
  }
  return quantity * ratePaise;
}

export function sumPaise(values: Paise[]): Paise {
  return values.reduce((total, value) => {
    assertInteger(value);
    return total + value;
  }, 0);
}

/**
 * Outstanding balance = total earned (confirmed work) - total received
 * (payments + advances combined). Advances and payments both reduce the
 * same outstanding balance; they are never double-subtracted because each
 * real-world transfer of money is persisted as exactly one MoneyTransaction.
 * The result may be negative, meaning the worker has been paid or advanced
 * more than they have currently earned.
 */
export function computeOutstandingPaise(
  totalEarnedPaise: Paise,
  totalReceivedPaise: Paise,
): Paise {
  assertInteger(totalEarnedPaise);
  assertInteger(totalReceivedPaise);
  return totalEarnedPaise - totalReceivedPaise;
}

function assertInteger(value: number): void {
  if (!Number.isInteger(value)) {
    throw new Error(`Expected an integer paise value, received ${value}`);
  }
}
