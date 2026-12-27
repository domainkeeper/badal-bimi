import { describe, expect, it } from "vitest";
import { estimate } from "@/lib/engine";
import { makeWorkload } from "./helpers";

describe("required fixture", () => {
  const result = estimate(makeWorkload());
  const small = result.costs.iaas.find((option) => option.size === "Small")!;

  it("on-demand IaaS Small compute and total", () => {
    expect(small.onDemand.compute).toBe(6720);
    expect(small.onDemand.total).toBe(7320);
  });

  it("reserved IaaS Small compute and total", () => {
    expect(small.reserved.compute).toBe(8640);
    expect(small.reserved.total).toBe(9240);
  });

  it("PaaS compute and total", () => {
    expect(result.costs.paas.compute).toBe(7200);
    expect(result.costs.paas.total).toBe(7800);
  });

  it("SaaS total", () => {
    expect(result.costs.saas.total).toBe(15000);
  });

  it("on-prem total", () => {
    expect(result.costs.onPrem.total).toBeCloseTo(19333.33, 2);
    expect(result.costs.onPrem.servers).toBe(2);
  });

  it("IaaS Small breach hours are 8 and 12", () => {
    expect(small.onDemand.breachHours).toEqual([8, 12]);
    expect(result.elasticity.breachHours).toEqual([8, 12]);

    const hour8 = small.onDemand.simulation[8];
    expect(hour8).toMatchObject({ needed: 3, serving: 1, shortfall: 2, breach: true });
    const hour12 = small.onDemand.simulation[12];
    expect(hour12).toMatchObject({ needed: 5, serving: 3, shortfall: 2, breach: true });
  });

  it("overloaded hours are where rps exceeds serving * capacity", () => {
    // h8: 200 req/s on 1 serving instance (100 req/s) is overloaded.
    // h12: 300 req/s on 3 serving instances (300 req/s) is not over 100% (it is an SLA breach: 3 < 5 needed).
    expect(small.onDemand.overloadedHours).toEqual([8]);
  });

  it("waste for the recommended IaaS size", () => {
    expect(result.elasticity.size).toBe("Small");
    expect(result.elasticity.wastePercent).toBeCloseTo(53.33, 2);
  });

  it("money saved by scaling", () => {
    expect(result.elasticity.savedByScaling).toBe(7680);
    expect(result.elasticity.fixedCompute).toBe(14400);
  });

  it("mixed plan is Small with r = 1", () => {
    expect(result.mixedPlan).toMatchObject({
      size: "Small",
      reservedCount: 1,
      compute: 5568,
      total: 6168,
    });
  });

  it("break-even is not reached within 36 months", () => {
    expect(result.breakEven.breakEvenMonth).toBeNull();
    expect(result.breakEven.months).toHaveLength(36);
    // Cheapest single cloud option is on-demand IaaS Small at 7320/month.
    expect(result.breakEven.cloudMonthly).toBe(7320);
    expect(result.breakEven.cloudLabel).toBe("IaaS Small (on-demand)");
  });

  it("recommends PaaS and Public", () => {
    expect(result.recommendation.service).toBe("PaaS");
    expect(result.recommendation.deployment).toBe("Public");
  });
});
