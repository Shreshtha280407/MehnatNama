import { describe, expect, it } from "vitest";
import { devanagariDigitsToAscii, parseNumberWordPhrase } from "@/lib/interpretation/numberWords";

describe("numberWords: Devanagari numerals", () => {
  it("converts Devanagari digits to ASCII", () => {
    expect(devanagariDigitsToAscii("१८")).toBe("18");
    expect(devanagariDigitsToAscii("२२")).toBe("22");
    expect(devanagariDigitsToAscii("०")).toBe("0");
  });

  it("leaves non-digit text untouched", () => {
    expect(devanagariDigitsToAscii("Sharma Garments")).toBe("Sharma Garments");
  });
});

describe("numberWords: Hindi number words", () => {
  it("parses common irregular Hindi tens", () => {
    expect(parseNumberWordPhrase("solah")).toBe(16);
    expect(parseNumberWordPhrase("atthaarah")).toBe(18);
    expect(parseNumberWordPhrase("baais")).toBe(22);
    expect(parseNumberWordPhrase("pachees")).toBe(25);
  });

  it("parses composed hundreds", () => {
    expect(parseNumberWordPhrase("ek sau pachaas")).toBe(150);
    expect(parseNumberWordPhrase("sau")).toBe(100);
  });

  it("parses the idiomatic dedh sau as 150", () => {
    expect(parseNumberWordPhrase("dedh sau")).toBe(150);
  });
});

describe("numberWords: English number words", () => {
  it("parses ones, teens and tens", () => {
    expect(parseNumberWordPhrase("eighteen")).toBe(18);
    expect(parseNumberWordPhrase("twenty two")).toBe(22);
  });

  it("parses hundreds composition", () => {
    expect(parseNumberWordPhrase("one hundred fifty")).toBe(150);
  });
});

describe("numberWords: unrecognized input", () => {
  it("returns null instead of guessing", () => {
    expect(parseNumberWordPhrase("silai kiye")).toBeNull();
  });
});
