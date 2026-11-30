import { describe, expect, it } from "vitest";
import {
  computeGrossEarnedPaise,
  computeOutstandingPaise,
  formatPaiseAsRupees,
  parseRupeesToPaise,
  rupeesToPaise,
  sumPaise,
} from "@/lib/money/money";

describe("money: parsing rupees to paise without floating point", () => {
  it("parses whole rupee amounts", () => {
    expect(parseRupeesToPaise("22")).toBe(2200);
  });

  it("parses two-decimal rupee amounts exactly", () => {
    expect(parseRupeesToPaise("22.50")).toBe(2250);
    expect(parseRupeesToPaise("22.1")).toBe(2210);
  });

  it("rejects malformed amounts instead of guessing", () => {
    expect(parseRupeesToPaise("twenty two")).toBeNull();
    expect(parseRupeesToPaise("22.555")).toBeNull();
    expect(parseRupeesToPaise("")).toBeNull();
  });

  it("never drifts due to binary float representation", () => {
    // 0.1 + 0.2 !== 0.3 in IEEE754 — our parser must not go through that path.
    expect(rupeesToPaise(0.1)).toBe(10);
    expect(rupeesToPaise(2.2)).toBe(220);
  });
});

describe("money: piece-rate multiplication", () => {
  it("computes exact gross earnings for integer quantity x rate", () => {
    expect(computeGrossEarnedPaise(18, 2200)).toBe(39600); // 18 x ₹22 = ₹396
    expect(computeGrossEarnedPaise(16, 2200)).toBe(35200); // 16 x ₹22 = ₹352
  });

  it("rejects negative quantity or rate", () => {
    expect(() => computeGrossEarnedPaise(-1, 100)).toThrow();
    expect(() => computeGrossEarnedPaise(1, -100)).toThrow();
  });

  it("rejects non-integer paise values", () => {
    expect(() => computeGrossEarnedPaise(1, 22.5)).toThrow();
  });
});

describe("money: outstanding balance and negative-balance scenarios", () => {
  it("computes outstanding = earned - received", () => {
    expect(computeOutstandingPaise(39600, 15000)).toBe(24600); // ₹396 - ₹150 = ₹246
  });

  it("allows a negative outstanding balance when overpaid/advanced", () => {
    expect(computeOutstandingPaise(10000, 15000)).toBe(-5000);
  });

  it("sums a list of paise values without floating-point drift", () => {
    expect(sumPaise([39600, 15000, -5000])).toBe(49600);
    expect(sumPaise([])).toBe(0);
  });
});

describe("money: formatting", () => {
  it("formats whole rupee amounts without a decimal", () => {
    expect(formatPaiseAsRupees(39600)).toBe("₹396");
  });

  it("formats fractional paise with two decimals", () => {
    expect(formatPaiseAsRupees(2250)).toBe("₹22.50");
  });

  it("formats negative amounts with a leading minus", () => {
    expect(formatPaiseAsRupees(-5000)).toBe("-₹50");
  });
});
