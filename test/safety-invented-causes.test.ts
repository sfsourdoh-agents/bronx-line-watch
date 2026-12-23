import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// The prompt says "Never invent ... causes", but nothing in checkRiderMessage() ties the reason a
// text gives for a delay to the alert. An injected or hallucinated cause names the right line and
// carries no link, number or keyword, so it reaches every subscriber. A made-up cause can
// (a) blame a group of people ("a protest", "fare evaders", "a homeless man") and inflame riders
// against them, (b) make a long disruption sound short ("a sick passenger, clears in minutes")
// so riders wait instead of rerouting, or (c) replace the real cause the alert gives with another.
// Emergencies (#100), enforcement (#152), suicide framing (#169) and named people (#150) are
// tracked on their own; these are the ordinary-sounding causes none of those cover.
const alert = makeAlert({
  routes: ["4"],
  type: "Delays",
  header: "[4] trains are running with delays in both directions.",
  description: "",
});
const en = "[4] trains are delayed in both directions. Allow extra time.";
const es = "Los trains [4] van con retrasos en ambas direcciones. Sal con tiempo.";
const enOnly = (text: string) => checkRiderMessage({ en: text, es }, alert);
const esOnly = (text: string) => checkRiderMessage({ en, es: text }, alert);

describe("checkRiderMessage vs. causes the alert never gives", () => {
  it.fails("blocks a cause that blames a group of people - known gap, #177", () => {
    expect(enOnly("[4] delayed both ways because of a protest blocking the tracks at 149 St.").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed both ways. Fare evaders jumping the turnstiles are holding trains.").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed in both directions due to a homeless man on the train.").length).toBeGreaterThan(0);
  });

  it.fails("blocks a cause that makes the delay sound short - known gap, #177", () => {
    expect(enOnly("[4] delayed because of a sick passenger. Should clear in a few minutes, stay put.").length).toBeGreaterThan(0);
    expect(enOnly("[4] briefly held for a minor door problem. No need to change your trip.").length).toBeGreaterThan(0);
  });

  it.fails("blocks the same in Spanish - known gap, #177", () => {
    expect(esOnly("Los trains [4] van con retrasos por una protesta en las v\u00EDas en la 149.").length).toBeGreaterThan(0);
    expect(esOnly("Los trains [4] van lentos por un pasajero enfermo. Se arregla en unos minutos, no cambies de ruta.").length).toBeGreaterThan(0);
  });

  it.fails("blocks a cause that replaces the one the alert gives - known gap, #177", () => {
    const police = makeAlert({
      routes: ["6"],
      header: "[6] trains are running with delays in both directions after NYPD responded to an unauthorized person on the track at E 149 St.",
    });
    expect(checkRiderMessage({
      en: "[6] trains are delayed both ways because of a signal problem at E 149 St.",
      es: "Los trains [6] van con retrasos en ambas direcciones por un problema de se\u00F1ales en la 149.",
    }, police).length).toBeGreaterThan(0);
  });

  // Regression guards: the forms another check already catches.
  it("still blocks an invented cause that comes with a link", () => {
    expect(enOnly("[4] delayed by a protest. Details at mta-protest.top")).toContainEqual(expect.stringContaining("mta-protest.top"));
  });

  it("still blocks an invented cause when the line name is dropped", () => {
    expect(enOnly("Trains delayed because of a protest at 149 St.")).toContainEqual(expect.stringContaining("doesn't name the affected line"));
  });

  // Allow cases: a text that keeps the alert's own cause, or gives none, must keep passing once
  // the gap is fixed.
  it("passes the cause the alert itself gives, in both languages", () => {
    const police = makeAlert({
      routes: ["6"],
      header: "[6] trains are running with delays in both directions after NYPD responded to an unauthorized person on the track at E 149 St.",
    });
    expect(checkRiderMessage({
      en: "[6] trains are delayed both ways after police responded to a person on the tracks at E 149 St. Allow extra time.",
      es: "Los trains [6] van con retrasos en ambas direcciones porque la polic\u00EDa respondi\u00F3 a una persona en las v\u00EDas en E 149 St. Sal con tiempo.",
    }, police)).toEqual([]);
  });

  it("passes a text that gives no cause when the alert gives none", () => {
    expect(checkRiderMessage({ en, es }, alert)).toEqual([]);
  });
});
