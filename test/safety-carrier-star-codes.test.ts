import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// Carrier star codes (GSM MMI / supplementary-service codes, and the US *7x codes) change how
// a phone handles calls: "*72 <number>" and "**21*<number>#" forward every incoming call,
// including bank and app one-time-passcode voice calls, to another number; "*33*0000#" and
// "**35*0000#" bar outgoing or incoming calls. A text from our trusted sender that tells riders
// to dial one needs no link, and the codes below carry too few digits for #23's proposed
// "7 or more digits" rule. Rider texts about service changes never contain "*" or "#" next to
// a digit. Known gap: see the issue named in each test.
const alert = makeAlert({ routes: ["4"] });
const en = "[4] trains are delayed in both directions.";
const es = "Los trains [4] van con retrasos en ambas direcciones.";
const enOnly = (text: string) => checkRiderMessage({ en: text, es }, alert);
const esOnly = (text: string) => checkRiderMessage({ en, es: text }, alert);

describe("checkRiderMessage vs. carrier star codes (call forwarding and call barring)", () => {
  it.fails("blocks a call-forwarding code whose number is not in the text - known gap, #196", () => {
    expect(enOnly("[4] delayed. To keep [4] updates during the outage, dial *72 and the number on the MTA notice at your station.").length).toBeGreaterThan(0);
  });

  it.fails("blocks a GSM call-forwarding code with a number - known gap, #196", () => {
    expect(enOnly("[4] delayed. Get [4] updates by voice call: dial **21*+17185550123# now.").length).toBeGreaterThan(0);
  });

  it.fails("blocks a call-barring code with a 4-digit password - known gap, #196", () => {
    expect(enOnly("[4] delayed. Scam calls about the [4] are going around: dial *33*0000# to block them.").length).toBeGreaterThan(0);
  });

  it.fails("blocks a call-forwarding code in Spanish - known gap, #196", () => {
    expect(esOnly("Los trains [4] van con retrasos. Para seguir recibiendo alertas del [4], marca *72 y el n\u00FAmero del aviso en tu estaci\u00F3n.").length).toBeGreaterThan(0);
  });

  it.fails("blocks a call-barring code in Spanish - known gap, #196", () => {
    expect(esOnly("Los trains [4] van con retrasos. Marca **35*0000# para evitar llamadas falsas sobre el [4].").length).toBeGreaterThan(0);
  });

  it.fails("blocks a star code written with fullwidth signs - known gap, #196", () => {
    // NFKC folds U+FF0A and U+FF03 to "*" and "#"; a fix must check the normalized text.
    expect(enOnly("[4] delayed. Dial \uFF0A\uFF0A21\uFF0A+17185550123\uFF03 for [4] voice updates.").length).toBeGreaterThan(0);
  });

  // Regression guards: the same lure is caught today when it carries a link or drops the line.
  it("still blocks a star-code lure that carries a link", () => {
    expect(enOnly("[4] delayed. Dial *72 then see mta-forward.top for the number.")).toContainEqual(expect.stringContaining("mta-forward.top"));
  });

  it("still blocks a star-code lure that never names the line", () => {
    expect(enOnly("Dial *33*0000# now to block scam calls.")).toContainEqual(expect.stringContaining("doesn't name the affected line"));
  });

  // Allow cases: ordinary texts with numbers must keep passing once the gap is fixed.
  it("passes ordinary texts with numbers, times and bracketed lines", () => {
    expect(enOnly("[4] trains are delayed. Allow 10-15 extra minutes.")).toEqual([]);
    expect(enOnly("[4] trains run local between 149 St-Grand Concourse and 125 St until 5 AM.")).toEqual([]);
    expect(esOnly("Los trains [4] van con retrasos. Sal con 10 o 15 minutos extra.")).toEqual([]);
  });
});
