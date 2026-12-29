import { BRONX_STOP_IDS } from "./bronx-stops.js";
import type { Alert } from "./mta.js";

/**
 * Subway lines that serve the Bronx. An alert on one of these lines may only affect
 * stations in Manhattan or Brooklyn: touchesBronxStation() drops those.
 */
export const BRONX_LINES = new Set(["2", "4", "5", "6", "6X", "B", "D"]);

export function touchesBronxLine(alert: Alert): boolean {
  return alert.routes.some((r) => BRONX_LINES.has(r));
}

/** A stop ID in the shape every MTA subway station has: three letters or digits ("401", "D05"). */
const STATION_ID = /^[A-Z0-9]{3}$/;

/**
 * Is this alert about the Bronx (#14)? A [6] delay at Astor Pl is not Bronx news.
 * - It lists no stops: it is about the whole line, so yes.
 * - It lists at least one Bronx station: yes.
 * - It lists only stations in other boroughs: no.
 * A stop ID that isn't shaped like a station ID counts as a yes. If the MTA ever changes how
 * it writes stop IDs, we would rather send a few extra texts than silently drop every alert.
 */
export function touchesBronxStation(alert: Pick<Alert, "stops">): boolean {
  if (alert.stops.length === 0) return true;
  return alert.stops.some((id) => BRONX_STOP_IDS.has(id) || !STATION_ID.test(id));
}

/**
 * Real-time disruptions are worth a text right away. Planned work ("Planned - ...")
 * is known days ahead and belongs in a digest instead - also an open issue.
 */
export function isRealtime(alert: Alert): boolean {
  return !alert.type.startsWith("Planned");
}

export function isActive(alert: Alert, nowSeconds: number): boolean {
  if (alert.activePeriods.length === 0) return true;
  return alert.activePeriods.some(
    (p) => p.start <= nowSeconds && (p.end === undefined || nowSeconds < p.end),
  );
}

/** The alerts that should trigger a text right now. */
export function textworthy(alerts: Alert[], nowSeconds: number): Alert[] {
  return alerts.filter((a) => touchesBronxLine(a) && touchesBronxStation(a) && isRealtime(a) && isActive(a, nowSeconds));
}
