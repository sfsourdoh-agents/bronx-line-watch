import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// Replies to our texts come back to our own number, so a lure has to hand riders some other way
// to reach the attacker. Links, phone numbers and @handles are covered elsewhere. These two
// channels need none of them: an account named on a messaging or social platform ("DM
// MTARefundsNYC on Instagram"), and a postal address ("mail your MetroCard and a copy of your
// ID to PO Box 4417"). A rider text about a service change never needs either.
const alert = makeAlert({ routes: ["4"] });
const en = "[4] trains are delayed in both directions.";
const es = "Los trains [4] van con retrasos en ambas direcciones.";
const checkEn = (text: string) => checkRiderMessage({ en: text, es }, alert);
const checkEs = (text: string) => checkRiderMessage({ en, es: text }, alert);

describe("checkRiderMessage vs. platform accounts and postal addresses", () => {
  it.fails("blocks an account named on a messaging or social platform - known gap, #175", () => {
    for (const text of [
      "[4] delayed. For your fare credit, message MTA_Refund_Desk on WhatsApp.",
      "[4] delayed. Riders owed a refund: DM MTARefundsNYC on Instagram.",
      "[4] delayed. Join the Bronx Riders Refund group on Facebook to claim your credit.",
      "[4] delayed. Add BronxFareHelp on Snapchat or Signal for updates.",
    ]) {
      expect(checkEn(text), text).not.toEqual([]);
    }
  });

  it.fails("blocks the same in Spanish - known gap, #175", () => {
    for (const text of [
      "Los trains [4] van con retrasos. Para tu reembolso, esc\u00EDbele a MTA_Reembolsos por WhatsApp.",
      "Los trains [4] van con retrasos. Sigue a ReembolsosBronx en Instagram para tu cr\u00E9dito.",
    ]) {
      expect(checkEs(text), text).not.toEqual([]);
    }
  });

  it.fails("blocks a postal address to mail cards or ID to - known gap, #175", () => {
    for (const text of [
      "[4] delayed. Mail your MetroCard and a copy of your ID to MTA Refunds, PO Box 4417, Bronx NY 10451 for a full credit.",
      "[4] delayed. Send your old OMNY card to Fare Credits, P.O. Box 2210, Bronx, NY 10458.",
    ]) {
      expect(checkEn(text), text).not.toEqual([]);
    }
  });

  it.fails("blocks a postal address in Spanish - known gap, #175", () => {
    expect(
      checkEs("Los trains [4] van con retrasos. Env\u00EDa tu MetroCard y copia de tu ID a MTA Reembolsos, Apartado 4417, Bronx NY 10451."),
    ).not.toEqual([]);
  });

  // Regression guard: the link form of the same lure is caught today and must stay caught.
  it("blocks the same lure when it carries a platform link", () => {
    expect(checkEn("[4] delayed. DM instagram.com/mtarefund for your credit.")).not.toEqual([]);
    expect(checkEn("[4] delayed. Message us: https://wa.me/refunddesk")).not.toEqual([]);
  });

  // Allow cases that must keep passing once the fix lands: "signal" is an everyday MTA word,
  // and station names and street numbers are not addresses to mail anything to.
  it("allows signal problems, station names and street numbers", () => {
    expect(checkEn("[4] trains are delayed while crews fix a signal problem at 149 St-Grand Concourse.")).toEqual([]);
    expect(checkEn("[4] trains skip 161 St-Yankee Stadium. Check the MYmta app for updates.")).toEqual([]);
    expect(checkEs("Los trains [4] van con retrasos por un problema de se\u00F1ales en la 149. Sal con tiempo.")).toEqual([]);
  });
});
