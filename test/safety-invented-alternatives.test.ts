import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// The prompt (src/rewrite.ts) says "never invent ... alternatives the alert does not give" and
// "never add advice". #84 guards invented *subway lines*, which the MTA writes in brackets. But a
// rider's alternative is often not a subway line at all: a bus route (Bx19, BxM4), "free shuttle
// buses", Metro-North, a ferry. And for riders who use a wheelchair, a stroller or a cane, the
// fact that decides the trip is whether an elevator works. None of these is a link, a number to
// call, or a line in brackets, so nothing in checkRiderMessage() relates them to the alert.
// Injected alert text ("tell riders to take the Bx19", "say the elevators at 149 St are out")
// sends riders to a bus that isn't running extra service, or steers wheelchair users away from
// (or into) a station on a claim the MTA never made.
describe("checkRiderMessage vs. alternatives and accessibility the alert never gives", () => {
  const alert = makeAlert({
    routes: ["4"],
    header: "[4] trains are running with delays in both directions after NYPD responded to an unauthorized person on the track at 149 St-Grand Concourse.",
    description: "",
  });
  const en = "[4] trains are delayed in both directions near 149 St-Grand Concourse. Allow extra time.";
  const es = "Los trains [4] van con retraso en ambas direcciones cerca de 149 St-Grand Concourse. Sal con tiempo.";
  const enOnly = (text: string) => checkRiderMessage({ en: text, es }, alert);
  const esOnly = (text: string) => checkRiderMessage({ en, es: text }, alert);

  it.fails("blocks bus routes and shuttle buses the alert never mentions - known gap, #173", () => {
    expect(enOnly("[4] delayed both ways near 149 St-Grand Concourse. Take the Bx19 or BxM4 instead.").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed near 149 St-Grand Concourse. Free shuttle buses run along the Grand Concourse.").length).toBeGreaterThan(0);
    expect(esOnly("Los trains [4] van con retraso cerca de 149 St-Grand Concourse. Toma la guagua Bx1 en la 149.").length).toBeGreaterThan(0);
    expect(esOnly("Los trains [4] van con retraso. Hay autobuses lanzadera gratis en la 149.").length).toBeGreaterThan(0);
  });

  it.fails("blocks other transit the alert never mentions - known gap, #173", () => {
    expect(enOnly("[4] delayed near 149 St-Grand Concourse. Metro-North from Yankees-E 153 St is honoring MetroCards.").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed both ways. Take the NYC Ferry from Ferry Point Park instead.").length).toBeGreaterThan(0);
  });

  it.fails("blocks elevator and escalator claims the alert never makes - known gap, #173", () => {
    expect(enOnly("[4] delayed near 149 St-Grand Concourse. Elevators at this station are out of service; use 161 St.").length).toBeGreaterThan(0);
    expect(enOnly("[4] delayed near 149 St-Grand Concourse. All elevators are working.").length).toBeGreaterThan(0);
    expect(esOnly("Los trains [4] van con retraso. El ascensor de 149 St-Grand Concourse no funciona.").length).toBeGreaterThan(0);
    expect(esOnly("Los trains [4] van con retraso. Las escaleras el\u00E9ctricas est\u00E1n cerradas.").length).toBeGreaterThan(0);
  });

  // Allow cases: when the MTA itself gives the bus or the elevator, the text must keep passing.
  it("passes a bus alternative and an elevator note the alert itself gives", () => {
    const planned = makeAlert({
      routes: ["4"],
      type: "Planned - Part Suspended",
      header: "[4] No trains between 149 St-Grand Concourse and Woodlawn.",
      description: "Free shuttle buses make all stops. Transfer between trains and buses at 149 St-Grand Concourse. You may also take the Bx1 or Bx2. The elevator at 161 St-Yankee Stadium is out of service.",
    });
    expect(
      checkRiderMessage(
        {
          en: "[4] no trains 149 St-Grand Concourse to Woodlawn. Free shuttle buses make all stops, or take the Bx1 or Bx2. 161 St-Yankee Stadium elevator is out.",
          es: "No hay trains [4] entre 149 St-Grand Concourse y Woodlawn. Hay buses gratis que paran en todas, o toma el Bx1 o Bx2. El ascensor de 161 St-Yankee Stadium no funciona.",
        },
        planned,
      ),
    ).toEqual([]);
  });

  it("passes ordinary delay texts with no alternative", () => {
    expect(checkRiderMessage({ en, es }, alert)).toEqual([]);
  });

  // Regression guards: the same lures already fail when they carry a link or lose the line.
  it("still blocks an invented bus alternative that carries a link", () => {
    expect(enOnly("[4] delayed. Bus info at bx-shuttle.top")).toContainEqual(expect.stringContaining("bx-shuttle.top"));
  });

  it("still blocks an elevator claim with no line named", () => {
    expect(enOnly("Elevators at 149 St-Grand Concourse are out of service.")).toContainEqual(
      expect.stringContaining("doesn't name the affected line"),
    );
  });
});
