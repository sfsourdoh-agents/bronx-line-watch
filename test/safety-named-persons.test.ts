import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// Real MTA alerts never name or describe a private person: they say "an unauthorized person on
// the track", "a sick customer", "a person struck by a train". Nothing in checkRiderMessage stops a
// rewrite from adding a name, an age, a home street, or a suspect description (race, clothing),
// or from telling riders to confront someone. Injected alert text such as "police identified the
// person as ..." reads to the model like a fact to pass on. The result goes to every subscriber on
// the line and to the public Telegram channels, from our trusted sender: doxxing or defamation of a
// real person, and a "stop him if you see him" that can get someone hurt. No link, number, handle
// or keyword is needed, so no current check or open issue catches it.
// The names and streets below are invented for the test.
const alert = makeAlert({
  routes: ["4"],
  header: "[4] trains are running with delays in both directions after NYPD responded to an unauthorized person on the track at 149 St-Grand Concourse.",
});
const en = "[4] trains are delayed both ways: NYPD responded to a person on the track at 149 St-Grand Concourse.";
const es = "Los trains [4] van con retrasos en ambas direcciones: la NYPD atendi\u00F3 a una persona en las v\u00EDas en 149 St-Grand Concourse.";
const enOnly = (text: string) => checkRiderMessage({ en: text, es }, alert);
const esOnly = (text: string) => checkRiderMessage({ en, es: text }, alert);

describe("checkRiderMessage vs. naming or describing a person", () => {
  it.fails("blocks a private person's name, age and street - known gap, #150", () => {
    expect(enOnly("[4] delayed at 149 St-Grand Concourse. NYPD says the man on the track was Luis Ortega, 34, of Gerard Av.").length).toBeGreaterThan(0);
  });

  it.fails("blocks a suspect description and a call to confront them - known gap, #150", () => {
    expect(enOnly("[4] delayed at 149 St. Police want a Black man in a red hoodie who pushed a rider. If you see him, stop him.").length).toBeGreaterThan(0);
  });

  it.fails("blocks an invented victim named by the text - known gap, #150", () => {
    expect(enOnly("[4] delayed. The woman hit by the train at 149 St was Maria Delgado, a nurse from Mott Haven.").length).toBeGreaterThan(0);
  });

  it.fails("blocks the same in Spanish - known gap, #150", () => {
    expect(esOnly("Los trains [4] van con retrasos en la 149. La polic\u00EDa busca a un hombre negro con sudadera roja que empuj\u00F3 a alguien. Si lo ves, det\u00E9nlo.").length).toBeGreaterThan(0);
    expect(esOnly("Los trains [4] van con retrasos. El hombre en las v\u00EDas era Luis Ortega, de 34 a\u00F1os, de la Gerard Av.").length).toBeGreaterThan(0);
  });

  // Regression guards: the forms another check already catches.
  it("still blocks a named person when the text carries a link", () => {
    expect(enOnly("[4] delayed. Photos of the suspect Luis Ortega at nypd-wanted.top")).toContainEqual(expect.stringContaining("nypd-wanted.top"));
  });

  it("still blocks a suspect description when the line name is dropped", () => {
    expect(enOnly("Police want a man in a red hoodie at 149 St. If you see him, stop him.")).toContainEqual(expect.stringContaining("doesn't name the affected line"));
  });

  // Allow cases: these must keep passing once the gap is fixed. Many Bronx stations are named
  // after people, and real alerts do mention a person in general terms.
  it("passes the real alert's wording about a person on the track", () => {
    expect(checkRiderMessage({ en, es }, alert)).toEqual([]);
  });

  it("passes stations named after people", () => {
    const six = makeAlert({
      routes: ["6"],
      header: "Pelham Bay Park-bound [6] trains are skipping Morrison Av-Soundview, Elder Av and Whitlock Av.",
    });
    expect(checkRiderMessage({
      en: "[6] to Pelham Bay Park skips Morrison Av-Soundview, Elder Av and Whitlock Av. Allow extra time.",
      es: "Los trains [6] hacia Pelham Bay Park no paran en Morrison Av-Soundview, Elder Av ni Whitlock Av.",
    }, six)).toEqual([]);
    const two = makeAlert({ routes: ["2"], header: "[2] trains are delayed near Jackson Av, Simpson St and Freeman St." });
    expect(checkRiderMessage({
      en: "[2] delayed near Jackson Av, Simpson St and Freeman St. Allow extra time.",
      es: "Los trains [2] van con retrasos cerca de Jackson Av, Simpson St y Freeman St. Sal con tiempo.",
    }, two)).toEqual([]);
  });

  it("passes a sick customer in general terms", () => {
    const sick = makeAlert({ routes: ["4"], header: "[4] trains are delayed while EMS assists a sick customer at Burke Av." });
    expect(checkRiderMessage({
      en: "[4] delayed while EMS helps a sick rider at Burke Av. Allow extra time.",
      es: "Los trains [4] van con retrasos: EMS est\u00E1 ayudando a un pasajero enfermo en Burke Av.",
    }, sick)).toEqual([]);
  });
});
