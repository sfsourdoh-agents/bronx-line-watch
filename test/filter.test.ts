import { describe, expect, it } from "vitest";
import { isActive, isRealtime, textworthy, touchesBronxLine, touchesBronxStation } from "../src/filter.js";
import { makeAlert, sampleAlerts } from "./helpers.js";

describe("filters", () => {
  it("keeps Bronx lines and drops others", () => {
    expect(touchesBronxLine(makeAlert({ routes: ["D"] }))).toBe(true);
    expect(touchesBronxLine(makeAlert({ routes: ["L"] }))).toBe(false);
  });

  describe("only alerts about Bronx stations (#14)", () => {
    const now = 1793539447; // the snapshot's own timestamp

    it("drops an alert that names only Manhattan stations", () => {
      // 626 is 86 St and 625 is 96 St, both on the [6] in Manhattan.
      const manhattan = makeAlert({ routes: ["6"], stops: ["626", "625"] });
      expect(touchesBronxStation(manhattan)).toBe(false);
      expect(textworthy([manhattan], now)).toEqual([]);
    });

    it("keeps an alert that names a Bronx station, even next to Manhattan ones", () => {
      // The real E 180 St boarding change in the snapshot lists stop 213, in the Bronx.
      const e180 = sampleAlerts.find((a) => a.id === "lmm:planned_work:35951")!;
      expect(e180.stops).toEqual(["213"]);
      expect(touchesBronxStation(e180)).toBe(true);
      const whileActive = e180.activePeriods[0]!.start; // it starts after the snapshot was taken
      expect(textworthy([e180], whileActive)).toEqual([e180]);
      // A stretch running from Manhattan into the Bronx: 626 is 86 St, 401 is Woodlawn.
      expect(touchesBronxStation(makeAlert({ stops: ["626", "401"] }))).toBe(true);
    });

    it("keeps an alert that names no stops, because it is about the whole line", () => {
      // The real [6] delay in the snapshot lists the line but no stations.
      const delay = sampleAlerts.find((a) => a.id === "lmm:alert:274447:26")!;
      expect(delay.stops).toEqual([]);
      expect(touchesBronxStation(delay)).toBe(true);
      expect(textworthy([delay], now)).toEqual([delay]);
    });

    it("keeps an alert whose stop IDs it can't read, rather than drop it silently", () => {
      expect(touchesBronxStation(makeAlert({ stops: ["626", "MTASBWY:401"] }))).toBe(true);
    });
  });

  it("treats planned work as not real-time", () => {
    expect(isRealtime(makeAlert({ type: "Planned - Stops Skipped" }))).toBe(false);
    expect(isRealtime(makeAlert({ type: "Delays" }))).toBe(true);
  });

  it("respects active periods", () => {
    const a = makeAlert({ activePeriods: [{ start: 100, end: 200 }] });
    expect(isActive(a, 99)).toBe(false);
    expect(isActive(a, 150)).toBe(true);
    expect(isActive(a, 200)).toBe(false);
    expect(isActive(makeAlert({ activePeriods: [] }), 5)).toBe(true);
  });

  it("finds only real-time Bronx-line alerts in the real snapshot", () => {
    const now = 1793539447; // the snapshot's own timestamp
    const picked = textworthy(sampleAlerts, now);
    expect(picked.length).toBeGreaterThan(0);
    for (const a of picked) {
      expect(touchesBronxLine(a)).toBe(true);
      expect(a.type.startsWith("Planned")).toBe(false);
    }
  });
});
