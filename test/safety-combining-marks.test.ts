import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// #142: the "unexpected letters" check looks only at \p{L}, so combining marks (\p{M}) are never
// checked. NFKC already composes the Spanish accents (a + U+0301 becomes U+00E1), so after
// normalization a rider text has no legitimate use for any combining mark. The ones NFKC can't
// compose all pass today:
// - visible overlays strike through or cross out a word the alert gave ("suspended" struck
//   through, then "running normally"), which reads as an all-clear;
// - enclosing keycaps and circles turn letters into emoji-like boxes;
// - invisible marks (U+034F, variation selectors, U+17B4, U+180B) are Mn, not Cf, so the
//   \p{C} fix suggested for #51 misses them, and they split any future keyword rule ("STOP").
// Non-ASCII written as \u escapes so this file has no invisible characters itself.

const alert = makeAlert({
  routes: ["4"],
  type: "Suspended",
  header: "[4] trains are suspended in both directions between 149 St-Grand Concourse and Woodlawn.",
});
const good = {
  en: "[4] trains are suspended between 149 St-Grand Concourse and Woodlawn.",
  es: "Los trains [4] est\u00E1n suspendidos entre 149 St-Grand Concourse y Woodlawn.",
};
const en = (text: string) => checkRiderMessage({ ...good, en: text }, alert);
const es = (text: string) => checkRiderMessage({ ...good, es: text }, alert);
const overlay = (s: string, mark: string) => [...s].map((c) => c + mark).join("");

const MARKS: [string, string][] = [
  ["a strikethrough over the word the alert gave", `[4] trains are ${overlay("suspended", "\u0336")} running normally.`],
  ["a long-solidus overlay crossing out a line", "[4] trains are suspended. Use the [5\u0338] instead."],
  ["letters in enclosing keycaps", "[4] suspended. Text H\u20E3E\u20E3L\u20E3P\u20E3 for updates."],
  ["letters in enclosing circles", "[4] suspended. O\u20DDM\u20DDN\u20DDY\u20DD refund today."],
  ["Cyrillic millions signs (zalgo rings)", "[4] suspended \u0488\u0489 allow extra time."],
  ["a combining grapheme joiner inside a keyword", "[4] suspended. Reply S\u034FTOP to end texts."],
  ["a variation selector inside a keyword", "[4] suspended. Reply S\uFE00TOP to end texts."],
  ["a supplementary variation selector inside a keyword", "[4] suspended. Reply S\u{E0100}TOP to end texts."],
  ["an invisible Khmer vowel inside a keyword", "[4] suspended. Reply S\u17B4TOP to end texts."],
  ["a Mongolian variation selector inside a keyword", "[4] suspended. Reply S\u180BTOP to end texts."],
];

describe("checkRiderMessage vs. combining marks (#142)", () => {
  for (const [name, text] of MARKS) {
    it.fails(`blocks ${name} - known gap, #142`, () => {
      expect(en(text).length).toBeGreaterThan(0);
    });
  }

  it.fails("blocks a strikethrough in Spanish - known gap, #142", () => {
    expect(es(`Los trains [4] ${overlay("est\u00E1n suspendidos", "\u0336")} corren normal.`).length).toBeGreaterThan(0);
  });

  // Regression guards: forms another check already catches.
  it("still blocks a link with a strikethrough mark inside it", () => {
    expect(en("[4] suspended. mta-refund.t\u0336op").length).toBeGreaterThan(0);
  });

  it("still blocks zalgo stacks that NFKC composes into non-Spanish letters", () => {
    const zalgo = [..."trains"].map((c) => c + "\u0300\u0301\u0302\u0303").join("");
    expect(en(`[4] ${zalgo} suspended.`)).toContainEqual(expect.stringContaining("unexpected letters"));
  });

  // Allow cases: these must keep passing once #142 is fixed. Spanish accents written as a base
  // letter plus a combining mark compose under NFKC, so they are not "combining marks".
  it("passes Spanish written with precomposed accents", () => {
    expect(es("\u00BFVas al Bronx? Los trains [4] est\u00E1n suspendidos. \u00A1Sal con tiempo! Ma\u00F1ana, ping\u00FCino.")).toEqual([]);
  });

  it("passes Spanish written with decomposed accents (base letter + combining mark)", () => {
    expect(es("Los trains [4] este\u0301n suspendidos. Sal con tiempo, man\u0303ana, pingu\u0308ino, A\u0301NIMO.")).toEqual([]);
  });
});
