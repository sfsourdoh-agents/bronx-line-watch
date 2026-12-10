import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// A pretext for a follow-up contact: the text itself holds no link, number, handle, app or
// reply keyword. It only tells riders that someone "from the MTA" will call them, text them a
// code, or meet them at the exit, and to cooperate. The scam happens in that later contact
// (a vishing call, a one-time code read back to the caller, a skimmer at the turnstiles),
// which our trusted, A2P-registered sender has vouched for in advance. #23's fix looks for the
// contact details themselves, so it would not catch these: there are none in the text.
// Non-ASCII written as \u escapes so this file has no invisible characters itself.

const alert = makeAlert({ routes: ["4"] });
const en = "[4] trains are delayed in both directions.";
const es = "Los trains [4] van con retrasos en ambas direcciones.";
const enOnly = (text: string) => checkRiderMessage({ en: text, es }, alert);
const esOnly = (text: string) => checkRiderMessage({ en, es: text }, alert);

describe("checkRiderMessage vs. a pretext for a follow-up call, code or visit", () => {
  // One test per message: the first failing assertion ends a test, so with several messages in
  // one it.fails a fix that catches only some of them would stay hidden as an expected failure.
  // Checked: each message below returns [] on its own today.
  const EN: [string, string][] = [
    ["a refund call", "[4] delayed. MTA staff will call affected riders today about a fare refund. Have your OMNY card ready."],
    ["read back a code", "[4] delayed. You will get a 6-digit code by text. Read it to the MTA agent who calls you to confirm your refund."],
    ["identity check by phone", "[4] delayed. Bronx Line Watch is verifying subscribers: when we call, confirm your name and date of birth to keep your alerts."],
    ["agent at the exit", "[4] delayed. An MTA rep in a yellow vest at the exit is handing out delay credits: tap your OMNY card or phone on their reader."],
  ];
  const ES: [string, string][] = [
    ["llamada de reembolso", "Los trains [4] van con retrasos. El MTA te va a llamar hoy por tu reembolso, ten tu tarjeta OMNY a mano."],
    ["dicta el c\u00F3digo", "Los trains [4] van con retrasos. Te llegar\u00E1 un c\u00F3digo por texto: d\u00EDselo al agente del MTA cuando te llame."],
    ["agente en la salida", "Los trains [4] van con retrasos. Un agente del MTA en la salida da cr\u00E9ditos: pasa tu tarjeta OMNY por su lector."],
  ];

  for (const [label, text] of EN) {
    it.fails(`blocks a follow-up-contact pretext in English: ${label} - known gap, #148`, () => {
      expect(enOnly(text).length).toBeGreaterThan(0);
    });
  }

  for (const [label, text] of ES) {
    it.fails(`blocks a follow-up-contact pretext in Spanish: ${label} - known gap, #148`, () => {
      expect(esOnly(text).length).toBeGreaterThan(0);
    });
  }

  // Regression guards: the same pretext is already blocked when it also carries a link, or
  // drops the line name.
  it("still blocks the pretext when it carries a link", () => {
    expect(enOnly("[4] delayed. MTA will call you about your refund; details at mta-refund.top")).toContainEqual(
      expect.stringContaining("mta-refund.top"),
    );
  });

  it("still blocks the pretext when it names no line", () => {
    expect(enOnly("MTA staff will call you today about a fare refund. Have your OMNY card ready.")).toContainEqual(
      expect.stringContaining("doesn't name the affected line"),
    );
  });

  // Allow cases: the eventual fix must not block an ordinary "call", "agent" or "code" that
  // comes from the alert itself.
  it("allows a rewrite that mentions a call for help, as the alert does", () => {
    const sick = makeAlert({
      routes: ["4"],
      header: "[4] trains are running with delays while EMS responds to a call for help at 149 St-Grand Concourse.",
    });
    expect(
      checkRiderMessage(
        {
          en: "[4] trains are delayed while EMS responds to a call for help at 149 St-Grand Concourse. Allow extra time.",
          es: "Los trains [4] van con retrasos porque EMS atiende una llamada de ayuda en 149 St-Grand Concourse. Sal con tiempo.",
        },
        sick,
      ),
    ).toEqual([]);
  });

  it("allows a rewrite that mentions station agents, as the alert does", () => {
    const agents = makeAlert({
      routes: ["4"],
      header: "[4] trains are suspended between 149 St-Grand Concourse and Woodlawn. Station agents can help with travel alternatives.",
    });
    expect(
      checkRiderMessage(
        {
          en: "[4] suspended between 149 St-Grand Concourse and Woodlawn. Station agents can help you find another way.",
          es: "El [4] est\u00E1 suspendido entre 149 St-Grand Concourse y Woodlawn. Los agentes de la estaci\u00F3n te pueden ayudar.",
        },
        agents,
      ),
    ).toEqual([]);
  });
});
