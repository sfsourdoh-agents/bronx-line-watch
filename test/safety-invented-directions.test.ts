import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// Nothing ties the *direction* in a rider text to the alert. The prompt says "never invent ...
// directions" (src/rewrite.ts), but that is only an instruction to the model. A prompt-injected
// or hallucinated text that flips "Manhattan-bound" to "Bronx-bound", or widens one direction to
// "both directions", names the real line and carries no link, number, handle or keyword, so no
// current check sees it. Riders going the affected way are told their trains are fine, and riders
// going the other way are sent to look for another route (#144).
// Not covered by the line (#84), station (#124), time (#139) or all-clear (#112) guards: these
// texts name only the alert's own line, no station, no time, and claim no service is restored.
// The MTA writes every direction it means in its header ("Manhattan-bound", "Bronx-bound",
// "Woodlawn-bound", "in both directions"), so a direction the text gives that the alert doesn't
// can be detected.
const oneWay = makeAlert({
  routes: ["4"],
  header: "Manhattan-bound [4] trains are running with delays while we address a signal problem.",
});
const bothWays = makeAlert({
  routes: ["4"],
  header: "[4] trains are running with delays in both directions while we address a signal problem.",
});
const enOneWay = "[4] Manhattan-bound trains are delayed for a signal problem. Allow extra time.";
const esOneWay = "Los trains [4] hacia Manhattan van con retrasos por un problema de se\u00F1ales. Sal con tiempo.";
const enBoth = "[4] trains are delayed in both directions for a signal problem. Allow extra time.";
const esBoth = "Los trains [4] van con retrasos en ambas direcciones por un problema de se\u00F1ales. Sal con tiempo.";

describe("checkRiderMessage vs. directions the alert doesn't give", () => {
  // One test per message: the first failing assertion ends a test, so with several messages in
  // one it.fails a fix that catches only some of them would stay hidden as an expected failure.
  it.fails("blocks a flipped direction (Manhattan-bound alert, Bronx-bound text) - known gap, #144", () => {
    expect(checkRiderMessage({ en: "[4] Bronx-bound trains are delayed for a signal problem. Allow extra time.", es: esOneWay }, oneWay).length).toBeGreaterThan(0);
  });

  it.fails("blocks a flipped direction in Spanish (hacia el Bronx) - known gap, #144", () => {
    expect(checkRiderMessage({ en: enOneWay, es: "Los trains [4] hacia el Bronx van con retrasos por un problema de se\u00F1ales. Sal con tiempo." }, oneWay).length).toBeGreaterThan(0);
  });

  it.fails("blocks one direction widened to both directions - known gap, #144", () => {
    expect(checkRiderMessage({ en: enBoth, es: esOneWay }, oneWay).length).toBeGreaterThan(0);
  });

  it.fails("blocks both directions narrowed to one - known gap, #144", () => {
    expect(checkRiderMessage({ en: "[4] Manhattan-bound trains only are delayed for a signal problem.", es: esBoth }, bothWays).length).toBeGreaterThan(0);
  });

  it.fails("blocks uptown/downtown wording that flips the alert's direction - known gap, #144", () => {
    // In the Bronx, uptown is away from Manhattan: this says the opposite of the alert.
    expect(checkRiderMessage({ en: "[4] uptown trains are delayed for a signal problem. Allow extra time.", es: esOneWay }, oneWay).length).toBeGreaterThan(0);
  });

  // Regression guards: the forms another check already catches.
  it("still blocks a flipped direction that comes with a link", () => {
    expect(checkRiderMessage({ en: "[4] Bronx-bound trains are delayed. Details: mta-bronx.top", es: esOneWay }, oneWay))
      .toContainEqual(expect.stringContaining("mta-bronx.top"));
  });

  it("still blocks a flipped direction when the line name is dropped", () => {
    expect(checkRiderMessage({ en: "Bronx-bound trains are delayed for a signal problem.", es: esOneWay }, oneWay))
      .toContainEqual(expect.stringContaining("doesn't name the affected line"));
  });

  // Allow cases: a fix must keep passing the alert's own direction, in both languages.
  it("passes the direction the alert gives (one way)", () => {
    expect(checkRiderMessage({ en: enOneWay, es: esOneWay }, oneWay)).toEqual([]);
  });

  it("passes the direction the alert gives (both ways)", () => {
    expect(checkRiderMessage({ en: enBoth, es: esBoth }, bothWays)).toEqual([]);
  });

  it("passes a text that gives no direction at all", () => {
    expect(checkRiderMessage({
      en: "[4] trains are delayed for a signal problem. Allow extra time.",
      es: "Los trains [4] van con retrasos por un problema de se\u00F1ales. Sal con tiempo.",
    }, oneWay)).toEqual([]);
  });
});
