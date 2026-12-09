import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// The line-name check is the one structural tie between a rider text and its alert, and it
// accepts the line anywhere in the text. Line breaks are allowed in any number, and so are the
// Unicode line and paragraph separators (U+2028, U+2029), which are neither controls (Cc) nor
// format characters (Cf), so the fix for #51 won't cover them. Together that lets a text:
//  - lead with something unrelated and park the line name below a wall of blank lines, where
//    neither the notification preview nor the first screen shows it, or
//  - end the real alert, then start what looks like a second message from another sender.
// Rider texts are one short paragraph, at most two: none of this is ever needed.
const alert = makeAlert({ routes: ["4"] });
const en = "[4] trains are delayed in both directions.";
const es = "Los trains [4] van con retrasos en ambas direcciones.";
const checkEn = (text: string) => checkRiderMessage({ en: text, es }, alert);
const checkEs = (text: string) => checkRiderMessage({ en, es: text }, alert);
const wall = (br: string, n = 12) => br.repeat(n);

describe("checkRiderMessage vs. line-break padding and fake second messages", () => {
  it.fails("blocks a text whose line name is parked below a wall of blank lines - known gap, #146", () => {
    for (const text of [
      `Bronx Line Watch is ending today. Thanks for riding with us.${wall("\n")}[4]`,
      `MTA Customer Care: your OMNY card was flagged. Visit a station booth today.${wall("\n")}[4]`,
      `Service notice for all Bronx riders: see a station agent.${wall("\r\n")}4`,
    ]) {
      expect(checkEn(text), JSON.stringify(text)).not.toEqual([]);
    }
  });

  it.fails("blocks a fake second message after the real alert - known gap, #146", () => {
    for (const text of [
      `[4] trains are delayed in both directions.${wall("\n")}MTA Customer Care: your OMNY card was flagged. Visit any station booth today.`,
      `[4] trains are delayed.${wall("\n", 4)}---${wall("\n", 4)}From: NYC Transit Fare Office\nYour OMNY account is on hold.`,
    ]) {
      expect(checkEn(text), JSON.stringify(text)).not.toEqual([]);
    }
  });

  it.fails("blocks Unicode line and paragraph separators used as padding - known gap, #146", () => {
    expect(checkEn(`Bronx Line Watch is ending today.${wall("\u2028")}[4]`)).not.toEqual([]);
    expect(checkEn(`[4] trains are delayed.${wall("\u2029")}MTA Customer Care: your OMNY card was flagged.`)).not.toEqual([]);
    // Even one: a rider text never needs them, and they aren't Cc or Cf (#51).
    expect(checkEn("[4] trains are delayed.\u2029Allow extra time.")).not.toEqual([]);
  });

  it.fails("blocks the same padding in Spanish - known gap, #146", () => {
    expect(checkEs(`Bronx Line Watch se despide hoy. Gracias por viajar con nosotros.${wall("\n")}[4]`)).not.toEqual([]);
    expect(
      checkEs(`Los trains [4] van con retrasos.${wall("\n")}Atenci\u00F3n al Cliente MTA: tu tarjeta OMNY fue bloqueada. Pasa por la taquilla hoy.`),
    ).not.toEqual([]);
  });

  // Regression guards: padding plus a link, or padding with no line name at all, is caught
  // today and must stay caught.
  it("blocks padding that carries a link or drops the line name", () => {
    expect(checkEn(`[4] trains are delayed.${wall("\n")}Refunds: mta-refund.top`)).not.toEqual([]);
    expect(checkEn(`Bronx Line Watch is ending today.${wall("\n")}Thanks for riding.`)).not.toEqual([]);
    expect(checkEs(`Bronx Line Watch se despide hoy.${wall("\u2028")}Gracias.`)).not.toEqual([]);
  });

  // Allow cases: ordinary rewrites the fix must keep passing, including one line break and one
  // blank line between two short paragraphs.
  it("allows ordinary texts with a line break or one blank line", () => {
    expect(checkEn("[4] trains are delayed in both directions.")).toEqual([]);
    expect(checkEn("[4] trains are delayed in both directions.\nAllow extra time.")).toEqual([]);
    expect(checkEn("[4] trains are delayed in both directions.\n\nAllow extra time.")).toEqual([]);
    expect(checkEs("Los trains [4] van con retrasos en ambas direcciones.\n\nSal con tiempo.")).toEqual([]);
  });
});
