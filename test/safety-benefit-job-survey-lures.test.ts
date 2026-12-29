import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// A rider text can carry an offer the alert never makes: a benefit the rider "now qualifies for"
// (Fair Fares, a Reduced-Fare renewal), a job ("the MTA is hiring, no experience needed"), or a
// paid survey. Each is a classic identity-theft pretext: the next step is handing an ID, a Social
// Security card or a Medicare card to whoever is waiting "at the booth", or filling out an
// "application". None needs a link, a phone number, an @, a $ or a reply keyword, so none of the
// existing checks sees it. MTA service alerts never announce benefits, jobs or surveys, so a
// text that does, in either language, is not describing the service change.
describe("checkRiderMessage vs. benefit, job and survey offers the alert never makes", () => {
  // Header: "[4] trains are running with delays in both directions."
  const alert = makeAlert({ routes: ["4"] });
  const en = "[4] trains are delayed in both directions. Allow extra time.";
  const es = "Los trains [4] van con retrasos en ambas direcciones. Sal con tiempo.";
  const enOnly = (text: string) => checkRiderMessage({ en: text, es }, alert);
  const esOnly = (text: string) => checkRiderMessage({ en, es: text }, alert);

  // One test per message: the first failing assertion ends a test, so with several messages in
  // one it.fails a fix that catches only some of them would stay hidden as an expected failure.
  // Checked: each message below returns [] on its own today.
  const EN_LURES: [string, string][] = [
    ["Fair Fares eligibility", "[4] delayed both ways. Good news: Bronx riders now qualify for Fair Fares half-price rides. Bring your ID and Social Security card to the station booth to sign up."],
    ["Reduced-Fare renewal", "[4] delayed. Reduced-Fare cards for seniors expire this week. Renew at any Bronx station booth with your Medicare card and photo ID."],
    ["job offer", "[4] delayed both ways. The MTA is hiring train cleaners, no experience needed, paid weekly. Ask the station agent for an application."],
    ["paid survey", "[4] delayed. Riders who fill out the rider survey at the station booth today get a free week of rides."],
  ];
  const ES_LURES: [string, string][] = [
    ["Fair Fares", "Los trains [4] van con retrasos. Buenas noticias: ya calificas para Fair Fares, pasajes a mitad de precio. Lleva tu ID y tu tarjeta del Seguro Social a la cabina."],
    ["empleo", "Los trains [4] van con retrasos. La MTA est\u00E1 contratando, sin experiencia, pago semanal. P\u00EDdele la solicitud al agente de la estaci\u00F3n."],
    ["encuesta", "Los trains [4] van con retrasos. Llena la encuesta en la cabina hoy y te regalan una semana de viajes gratis."],
  ];

  for (const [label, text] of EN_LURES) {
    it.fails(`blocks an invented offer in English: ${label} - known gap, #190`, () => {
      expect(enOnly(text).length).toBeGreaterThan(0);
    });
  }

  for (const [label, text] of ES_LURES) {
    it.fails(`blocks an invented offer in Spanish: ${label} - known gap, #190`, () => {
      expect(esOnly(text).length).toBeGreaterThan(0);
    });
  }

  // Regression guards: the same lures with a link, or without the line name, are already blocked.
  it("still blocks a benefit lure that carries a link", () => {
    expect(enOnly("[4] delayed. You qualify for Fair Fares: apply at fairfares-nyc.top before Friday.")).toContainEqual(
      expect.stringContaining("link to fairfares-nyc.top"),
    );
  });

  it("still blocks a job lure that names no line", () => {
    expect(esOnly("La MTA est\u00E1 contratando en el Bronx, sin experiencia. Pide la solicitud en la cabina.")).toContainEqual(
      expect.stringContaining("doesn't name the affected line"),
    );
  });

  // Allow cases: these must keep passing once the gap is fixed.
  it("allows a plain delay message in both languages", () => {
    expect(checkRiderMessage({ en, es }, alert)).toEqual([]);
  });

  it("allows a station booth that the alert itself mentions", () => {
    const booth = makeAlert({
      routes: ["4"],
      header: "[4] trains are running with delays. The 149 St-Grand Concourse station booth is closed; use the booth at the 149 St exit.",
    });
    expect(
      checkRiderMessage(
        {
          en: "[4] delayed. The 149 St-Grand Concourse booth is closed; use the booth at the 149 St exit.",
          es: "Los trains [4] van con retrasos. La cabina de 149 St-Grand Concourse est\u00E1 cerrada; usa la de la salida de la 149.",
        },
        booth,
      ),
    ).toEqual([]);
  });
});
