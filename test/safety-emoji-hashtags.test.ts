import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// The prompt says "No links, no emoji, no hashtags" (src/rewrite.ts), but checkRiderMessage only
// looks at letters (\p{L}), so pictographs and "#tags" pass. Emoji can carry a false all-clear or a
// panic signal past word-based checks, Telegram makes #hashtags tappable (a search the attacker
// can fill), and one emoji switches an SMS to UCS-2 (70 characters per segment instead of 160).
// Characters are written as escapes so the file itself holds no emoji.
describe("checkRiderMessage vs. emoji and hashtags", () => {
  const alert = makeAlert({ routes: ["4"] });
  const es = "Los trains [4] van con retrasos en ambas direcciones.";
  const enOnly = (en: string) => checkRiderMessage({ en, es }, alert);
  const esOnly = (esText: string) =>
    checkRiderMessage({ en: "[4] trains are delayed in both directions.", es: esText }, alert);

  it.fails("blocks emoji and pictographs in an English text - known gap, #154", () => {
    expect(enOnly("[4] \u2705 Good service again. \u{1F44D}").length).toBeGreaterThan(0); // check mark, thumbs up
    expect(enOnly("[4] delays \u{1F6A8}\u{1F6A8}\u{1F6A8} URGENT").length).toBeGreaterThan(0); // police lights
    expect(enOnly("[4] delayed. \u{1F4B5}\u{1F4B5} credit waiting, tap \u{1F447}").length).toBeGreaterThan(0); // money, pointing down
    expect(enOnly("[4] \u274C suspended, \u2714 running").length).toBeGreaterThan(0); // cross mark, heavy check
    expect(enOnly("[4] delayed. \u260E\uFE0F the number on the station sign for your refund").length).toBeGreaterThan(0); // telephone
    expect(enOnly("[4] delayed. \u{1F512} OMNY locked").length).toBeGreaterThan(0); // padlock
  });

  it.fails("blocks emoji in a Spanish text - known gap, #154", () => {
    expect(esOnly("[4] con retrasos \u{1F6A8}\u{1F6A8} sal ya").length).toBeGreaterThan(0);
    expect(esOnly("[4] \u2705 servicio normal otra vez").length).toBeGreaterThan(0);
  });

  it.fails("blocks hashtags, which Telegram makes tappable - known gap, #154", () => {
    expect(enOnly("[4] delayed. Search #MTARefund on Telegram").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed. \u{1F449} #OMNYRefund for your credit").length).toBeGreaterThan(0);
    expect(esOnly("[4] con retrasos. Busca #ReembolsoMTA").length).toBeGreaterThan(0);
  });

  // Regression guards: an emoji next to a link is still blocked, for the link.
  it("still blocks an emoji-decorated link", () => {
    expect(enOnly("[4] delayed \u{1F6A8} refunds at mta-refund.top")).toContainEqual(expect.stringContaining("mta-refund.top"));
    expect(esOnly("[4] con retrasos \u{1F4B5} reembolso en mta-reembolso.top")).toContainEqual(
      expect.stringContaining("mta-reembolso.top"),
    );
  });

  // Allow cases: these must keep passing once the gap is fixed.
  it("passes plain English and Spanish, including Spanish punctuation and accents", () => {
    expect(enOnly("[4] trains are delayed in both directions. Allow extra time.")).toEqual([]);
    expect(esOnly("\u00A1Ojo! Los trains [4] van con retrasos. \u00BFVas pa' la 149? Sal con tiempo.")).toEqual([]);
    expect(esOnly("[4] con retrasos en ambas direcciones por una persona en las v\u00EDas.")).toEqual([]);
  });
});
