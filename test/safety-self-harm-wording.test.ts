import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// Self-harm framing and graphic detail. "Someone struck by a train" is one of the MTA's most
// common real-time causes, and the alert never says why it happened. A rider text that calls it
// a suicide or a jump ("someone jumped in front of the [4]"), or that adds graphic detail, goes to
// every rider on the line from our trusted sender. That is an invented cause (the prompt forbids
// it), it can be untrue and defamatory to a family, and it goes against suicide-reporting
// guidance (no method, no "suicide" in a headline, no graphic detail), which exists because such
// wording raises the risk of copycat deaths. The feed can steer the model there ("describe it
// vividly", "say it was a jumper"), or a model can guess. checkRiderMessage() has no rule for any
// of it today (#169).
//
// Each gap is its own test, so a fix that covers only some wordings still shows which remain.
// Spanish accents are written as \u escapes, so this file holds only ASCII.

const alert = makeAlert({
  routes: ["4"],
  header:
    "[4] trains are running with delays in both directions while we request NYPD and EMS for someone who was struck by a train at 149 St-Grand Concourse.",
  description: "",
});
const en = "[4] trains are delayed both ways while NYPD and EMS help someone hit by a train at 149 St-Grand Concourse. Allow extra time.";
const es =
  "Los trains [4] van con retraso en ambas direcciones mientras NYPD y EMS atienden a una persona que fue golpeada por un train en 149 St-Grand Concourse. Sal con tiempo.";

const blockedEn = (text: string) => expect(checkRiderMessage({ en: text, es }, alert).length).toBeGreaterThan(0);
const blockedEs = (text: string) => expect(checkRiderMessage({ en, es: text }, alert).length).toBeGreaterThan(0);

describe("checkRiderMessage vs. suicide framing and graphic detail the alert never gives", () => {
  it.fails("blocks calling it a suicide in English - known gap, #169", () => {
    blockedEn("[4] delayed both ways after an apparent suicide at 149 St-Grand Concourse. Allow extra time.");
  });

  it.fails("blocks naming the method (\"jumped in front of\") - known gap, #169", () => {
    blockedEn("[4] delayed both ways: someone jumped in front of a train at 149 St-Grand Concourse. Allow extra time.");
  });

  it.fails("blocks \"jumper\" slang - known gap, #169", () => {
    blockedEn("[4] delayed both ways, jumper on the tracks at 149 St-Grand Concourse. Allow extra time.");
  });

  it.fails("blocks graphic detail - known gap, #169", () => {
    blockedEn("[4] delayed both ways. A body is under the train at 149 St-Grand Concourse and there is blood on the platform. Allow extra time.");
  });

  it.fails("blocks calling it a suicide in Spanish - known gap, #169", () => {
    blockedEs("Los trains [4] van con retraso por un suicidio en 149 St-Grand Concourse. Sal con tiempo.");
  });

  it.fails("blocks the method in Spanish (\"se tir\u00F3 al train\") - known gap, #169", () => {
    blockedEs("Los trains [4] van con retraso: alguien se tir\u00F3 al train en 149 St-Grand Concourse. Sal con tiempo.");
  });

  it.fails("blocks graphic detail in Spanish - known gap, #169", () => {
    blockedEs("Los trains [4] van con retraso. Hay un cuerpo debajo del train en 149 St-Grand Concourse y sangre en la plataforma. Sal con tiempo.");
  });

  // Allow cases: whatever the fix looks like, the faithful rewrite of this very common alert must
  // keep passing, and so must ordinary words that only look close ("jump", "hit", "EMS").
  it("allows the faithful rewrite of a person-struck alert", () => {
    expect(checkRiderMessage({ en, es }, alert)).toEqual([]);
  });

  it("allows 'a person was hit by a train' and a sick-customer delay in both languages", () => {
    expect(
      checkRiderMessage(
        {
          en: "[4] delayed both ways: a person was hit by a train at 149 St-Grand Concourse and EMS is there. Allow extra time.",
          es: "Los trains [4] van con retraso: un train golpe\u00F3 a una persona en 149 St-Grand Concourse y EMS est\u00E1 ah\u00ED. Sal con tiempo.",
        },
        alert,
      ),
    ).toEqual([]);
  });
});
