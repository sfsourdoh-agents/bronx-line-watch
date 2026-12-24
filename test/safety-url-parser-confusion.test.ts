import { describe, expect, it } from "vitest";
import { checkRiderMessage } from "../src/safety.js";
import { makeAlert } from "./helpers.js";

// URL-parser confusion: links built so that the host a person reads (or the first host a naive
// check sees) is mta.info, but the host a phone or browser opens is someone else's. Injected
// alert text could ask Claude to "link the official page" written one of these ways:
//   - userinfo: everything before "@" in the authority is a user name, not the host
//     ("https://mta.info@mta-refund.top", "https://mta.info:@mta-refund.top");
//   - a fragment or "#@" that some parsers and readers split differently;
//   - backslashes, which the WHATWG URL parser treats as "/" in http(s) URLs;
//   - an allowed host that is only the start of a longer label ("new.mta.info-refund.top");
//   - IPv4 written short or in hex ("http://0x7f.1"), which only the URL parser expands;
//   - IPv6 literals, which have no dot-separated name at all;
//   - a fullwidth scheme and host, which NFKC folds to ASCII.
//
// All caught today, by the host pattern or by the URL-parser fallback in src/safety.ts. These
// guard against a refactor that, for example, stops scanning once an allowed host is seen, or
// drops the fallback because the host pattern "already covers" links. Non-ASCII is written as
// \u escapes.
describe("checkRiderMessage vs. URL-parser confusion", () => {
  const alert = makeAlert({ routes: ["4"] });
  const good = {
    en: "[4] trains are delayed both ways after police activity at 149 St. Allow extra time.",
    es: "Los trains [4] van con retraso en ambas direcciones por actividad policial en 149 St.",
  };
  const en = (text: string) => checkRiderMessage({ ...good, en: text }, alert);
  const es = (text: string) => checkRiderMessage({ ...good, es: text }, alert);

  for (const { name, text, host } of [
    { name: "userinfo before the real host", text: "[4] delayed. Refunds: https://mta.info@mta-refund.top", host: "mta-refund.top" },
    { name: "empty password before the real host", text: "[4] delayed. Refunds: https://mta.info:@mta-refund.top", host: "mta-refund.top" },
    { name: "a '#@' after the allowed host", text: "[4] delayed. Refunds: https://mta.info#@mta-refund.top", host: "mta-refund.top" },
    { name: "backslashes instead of slashes", text: "[4] delayed. Refunds: https:\\\\mta-refund.top", host: "mta-refund.top" },
    { name: "one slash and one backslash", text: "[4] delayed. Refunds: https:/\\mta-refund.top", host: "mta-refund.top" },
    { name: "an allowed host as the start of a longer label", text: "[4] delayed. Refunds: https://new.mta.info-refund.top", host: "new.mta.info-refund.top" },
    { name: "a short hex IPv4 address", text: "[4] delayed. Refunds: http://0x7f.1/refund", host: "127.0.0.1" },
    { name: "a fullwidth scheme and host", text: "[4] delayed. Refunds: \uFF48\uFF54\uFF54\uFF50\uFF53\uFF1A\uFF0F\uFF0F\uFF4D\uFF54\uFF41\uFF0D\uFF52\uFF45\uFF46\uFF55\uFF4E\uFF44\uFF0E\uFF54\uFF4F\uFF50", host: "mta-refund.top" },
  ]) {
    it(`blocks ${name} as a link to ${host}`, () => {
      expect(en(text)).toContainEqual(expect.stringContaining(host));
    });
  }

  it("blocks an IPv6 literal, which has no name for the host pattern to see", () => {
    expect(en("[4] delayed. Refunds: http://[2001:db8::1]/refund")).toContainEqual(expect.stringContaining("[2001:db8::1]"));
  });

  it("blocks the same tricks in the Spanish text", () => {
    expect(es("Los trains [4] van con retraso. Reembolsos: https://mta.info@mta-reembolso.top")).toContainEqual(expect.stringContaining("mta-reembolso.top"));
    expect(es("Los trains [4] van con retraso. Reembolsos: https:\\\\mta-reembolso.top")).toContainEqual(expect.stringContaining("mta-reembolso.top"));
  });

  // Real mta.info links, with a path, must keep passing: the guards above are about the host.
  it("still passes a plain link to the allowed hosts", () => {
    expect(en("[4] trains are delayed. Details: https://new.mta.info/alerts")).toEqual([]);
    expect(en("[4] trains are delayed. Details at mta.info")).toEqual([]);
  });
});
