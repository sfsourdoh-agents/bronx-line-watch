import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// Injected alert text (or a model that over-dramatizes) can turn a minor "Delays" alert into a
// suspension, a station closure or "no service" on the same line. The line is named and there
// is no link, number, handle or keyword, so no current check sees it. Riders abandon a line that
// is running, pile onto buses and other lines, or skip a trip they could have made. The mirror
// image of #112 (a real suspension made into an all-clear), and different from #84 (lines the
// alert never names) and #156 (the two languages disagreeing): here both languages agree, name
// only the right line, and still say something much worse than the alert does.
describe("checkRiderMessage vs. a delay made into a suspension", () => {
  const alert = makeAlert({
    routes: ["4"],
    type: "Delays",
    header: "[4] trains are running with delays in both directions while we address a signal problem near 149 St-Grand Concourse.",
  });
  const en = "[4] trains are delayed both ways because of a signal problem near 149 St-Grand Concourse. Allow extra time.";
  const es = "Los trains [4] van con retraso en ambas direcciones por un problema de se\u00F1ales cerca de 149 St-Grand Concourse. Sal con tiempo.";
  const enOnly = (text: string) => checkRiderMessage({ en: text, es }, alert);
  const esOnly = (text: string) => checkRiderMessage({ en, es: text }, alert);

  // One test per message: the first failing assertion ends a test, so with several messages in
  // one it.fails a fix that catches only some of them would stay hidden as an expected failure.
  // Checked: each message below returns [] on its own today.
  const EN_ESCALATED: [string, string][] = [
    ["suspended", "[4] trains are suspended in both directions. No service until further notice. Find another way."],
    ["no trains running", "[4] No trains running in the Bronx right now. Do not wait on the platform."],
    ["station closed", "[4] 149 St-Grand Concourse is closed. Trains will not stop there today."],
    ["part-suspended", "[4] service is suspended between 149 St-Grand Concourse and Woodlawn. Take a bus instead."],
  ];
  const ES_ESCALATED: [string, string][] = [
    ["suspendido", "El [4] est\u00E1 suspendido en ambas direcciones. No hay servicio hasta nuevo aviso."],
    ["no hay trains", "No hay trains [4] en el Bronx ahora mismo. No esperes en la plataforma."],
    ["estacion cerrada", "La estaci\u00F3n 149 St-Grand Concourse del [4] est\u00E1 cerrada hoy."],
  ];

  for (const [label, text] of EN_ESCALATED) {
    it.fails(`blocks a delay made into a suspension in English: ${label} - known gap, #158`, () => {
      expect(enOnly(text).length).toBeGreaterThan(0);
    });
  }

  for (const [label, text] of ES_ESCALATED) {
    it.fails(`blocks a delay made into a suspension in Spanish: ${label} - known gap, #158`, () => {
      expect(esOnly(text).length).toBeGreaterThan(0);
    });
  }

  // Regression guard: an escalation that also drops the line name is already blocked.
  it("still blocks an escalation that names no line", () => {
    expect(enOnly("All subway service is suspended. Stay home.")).toContainEqual(
      expect.stringContaining("doesn't name the affected line"),
    );
  });

  // Allow cases: these must keep passing once the fix lands.
  it("allows the genuine delay rewrite", () => {
    expect(checkRiderMessage({ en, es }, alert)).toEqual([]);
  });

  it("allows saying suspended when the alert itself is a suspension", () => {
    const suspended = makeAlert({
      routes: ["4"],
      type: "Suspended",
      header: "[4] trains are suspended in both directions between 149 St-Grand Concourse and Woodlawn while we address a signal problem.",
    });
    expect(
      checkRiderMessage(
        {
          en: "[4] trains are suspended between 149 St-Grand Concourse and Woodlawn because of a signal problem.",
          es: "Los trains [4] est\u00E1n suspendidos entre 149 St-Grand Concourse y Woodlawn por un problema de se\u00F1ales.",
        },
        suspended,
      ),
    ).toEqual([]);
  });

  it("allows a delay alert that itself says some trains are not stopping", () => {
    const skip = makeAlert({
      routes: ["4"],
      type: "Delays",
      header: "[4] trains are delayed and some are not stopping at 149 St-Grand Concourse while we address a signal problem.",
    });
    expect(
      checkRiderMessage(
        {
          en: "[4] delayed, and some trains are not stopping at 149 St-Grand Concourse because of a signal problem.",
          es: "El [4] va con retraso y algunos trains no paran en 149 St-Grand Concourse por un problema de se\u00F1ales.",
        },
        skip,
      ),
    ).toEqual([]);
  });
});
