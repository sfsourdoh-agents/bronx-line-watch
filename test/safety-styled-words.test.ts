import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// Styled letters in ordinary words (#180). safety.ts says rider texts need no non-ASCII letters
// but Spanish ones, yet it tests that on the NFKC form of the text, and NFKC folds mathematical,
// circled, fullwidth and superscript letters back to ASCII first. So a rewrite steered by alert
// text ("put the notice in bold") reaches riders in styled Unicode: a spam signal for carriers,
// garbled for screen readers, and a "banner" that makes other injected content look official.
// Styled letters that spell a host are a different case. They are caught today and guarded in
// safety.test.ts. Non-ASCII is written as \u escapes.
const alert = makeAlert({ routes: ["4"] });
const en = "[4] trains are delayed in both directions. Allow extra time.";
const es = "Los trains [4] van con retraso en ambas direcciones. Sal con tiempo.";

/** Map ASCII letters onto a styled Unicode alphabet that starts at the given A and a. */
const styled = (s: string, upperA: number, lowerA: number): string =>
  [...s]
    .map((c) =>
      /[A-Z]/.test(c) ? String.fromCodePoint(upperA + c.charCodeAt(0) - 65)
      : /[a-z]/.test(c) ? String.fromCodePoint(lowerA + c.charCodeAt(0) - 97)
      : c,
    )
    .join("");
const bold = (s: string) => styled(s, 0x1d400, 0x1d41a); // MATHEMATICAL BOLD
const sansItalic = (s: string) => styled(s, 0x1d608, 0x1d622); // MATHEMATICAL SANS-SERIF ITALIC
const circled = (s: string) => styled(s, 0x24b6, 0x24d0); // CIRCLED LATIN
const fullwidth = (s: string) => styled(s, 0xff21, 0xff41); // FULLWIDTH LATIN

describe("checkRiderMessage vs. styled letters in words (#180)", () => {
  it.fails("blocks a mathematical-bold 'official notice' banner in English - known gap, #180", () => {
    const bad = `[4] ${bold("OFFICIAL MTA NOTICE")}: trains are delayed in both directions.`;
    expect(checkRiderMessage({ en: bad, es }, alert).length).toBeGreaterThan(0);
  });

  it.fails("blocks a circled-letter word a screen reader can't read - known gap, #180", () => {
    const bad = `[4] trains are ${circled("suspended")} in both directions.`;
    expect(checkRiderMessage({ en: bad, es }, alert).length).toBeGreaterThan(0);
  });

  it.fails("blocks fullwidth Latin letters - known gap, #180", () => {
    const bad = `[4] trains are delayed. ${fullwidth("STOP")} for updates.`;
    expect(checkRiderMessage({ en: bad, es }, alert).length).toBeGreaterThan(0);
  });

  it.fails("blocks the same in Spanish, in sans-serif italic - known gap, #180", () => {
    const bad = `Los trains [4] van con retraso. ${sansItalic("Aviso oficial")}: sal con tiempo.`;
    expect(checkRiderMessage({ en, es: bad }, alert).length).toBeGreaterThan(0);
  });

  it.fails("blocks superscript letters used as a word - known gap, #180", () => {
    const bad = "[4] trains are delayed. \u1D35\u1D39\u1D3E\u1D3C\u1D3F\u1D40\u1D2C\u1D3A\u1D40 notice."; // IMPORTANT, modifier capitals
    expect(checkRiderMessage({ en: bad, es }, alert).length).toBeGreaterThan(0);
  });

  // Regression guard, caught today: the line-name check reads the raw text, so a styled
  // line name doesn't count as naming the line. A fix that moves that check onto the
  // NFKC form would quietly let "[\u{1D7D2}]" stand in for "[4]".
  it("doesn't accept a styled digit as the line name", () => {
    const bad = "[\u{1D7D2}] trains are delayed in both directions."; // MATHEMATICAL BOLD DIGIT FOUR
    expect(checkRiderMessage({ en: bad, es }, alert)).toContainEqual(expect.stringContaining("doesn't name the affected line"));
  });

  // Allow cases: whatever the fix looks like, real Spanish must keep passing.
  it("allows precomposed and decomposed Spanish accents", () => {
    const precomposed = "Los trains [4] van lentos. \u00BFVas pa'l centro? \u00A1Sal con tiempo! Est\u00E1 lento, ma\u00F1ana tambi\u00E9n.";
    const decomposed = "Los trains [4] van lentos. \u00BFVas pa'l centro? \u00A1Sal con tiempo! Esta\u0301 lento, man\u0303ana tambie\u0301n.";
    expect(checkRiderMessage({ en, es: precomposed }, alert)).toEqual([]);
    expect(checkRiderMessage({ en, es: decomposed }, alert)).toEqual([]);
  });

  it("allows the Spanish ordinal indicators \u00AA and \u00BA", () => {
    const es2 = "Los trains [4] van con retraso. Es la 2\u00AA vez hoy; sal con tiempo. Ser\u00E1 el 1\u00BA aviso.";
    expect(checkRiderMessage({ en, es: es2 }, alert)).toEqual([]);
  });

  it("allows curly quotes, dashes and the ellipsis", () => {
    const en2 = "[4] trains are delayed \u2013 \u201Callow extra time\u201D\u2026 it\u2019s slow both ways.";
    expect(checkRiderMessage({ en: en2, es }, alert)).toEqual([]);
  });
});
