import { describe, expect, it } from "vitest";
import type { BreakEven } from "@/lib/engine/costs";
import { estimate } from "@/lib/engine";
import {
  breakEvenResultLabel,
  breakEvenSentence,
  compareMixedPlan,
  mixedPlanLabel,
} from "@/lib/planSummary";
import { flatTraffic, makeWorkload } from "./helpers";

describe("mixed plan helpers", () => {
  it("reports the fixture mixed plan savings against on-demand and reserved", () => {
    const result = estimate(makeWorkload());
    const comparison = compareMixedPlan(result);

    expect(result.mixedPlan).toMatchObject({ size: "Small", reservedCount: 1, total: 6168 });
    expect(comparison).toEqual({
      onDemandTotal: 7320,
      reservedTotal: 9240,
      mixedTotal: 6168,
      savedVsOnDemand: 1152,
      savedVsReserved: 3072,
    });
    expect(mixedPlanLabel(result.mixedPlan)).toBe("IaaS Small, 1 reserved + burst on-demand");
  });

  it("handles a mixed plan equal to an all-reserved plan without a negative saving", () => {
    const result = estimate(makeWorkload({ traffic: flatTraffic(0), storageGB: 0, dataOutGB: 0 }));
    const comparison = compareMixedPlan(result);

    expect(result.mixedPlan).toMatchObject({ size: "Small", reservedCount: 1, total: 1728 });
    expect(comparison.savedVsOnDemand).toBe(1152);
    expect(comparison.savedVsReserved).toBe(0);
  });
});

describe("break-even wording", () => {
  const base = estimate(makeWorkload()).breakEven;

  it("says not within 36 months when there is no break-even month", () => {
    expect(base.breakEvenMonth).toBeNull();
    expect(breakEvenResultLabel(base)).toBe("Not within 36 months");
    expect(breakEvenSentence(base)).toContain("after 36 months");
  });

  it("names the first break-even month when on-premise gets cheaper", () => {
    const withBreakEven: BreakEven = { ...base, breakEvenMonth: 14 };
    expect(breakEvenResultLabel(withBreakEven)).toBe("Month 14");
    expect(breakEvenSentence(withBreakEven)).toBe("On-premise cumulative cost is first lower in month 14.");
  });

  it("uses the number of months from the data", () => {
    const short: BreakEven = { ...base, months: base.months.slice(0, 12) };
    expect(breakEvenResultLabel(short)).toBe("Not within 12 months");
    expect(breakEvenResultLabel({ ...short, breakEvenMonth: 9 })).toBe("Month 9");
  });
});
