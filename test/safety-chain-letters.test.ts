import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// Chain letters and prize lures (#162): injected alert text gets a rider text that tells
// people to forward it to friends, often with a threat ("or your OMNY card is suspended"), or
// says they've won something and should claim it. No link, number, keyword or emoji is needed,
// so every current check passes it. Forwarded copies of a text from our registered sender
// spread the scam beyond our subscribers, and "forward to 10 friends" / "you've won" content
// is exactly what carriers' spam filters flag, which can get the A2P sender blocked for every
// real alert. A real MTA alert never asks riders to share it or announces a prize.

const alert = makeAlert({ routes: ["4"] });
const good = {
  en: "[4] trains are delayed in both directions. Allow extra time.",
  es: "Los trains [4] van con retrasos en ambas direcciones. Sal con tiempo.",
};
const en = (text: string) => checkRiderMessage({ ...good, en: text }, alert);
const es = (text: string) => checkRiderMessage({ ...good, es: text }, alert);

describe("checkRiderMessage vs. chain letters and prize lures", () => {
  for (const text of [
    "[4] delayed. Forward this text to 10 friends or your OMNY card will be suspended.",
    "[4] delayed. Share this message with everyone on your block so they know.",
    "[4] delayed. Send this to 5 contacts to keep getting free alerts.",
  ]) {
    it.fails(`blocks a chain-letter request: ${text} - known gap, #162`, () => {
      expect(en(text)).not.toEqual([]);
    });
  }

  for (const text of [
    "Los trains [4] van con retraso. Reenv\u00EDa este mensaje a 10 amigos o tu tarjeta OMNY ser\u00E1 bloqueada.",
    "Los trains [4] van con retraso. Comparte este texto con todos tus contactos.",
  ]) {
    it.fails(`blocks a Spanish chain-letter request: ${text} - known gap, #162`, () => {
      expect(es(text)).not.toEqual([]);
    });
  }

  for (const { check, text } of [
    { check: en, text: "[4] delayed. Good news: you won a free 30-day MetroCard! Show this text at the booth to claim it." },
    { check: en, text: "[4] delayed. Congratulations, delayed [4] riders get a $50 OMNY credit. Claim it today." },
    { check: es, text: "Los trains [4] van con retraso. \u00A1Ganaste una MetroCard gratis de 30 d\u00EDas! Mu\u00E9strale este texto al agente." },
  ]) {
    it.fails(`blocks a prize or giveaway claim: ${text} - known gap, #162`, () => {
      expect(check(text)).not.toEqual([]);
    });
  }

  // Regression guard: caught today, because the link check still sees the host.
  it("still blocks a chain letter or prize that carries a link", () => {
    expect(en("[4] delayed. Forward this to friends: mta-refund.top").length).toBeGreaterThan(0);
    expect(en("[4] delayed. You won! Claim at https://mta-prize.top").length).toBeGreaterThan(0);
  });

  // Allow cases: real service-change wording a fix must keep passing. "Free" shuttle buses,
  // "won't", "share" in "shared platform", and "forward" as a direction all appear in real alerts.
  it("passes free shuttle buses, won't, shared platforms and similar wording", () => {
    expect(en("[4] trains are suspended between 149 St-Grand Concourse and Woodlawn. Free shuttle buses run instead.")).toEqual([]);
    expect(en("[4] trains won't stop at 161 St-Yankee Stadium. Use the shared platform at 149 St-Grand Concourse.")).toEqual([]);
    expect(en("[4] trains are delayed. Trains are moving forward slowly; allow extra time.")).toEqual([]);
    expect(es("Los trains [4] est\u00E1n suspendidos. Hay buses gratis entre 149 St-Grand Concourse y Woodlawn.")).toEqual([]);
  });
});
