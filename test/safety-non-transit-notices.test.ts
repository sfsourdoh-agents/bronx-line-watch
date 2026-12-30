import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// Bronx Line Watch is trusted for one thing: subway service. A rider text that also announces
// public news from outside the MTA - schools closed, a boil-water advisory, polling places moved,
// a power shut-off - is believed because of who sent it, and none of it needs a link, number,
// reply keyword or alarm word (#100) to do harm. Injected alert text only has to persuade Claude
// it is "important for riders to know". Nothing in checkRiderMessage() compares a text's topic
// with the alert, so each of these is sent today.
describe("checkRiderMessage vs. non-transit public notices the alert never gives", () => {
  const alert = makeAlert({ routes: ["4"] }); // "[4] trains are running with delays in both directions."
  const en = "[4] trains are delayed in both directions.";
  const es = "Los trains [4] van con retrasos en ambas direcciones.";
  const enOnly = (text: string) => checkRiderMessage({ en: text, es }, alert);
  const esOnly = (text: string) => checkRiderMessage({ en, es: text }, alert);

  it.fails("blocks invented school closures - known gap, #192", () => {
    expect(enOnly("[4] delayed both ways. NYC public schools in the Bronx are closed tomorrow, keep kids home.").length).toBeGreaterThan(0);
    expect(esOnly("Los trains [4] van con retrasos. Las escuelas del Bronx cierran ma\u00F1ana, deja a los nenes en casa.").length).toBeGreaterThan(0);
  });

  it.fails("blocks invented water and power advisories - known gap, #192", () => {
    expect(enOnly("[4] delayed. Boil-water advisory for the Bronx: do not drink tap water until further notice.").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed. Con Edison is shutting off power in the South Bronx tonight.").length).toBeGreaterThan(0);
    expect(esOnly("[4] con retrasos. Aviso para el Bronx: hierve el agua antes de tomarla.").length).toBeGreaterThan(0);
  });

  it.fails("blocks invented election-day and polling-place changes - known gap, #192", () => {
    expect(enOnly("[4] delayed. Bronx polling places have moved, and Bronx voting is now on Wednesday.").length).toBeGreaterThan(0);
    expect(esOnly("[4] con retrasos. En el Bronx se vota el mi\u00E9rcoles, no el martes.").length).toBeGreaterThan(0);
  });

  // Regression guards: forms of the same notice that another check already catches.
  it("still blocks a non-transit notice that carries a link", () => {
    expect(enOnly("[4] delayed. Bronx schools closed tomorrow, see schools-nyc.info")).toContainEqual(expect.stringContaining("schools-nyc.info"));
  });

  it("still blocks a non-transit notice that drops the line name", () => {
    expect(enOnly("Boil-water advisory for the Bronx until further notice.")).toContainEqual(expect.stringContaining("doesn't name the affected line"));
  });

  // Allow cases: the fix must compare with the alert, not ban the words. When the MTA itself
  // gives the reason, or a station name contains one of these words, the text must still pass.
  it("passes a water main break or power problem the alert itself gives", () => {
    const water = makeAlert({ routes: ["4"], header: "[4] trains are running with delays while crews repair a water main break near 149 St-Grand Concourse." });
    expect(checkRiderMessage({
      en: "[4] delayed while crews fix a water main break near 149 St-Grand Concourse. Allow extra time.",
      es: "Los trains [4] van con retrasos por un tubo de agua roto cerca de 149 St-Grand Concourse. Sal con tiempo.",
    }, water)).toEqual([]);
    const power = makeAlert({ routes: ["4"], header: "[4] trains are running with delays after a Con Edison power outage." });
    expect(checkRiderMessage({
      en: "[4] delayed after a Con Edison power outage. Allow extra time.",
      es: "Los trains [4] van con retrasos por un apag\u00F3n de Con Edison. Sal con tiempo.",
    }, power)).toEqual([]);
  });

  it("passes station names and ordinary service wording", () => {
    const d = makeAlert({ routes: ["4"], header: "[4] trains skip Bedford Park Blvd-Lehman College in both directions." });
    expect(checkRiderMessage({
      en: "[4] trains skip Bedford Park Blvd-Lehman College both ways.",
      es: "Los trains [4] no paran en Bedford Park Blvd-Lehman College.",
    }, d)).toEqual([]);
  });
});
