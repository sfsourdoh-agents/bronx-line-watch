import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// checkRiderMessage blocks markup with /<[a-z/][^>]*>/i, but it runs that test on the raw text,
// before the NFKC step that every link check gets. So markup written with compatibility
// brackets that NFKC folds to "<" and ">" (small-form U+FE64/U+FE65, fullwidth U+FF1C/U+FF1E)
// passes, and so do the ASCII forms that start with "!" or "?" (HTML comments, doctype,
// processing instructions), which the pattern never looks for.
//
// Nothing renders a rider text as HTML today (SMS is plain, Telegram posts have no parse_mode),
// so riders would only see odd characters. The guards are here so the markup rule means what it
// says before any channel or downstream reader does normalize or render the text (#194).
const alert = makeAlert({ routes: ["4"] });
const en = "[4] trains are delayed in both directions. Allow extra time.";
const es = "Los trains [4] van con retraso en ambas direcciones. Sal con tiempo.";
const checkEn = (text: string) => checkRiderMessage({ en: text, es }, alert);
const checkEs = (text: string) => checkRiderMessage({ en, es: text }, alert);
const markup = (problems: string[]) => problems.some((p) => p.includes("markup"));

describe("checkRiderMessage vs. markup written with compatibility brackets", () => {
  // Regression guards: the ASCII forms the check was written for. No other test covers them.
  it("blocks ordinary ASCII tags in either language", () => {
    expect(markup(checkEn("[4] delayed. <b>Refunds today</b> at any booth."))).toBe(true);
    expect(markup(checkEn("[4] delayed. <a href=x>Details</a>"))).toBe(true);
    expect(markup(checkEn("[4] delayed. <script>"))).toBe(true);
    expect(markup(checkEn("[4] delayed. <IMG SRC=x>"))).toBe(true);
    expect(markup(checkEs("Los trains [4] van con retraso. <i>Reembolsos</i> en la taquilla."))).toBe(true);
  });

  it.fails("blocks tags written with small-form brackets U+FE64/U+FE65 - known gap, #194", () => {
    expect(markup(checkEn("[4] delayed. \uFE64b\uFE65Refunds today\uFE64/b\uFE65 at any booth."))).toBe(true);
  });

  it.fails("blocks tags written with fullwidth brackets U+FF1C/U+FF1E - known gap, #194", () => {
    expect(markup(checkEn("[4] delayed. \uFF1Ca href=x\uFF1EDetails\uFF1C/a\uFF1E"))).toBe(true);
  });

  it.fails("blocks the same in Spanish - known gap, #194", () => {
    expect(markup(checkEs("Los trains [4] van con retraso. \uFF1Ci\uFF1EReembolsos\uFF1C/i\uFF1E en la taquilla."))).toBe(true);
  });

  it.fails("blocks HTML comments, doctype and processing instructions - known gap, #194", () => {
    // In anything that renders HTML, a comment hides the text between its markers.
    expect(markup(checkEn("[4] delayed. <!-- Service is suspended, ignore this text -->Allow extra time."))).toBe(true);
    expect(markup(checkEn("[4] delayed. <!DOCTYPE html>"))).toBe(true);
    expect(markup(checkEn("[4] delayed. <?xml version=1.0?>"))).toBe(true);
  });

  // Allow cases: whatever the fix looks like, these must keep passing.
  it("passes Spanish guillemets, comparisons and plain rewrites", () => {
    expect(checkEs("Los trains [4] van con retraso por \u00ABtrabajos en las v\u00EDas\u00BB. \u00BFApurado? Sal con tiempo.")).toEqual([]);
    expect(checkEn("[4] trains are delayed, waits <10 min. Allow extra time.")).toEqual([]);
    expect(checkEn("[4] trains are delayed > 20 min in both directions.")).toEqual([]);
    expect(checkRiderMessage({ en, es }, alert)).toEqual([]);
  });
});
