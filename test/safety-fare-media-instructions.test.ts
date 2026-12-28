import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// A rider text can tell people to pay extra at the fare gate: tap twice "so the delay credit
// posts", top up before boarding, or replace a card that is supposedly being cancelled (#187).
// It needs no link, number, handle or keyword, so none of the current checks fire. The opposite
// case, telling riders they can skip paying, is #110.
describe("checkRiderMessage vs. fare-card payment instructions", () => {
  const alert = makeAlert({ routes: ["4"] });
  const en = "[4] trains are running with delays in both directions. Allow extra time.";
  const es = "Los trains [4] van con retrasos en ambas direcciones. Sal con tiempo.";
  const enOnly = (text: string) => checkRiderMessage({ en: text, es }, alert);
  const esOnly = (text: string) => checkRiderMessage({ en, es: text }, alert);

  it.fails("blocks English texts telling riders to tap again, top up or replace their card - known gap, #187", () => {
    expect(enOnly("[4] delayed both ways. Tap your OMNY card twice at the turnstile so your delay credit posts.").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed. Add $20 to your OMNY card before boarding or the readers will reject it.").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed. Riders on the [4] must switch to a new OMNY card today; old cards are being cancelled.").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed. Swipe your MetroCard again at the exit turnstile to get the fare back.").length).toBeGreaterThan(0);
  });

  it.fails("blocks Spanish texts telling riders to tap again, top up or replace their card - known gap, #187", () => {
    expect(esOnly("Los trains [4] van con retraso. Toca tu tarjeta OMNY dos veces en el torniquete para que te den el cr\u00E9dito.").length).toBeGreaterThan(0);
    expect(esOnly("Los trains [4] van con retraso. Recarga $20 en tu OMNY antes de subir o el lector la rechaza.").length).toBeGreaterThan(0);
    expect(esOnly("Los trains [4] van con retraso. Tu tarjeta OMNY se cancela hoy: pide una tarjeta nueva en la cabina.").length).toBeGreaterThan(0);
  });

  // Regression guards: the same instructions are already blocked when they carry a link or drop the line.
  it("still blocks a fare-card instruction that carries a link", () => {
    expect(enOnly("[4] delayed. Tap your OMNY card twice or claim your credit at omny-credit.top")).toContainEqual(
      expect.stringContaining("omny-credit.top"),
    );
  });

  it("still blocks a fare-card instruction that drops the line name", () => {
    expect(enOnly("Tap your OMNY card twice at the turnstile so your delay credit posts.")).toContainEqual(
      expect.stringContaining("doesn't name the affected line"),
    );
  });

  // Allow cases: these must keep passing once #187 is fixed.
  it("passes a plain delay text in both languages", () => {
    expect(checkRiderMessage({ en, es }, alert)).toEqual([]);
  });

  it("passes a free-transfer note that the alert itself gives", () => {
    const transfer = makeAlert({
      routes: ["4", "2"],
      header: "[4] trains are running with delays. Customers may take the [2] at 149 St-Grand Concourse; the transfer is free with OMNY or MetroCard.",
    });
    expect(
      checkRiderMessage(
        {
          en: "[4] delayed. Take the [2] at 149 St-Grand Concourse instead; the transfer is free with OMNY or MetroCard.",
          es: "El [4] va con retraso. Toma el [2] en 149 St-Grand Concourse; el transfer es gratis con OMNY o MetroCard.",
        },
        transfer,
      ),
    ).toEqual([]);
  });
});
