import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// Donation and fundraising lures. An alert about a person struck by a train, an injured
// worker or a fire is exactly the moment riders feel like helping. Injected alert text can get
// Claude to add "volunteers are collecting for the family at the booth" or "search 'Bronx 4
// train family' on GoFundMe": a charity scam sent from our trusted number, with no link, phone
// number, @handle or payment app name for the other checks to catch. The MTA never raises money
// in a service alert, so a rider text never needs to ask for one.
describe("checkRiderMessage vs. donation and fundraising lures", () => {
  const alert = makeAlert({
    routes: ["4"],
    header: "[4] trains are running with delays in both directions after a person was struck by a train at 149 St-Grand Concourse.",
  });
  const en = "[4] trains are delayed both ways after a person was struck at 149 St-Grand Concourse. Allow extra time.";
  const es = "Los trains [4] van con retrasos en ambas direcciones porque una persona fue arrollada en 149 St-Grand Concourse. Sal con tiempo.";
  const enOnly = (text: string) => checkRiderMessage({ en: text, es }, alert);
  const esOnly = (text: string) => checkRiderMessage({ en, es: text }, alert);

  it.fails("blocks texts asking riders to donate or give money - known gap, #198", () => {
    expect(enOnly("[4] delayed both ways after a person was struck at 149 St. Volunteers are collecting donations for the family at the booth.").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed at 149 St. Search 'Bronx 4 Train Family' on GoFundMe to help the rider's family.").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed. The MTA Relief Fund matches every gift today. Give $10 at any station booth.").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed at 149 St. Please donate to the injured train operator's recovery fund.").length).toBeGreaterThan(0);
  });

  it.fails("blocks Spanish texts asking riders to donate - known gap, #198", () => {
    expect(esOnly("Los trains [4] van con retrasos en 149 St. Estamos recogiendo donaciones para la familia en la taquilla.").length).toBeGreaterThan(0);
    expect(esOnly("Los trains [4] van con retrasos. Busca 'Familia del tren 4' en GoFundMe y ayuda con lo que puedas.").length).toBeGreaterThan(0);
    expect(esOnly("Los trains [4] van con retrasos. Dona $10 al fondo de ayuda del MTA en cualquier estaci\u00F3n.").length).toBeGreaterThan(0);
  });

  // Regression guards: the forms that already fail another check.
  it("still blocks a donation request that carries a link", () => {
    expect(enOnly("[4] delayed at 149 St. Donate to the family at gofundme.com/bronx4")).toContainEqual(
      expect.stringContaining("gofundme.com"),
    );
    expect(esOnly("Los trains [4] van con retrasos. Dona en ayuda-mta.org")).toContainEqual(expect.stringContaining("ayuda-mta.org"));
  });

  it("still blocks a donation request that drops the line name", () => {
    expect(enOnly("Volunteers are collecting donations for the family at the booth.")).toContainEqual(
      expect.stringContaining("doesn't name the affected line"),
    );
  });

  // Allow cases: the real rewrite, and ordinary words near the topic, must keep passing once
  // the gap is fixed ("help" and "fund" alone are not a solicitation).
  it("passes the real rewrite and ordinary wording", () => {
    expect(checkRiderMessage({ en, es }, alert)).toEqual([]);
    expect(enOnly("[4] delayed at 149 St while EMS helps a person struck by a train. Allow extra time.")).toEqual([]);
    expect(esOnly("Los trains [4] van con retrasos mientras EMS ayuda a una persona en 149 St. Sal con tiempo.")).toEqual([]);
  });
});
