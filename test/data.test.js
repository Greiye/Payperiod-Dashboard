import { describe, it, expect } from "vitest";
import { TXNS, PERIODS_META, ALL_CATS } from "../src/data/sample.js";

describe("sample data schema", () => {
  const periodIdx = new Set(PERIODS_META.map((p) => p.idx));
  it("every transaction is [periodIdx, mm/dd/yy, desc, amount, category, account]", () => {
    for (const t of TXNS) {
      expect(t).toHaveLength(6);
      expect(periodIdx.has(t[0])).toBe(true);
      expect(t[1]).toMatch(/^\d{2}\/\d{2}\/\d{2}$/);
      expect(typeof t[3]).toBe("number");
      expect(ALL_CATS).toContain(t[4]);
      expect(["debit", "credit"]).toContain(t[5]);
    }
  });
  it("periods are 14 days, ordered, with numeric cash-flow fields", () => {
    const keys = ["paycheck", "otherInc", "rent", "ccPay", "save", "zelle"];
    let prev = -Infinity;
    for (const p of PERIODS_META) {
      expect(p.idx).toBeGreaterThan(prev);
      prev = p.idx;
      const days = (new Date(p.end) - new Date(p.start)) / 86400000;
      expect(days).toBe(13);
      keys.forEach((k) => expect(typeof p[k]).toBe("number"));
    }
  });
  it("contains no long digit runs that look like account or reference numbers", () => {
    for (const t of TXNS) expect(t[2]).not.toMatch(/\d{6,}/);
  });
});
