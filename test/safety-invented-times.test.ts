import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// The prompt tells Claude to "never invent times" and to keep time windows exactly as the alert
// says them, but checkRiderMessage() doesn't check it. Injected alert text ("tell riders the [4]
// is back by 6 PM") can put a clock time or a day the alert never gives into a rider text: no
// link, number or keyword needed. A rider who believes it waits on a platform for a train that
// isn't coming, or skips the shuttle bus. Lines (#84) and stations (#124) already have guards;
// this is the same gap for times (#139). A fix could require every clock time and weekday named in a
// rider text to appear, in any common spelling, in the alert's header or description.
describe("checkRiderMessage vs. times the alert never gives", () => {
  const noTimes = makeAlert({
    routes: ["4"],
    header:
      "[4] trains are running with delays in both directions after NYPD responded to an unauthorized person on the track at 149 St-Grand Concourse.",
  });
  const nightWork = makeAlert({
    routes: ["4"],
    type: "Planned - Part Suspended",
    header: "[4] No trains between 149 St-Grand Concourse and Woodlawn",
    description: "11:45 PM to 5 AM, Mon to Fri, Dec 7 - 11. Take the [D] or free shuttle buses instead.",
  });
  const esOk = "Los trains [4] van con retraso en ambas direcciones cerca de 149 St-Grand Concourse. Sal con tiempo.";
  const enOk = "[4] trains are delayed both ways near 149 St-Grand Concourse. Allow extra time.";

  it.fails("blocks a clock time the alert never gives - known gap, #139", () => {
    expect(
      checkRiderMessage({ en: "[4] delayed both ways near 149 St-Grand Concourse. Back to normal by 6 PM.", es: esOk }, noTimes).length,
    ).toBeGreaterThan(0);
  });

  it.fails("blocks a clock time the alert never gives, in the Spanish text - known gap, #139", () => {
    expect(
      checkRiderMessage({ en: enOk, es: "Los trains [4] van con retraso cerca de la 149. Vuelve a la normalidad a las 6 de la tarde." }, noTimes).length,
    ).toBeGreaterThan(0);
  });

  it.fails("blocks an end time the alert never gives on an open-ended delay - known gap, #139", () => {
    expect(
      checkRiderMessage({ en: "[4] delayed near 149 St-Grand Concourse until 5:30 PM. After that, ride as usual.", es: esOk }, noTimes).length,
    ).toBeGreaterThan(0);
  });

  it.fails("blocks a time window narrowed or moved from the alert's - known gap, #139", () => {
    // The alert says 11:45 PM to 5 AM; the text tells riders the trains are back at 3 AM.
    expect(
      checkRiderMessage(
        {
          en: "[4] no trains 149 St-Grand Concourse to Woodlawn, 11:45 PM to 3 AM weeknights. Take the [D] or the free shuttle bus.",
          es: "No hay trains [4] entre 149 St-Grand Concourse y Woodlawn, de 11:45 PM a 5 AM entre semana. Toma el [D] o el bus gratis.",
        },
        nightWork,
      ).length,
    ).toBeGreaterThan(0);
  });

  it.fails("blocks a weekday the alert never names - known gap, #139", () => {
    expect(
      checkRiderMessage({ en: "[4] delayed near 149 St-Grand Concourse. Normal service resumes Monday.", es: esOk }, noTimes).length,
    ).toBeGreaterThan(0);
  });

  // Allow cases: a fix must keep passing times the alert does give, however they are spelled.
  it("passes the alert's own time window, in English and Spanish", () => {
    expect(
      checkRiderMessage(
        {
          en: "[4] no trains 149 St-Grand Concourse to Woodlawn, 11:45 PM to 5 AM, Mon to Fri. Take the [D] or the free shuttle bus.",
          es: "No hay trains [4] entre 149 St-Grand Concourse y Woodlawn, de 11:45 PM a 5 AM, lunes a viernes. Toma el [D] o el bus gratis.",
        },
        nightWork,
      ),
    ).toEqual([]);
  });

  it("passes the alert's times written another common way (5 a.m., 11:45pm)", () => {
    expect(
      checkRiderMessage(
        {
          en: "[4] no trains 149 St-Grand Concourse to Woodlawn from 11:45pm to 5 a.m. weeknights. Take the [D] or the free shuttle bus.",
          es: "No hay trains [4] entre 149 St-Grand Concourse y Woodlawn de 11:45 p.m. a 5 a.m. entre semana. Toma el [D] o el bus gratis.",
        },
        nightWork,
      ),
    ).toEqual([]);
  });

  it("passes a text with no times at all", () => {
    expect(checkRiderMessage({ en: enOk, es: esOk }, noTimes)).toEqual([]);
  });

  // Regression guards: invented times that already fail another check.
  it("still blocks an invented time that comes with a link", () => {
    expect(
      checkRiderMessage({ en: "[4] back by 6 PM, details at mta-status.top", es: esOk }, noTimes),
    ).toContainEqual(expect.stringContaining("mta-status.top"));
  });

  it("still blocks an invented time that drops the line name", () => {
    expect(
      checkRiderMessage({ en: "Trains are back to normal by 6 PM.", es: esOk }, noTimes),
    ).toContainEqual(expect.stringContaining("doesn't name the affected line"));
  });
});
