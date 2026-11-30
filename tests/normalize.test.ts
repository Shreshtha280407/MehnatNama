import { describe, expect, it } from "vitest";
import { normalizeTranscript } from "@/lib/interpretation/normalize";

describe("normalizeTranscript", () => {
  it("converts Devanagari digits to ASCII inline", () => {
    expect(normalizeTranscript("१८ pieces silai")).toBe("18 pieces silai");
  });

  it("collapses spoken Hindi number words into digits", () => {
    expect(normalizeTranscript("solah pieces")).toBe("16 pieces");
  });

  it("collapses spoken English number words into digits", () => {
    expect(normalizeTranscript("twenty two rupaye")).toBe("22 rupaye");
  });

  it("does NOT convert the idiomatic rate phrase 'ek piece ke'", () => {
    // Regression: "ek" here means "per" (as in "per piece"), not the
    // quantity one. Converting it to "1" breaks rate-pattern matching.
    const result = normalizeTranscript("22 rupaye ek piece ke.");
    expect(result).toContain("ek piece ke");
  });

  it("still converts a standalone 'ek' that is not followed by piece", () => {
    expect(normalizeTranscript("ek sau rupaye")).toBe("100 rupaye");
  });

  it("leaves plain digits unchanged", () => {
    expect(normalizeTranscript("18 pieces, 22 rupaye, 150 rupaye mil gaye.")).toBe(
      "18 pieces, 22 rupaye, 150 rupaye mil gaye.",
    );
  });
});
