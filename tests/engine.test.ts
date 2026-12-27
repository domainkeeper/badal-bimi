import { describe, expect, it } from "vitest";
import { assumptionFlags, includeStorageAndTransfer, paas } from "@/config/rates";
import { estimate } from "@/lib/engine";
import { onPremServerCount } from "@/lib/engine/costs";
import { neededInstances } from "@/lib/engine/scaling";
import { flatTraffic, makeWorkload } from "./helpers";

const zeroExtras = { storageGB: 0, dataOutGB: 0 };

describe("neededInstances boundaries (integer arithmetic)", () => {
  it("handles exact 70% boundaries for IaaS sizes", () => {
    // Small: 100 req/s capacity, 70 req/s usable
    expect(neededInstances(0, 100)).toBe(1);
    expect(neededInstances(70, 100)).toBe(1);
    expect(neededInstances(71, 100)).toBe(2);
    expect(neededInstances(140, 100)).toBe(2);
    expect(neededInstances(141, 100)).toBe(3);
    expect(neededInstances(280, 100)).toBe(4);
    expect(neededInstances(281, 100)).toBe(5);
    // Medium: 200 req/s capacity, 140 usable
    expect(neededInstances(140, 200)).toBe(1);
    expect(neededInstances(141, 200)).toBe(2);
    // Large: 400 req/s capacity, 280 usable
    expect(neededInstances(280, 400)).toBe(1);
    expect(neededInstances(281, 400)).toBe(2);
  });

  it("handles the PaaS capacity boundary (150 req/s)", () => {
    expect(neededInstances(105, paas.capacityRps)).toBe(1);
    expect(neededInstances(106, paas.capacityRps)).toBe(2);
  });

  it("counts on-prem servers as ceil(peak / 280), minimum 1", () => {
    expect(onPremServerCount(0)).toBe(1);
    expect(onPremServerCount(280)).toBe(1);
    expect(onPremServerCount(281)).toBe(2);
    expect(onPremServerCount(300)).toBe(2);
    expect(onPremServerCount(560)).toBe(2);
    expect(onPremServerCount(561)).toBe(3);
  });
});

describe("flat traffic at the Small-instance boundary", () => {
  it("70 req/s needs exactly one Small instance", () => {
    const result = estimate(makeWorkload({ traffic: flatTraffic(70), ...zeroExtras }));
    const small = result.costs.iaas.find((option) => option.size === "Small")!;

    expect(small.peakNeeded).toBe(1);
    expect(small.onDemand.compute).toBe(2880); // 30 days * 24 h * 1 instance * Rs 4
    expect(small.onDemand.breachHours).toEqual([]);
    expect(small.reserved.compute).toBe(1728); // 1 * 4 * 0.6 * 720
    expect(result.elasticity.wastePercent).toBe(0);
    expect(result.elasticity.savedByScaling).toBe(0);
  });

  it("71 req/s needs two Small instances", () => {
    const result = estimate(makeWorkload({ traffic: flatTraffic(71), ...zeroExtras }));
    const small = result.costs.iaas.find((option) => option.size === "Small")!;

    expect(small.peakNeeded).toBe(2);
    expect(small.onDemand.compute).toBe(5760); // 30 * 48 * 4
    expect(small.onDemand.breachHours).toEqual([]); // both instances billed from hour 0 of day 2
  });
});

describe("all-zero traffic", () => {
  const result = estimate(makeWorkload({ traffic: flatTraffic(0), users: 10, ...zeroExtras }));
  const small = result.costs.iaas.find((option) => option.size === "Small")!;

  it("keeps the minimum of one instance and reports a zero curve safely", () => {
    expect(result.summary).toMatchObject({ peakRps: 0, averageRps: 0, totalRps: 0, peakToAverage: null, isBursty: false });
    expect(small.peakNeeded).toBe(1);
    expect(small.onDemand.compute).toBe(2880);
    expect(small.onDemand.breachHours).toEqual([]);
    expect(result.costs.paas.compute).toBe(4320); // 30 * 24 * 1 * 6
    expect(result.elasticity.wastePercent).toBe(0);
    expect(result.elasticity.savedByScaling).toBe(0);
  });

  it("still prices on-prem at one server and recommends SaaS when it is cheapest", () => {
    expect(result.costs.onPrem.servers).toBe(1);
    expect(result.costs.onPrem.total).toBeCloseTo(240000 / 36 + 3000, 6);
    expect(result.costs.saas.total).toBe(1500);
    expect(result.recommendation.deployment).toBe("Public");
    expect(result.recommendation.service).toBe("SaaS");
  });

  it("picks the reserved Small plan for the mixed plan and break-even never happens", () => {
    expect(result.mixedPlan).toMatchObject({ size: "Small", reservedCount: 1, compute: 1728, total: 1728 });
    expect(result.breakEven.cloudMonthly).toBe(1728);
    expect(result.breakEven.cloudLabel).toBe("IaaS Small (reserved)");
    expect(result.breakEven.breakEvenMonth).toBeNull();
  });

  it("does not treat zero average traffic as a burst, so on-campus data stays Private", () => {
    const onCampus = estimate(makeWorkload({ traffic: flatTraffic(0), dataOnCampus: true }));
    expect(onCampus.recommendation.deployment).toBe("Private");
    expect(onCampus.recommendation.service).toBe("IaaS");
    expect(onCampus.recommendation.deploymentReason).toContain("dataOnCampus = true");
  });
});

describe("PaaS scale-up is limited to one instance per hour", () => {
  // 12 quiet hours then a jump to 2000 req/s (20 PaaS instances needed at 150 req/s each).
  const jumpTraffic = [...flatTraffic(10).slice(0, 12), ...flatTraffic(2000).slice(0, 12)];
  const result = estimate(makeWorkload({ traffic: jumpTraffic, ...zeroExtras }));
  const paasOption = result.costs.paas;

  it("needs 20 instances but bills only one more each hour of the spike", () => {
    const billed = paasOption.simulation.map((hour) => hour.billed);
    expect(billed).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);

    for (let hour = 13; hour < 24; hour++) {
      expect(billed[hour] - billed[hour - 1]).toBe(1);
      expect(billed[hour] - billed[hour - 1]).toBeLessThanOrEqual(1);
    }

    expect(paasOption.simulation[12].needed).toBe(20);
    expect(paasOption.compute).toBe(18360); // 30 days * 102 billed instance-hours * Rs 6
  });

  it("reports the shortfall for every ramp hour and marks the spike overloaded", () => {
    expect(paasOption.breachHours).toEqual([12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
    expect(paasOption.simulation[12]).toMatchObject({ serving: 1, shortfall: 19, breach: true, overloaded: true });
    expect(paasOption.simulation[0]).toMatchObject({ serving: 1, shortfall: 0, breach: false });
    expect(paasOption.overloadedHours).toEqual([12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
  });
});

describe("storage and transfer add-ons follow the per-option flags", () => {
  it("flags match the brief", () => {
    expect(includeStorageAndTransfer).toEqual({
      "iaas-on-demand": true,
      "iaas-reserved": true,
      paas: true,
      saas: false,
      "on-prem": false,
    });
    expect(assumptionFlags.hybridBurstOnlyNonRestricted).toBe(true);
    expect(assumptionFlags.saasSuitableSoftwareExists).toBe(true);
  });

  it("adds storage (Rs 2/GB) and transfer (Rs 5/GB) to IaaS on-demand, reserved and PaaS only", () => {
    const result = estimate(makeWorkload()); // storage 50 GB, data out 100 GB
    const small = result.costs.iaas.find((option) => option.size === "Small")!;

    expect(small.onDemand).toMatchObject({ compute: 6720, storage: 100, transfer: 500, total: 7320 });
    expect(small.reserved).toMatchObject({ compute: 8640, storage: 100, transfer: 500, total: 9240 });
    expect(result.costs.paas).toMatchObject({ compute: 7200, storage: 100, transfer: 500, total: 7800 });
    expect(result.costs.saas).toMatchObject({ compute: 15000, storage: 0, transfer: 0, total: 15000 });
    expect(result.costs.onPrem.storage).toBe(0);
    expect(result.costs.onPrem.transfer).toBe(0);
  });

  it("leaves SaaS and on-prem unchanged when storage and data out change", () => {
    const none = estimate(makeWorkload({ ...zeroExtras }));
    const heavy = estimate(makeWorkload({ storageGB: 5000, dataOutGB: 5000 }));

    expect(heavy.costs.saas.total).toBe(none.costs.saas.total);
    expect(heavy.costs.onPrem.total).toBeCloseTo(none.costs.onPrem.total, 6);
    expect(heavy.costs.iaas[0].onDemand.total).toBe(none.costs.iaas[0].onDemand.total + 5000 * 2 + 5000 * 5);
  });
});

describe("IaaS fleets: all three sizes, cheapest picked", () => {
  const result = estimate(makeWorkload());

  it("returns Small, Medium and Large as separate same-size fleets", () => {
    expect(result.costs.iaas.map((option) => option.size)).toEqual(["Small", "Medium", "Large"]);
    const [small, medium, large] = result.costs.iaas;

    expect(medium.peakNeeded).toBe(3);
    expect(medium.onDemand).toMatchObject({ compute: 9600, total: 10200 });
    expect(medium.reserved).toMatchObject({ compute: 10368, total: 10968 });
    expect(large.peakNeeded).toBe(2);
    expect(large.onDemand).toMatchObject({ compute: 14400, total: 15000 });
    expect(large.reserved).toMatchObject({ compute: 13824, total: 14424 });
    expect(small.peakNeeded).toBe(5);
  });

  it("picks the cheapest size for on-demand and reserved", () => {
    expect(result.cheapest.onDemandIaas).toEqual({ size: "Small", total: 7320 });
    expect(result.cheapest.reservedIaas).toEqual({ size: "Small", total: 9240 });
  });
});

describe("break-even", () => {
  it("finds the first month when on-prem cumulative cost falls below the cheapest cloud option", () => {
    // Flat 10 req/s + 25,000 GB transfer: cheapest cloud is reserved Small IaaS
    // = 1,728 + 125,000 = 126,728/month. On-prem = 240,000 + 3,000*m.
    // m=1: 243,000 vs 126,728 (no); m=2: 246,000 vs 253,456 (yes).
    const result = estimate(makeWorkload({ traffic: flatTraffic(10), storageGB: 0, dataOutGB: 25_000 }));

    expect(result.breakEven.cloudLabel).toBe("IaaS Small (reserved)");
    expect(result.breakEven.cloudMonthly).toBe(126_728);
    expect(result.breakEven.onPremUpfront).toBe(240_000);
    expect(result.breakEven.onPremMonthlyRunning).toBe(3_000);
    expect(result.breakEven.breakEvenMonth).toBe(2);
    expect(result.breakEven.months[0]).toEqual({ month: 1, onPremCumulative: 243_000, cloudCumulative: 126_728 });
    expect(result.breakEven.months[1]).toEqual({ month: 2, onPremCumulative: 246_000, cloudCumulative: 253_456 });
    expect(result.breakEven.months).toHaveLength(36);
  });

  it("can break even in month 1 for very data-heavy workloads", () => {
    const result = estimate(makeWorkload({ traffic: flatTraffic(10), storageGB: 0, dataOutGB: 500_000 }));
    expect(result.breakEven.breakEvenMonth).toBe(1);
    expect(result.breakEven.cloudMonthly).toBe(2_501_728);
  });
});

describe("recommendation rules", () => {
  it("Hybrid when data is on campus and peak/average >= 2; service is IaaS", () => {
    const result = estimate(makeWorkload({ dataOnCampus: true }));
    expect(result.recommendation.deployment).toBe("Hybrid");
    expect(result.recommendation.service).toBe("IaaS");
    expect(result.recommendation.deploymentRuleId).toBe("hybrid-bursty-campus");
    expect(result.recommendation.serviceRuleId).toBe("iaas-campus-data");
    expect(result.recommendation.deploymentReason).toContain("dataOnCampus = true");
    expect(result.recommendation.deploymentReason).toContain("300 req/s");
    expect(result.recommendation.deploymentReason).toContain("127.5 req/s");
    expect(result.recommendation.deploymentReason).toContain("2.35x");
    expect(result.recommendation.deploymentReason).toContain("Only non-restricted traffic may burst");
    expect(result.recommendation.assumptions).toContain("Only non-restricted traffic may burst to the public cloud.");
  });

  it("uses the exact ratio >= 2 boundary for Hybrid", () => {
    const exactlyTwo = estimate(
      makeWorkload({ traffic: [...flatTraffic(0).slice(0, 12), ...flatTraffic(200).slice(0, 12)], dataOnCampus: true }),
    );
    expect(exactlyTwo.summary.peakToAverage).toBe(2);
    expect(exactlyTwo.recommendation.deployment).toBe("Hybrid");

    const belowTwo = estimate(
      makeWorkload({ traffic: [...flatTraffic(200).slice(0, 11), ...flatTraffic(100).slice(0, 13)], dataOnCampus: true }),
    );
    expect(belowTwo.summary.peakToAverage).toBeLessThan(2);
    expect(belowTwo.recommendation.deployment).toBe("Private");
    expect(belowTwo.recommendation.service).toBe("IaaS");
    expect(belowTwo.recommendation.deploymentRuleId).toBe("private-campus");
    expect(belowTwo.recommendation.deploymentReason).toContain("dataOnCampus = true");
  });

  it("Community when sharedCommunity is true without an on-campus requirement", () => {
    const result = estimate(makeWorkload({ traffic: flatTraffic(100), sharedCommunity: true }));
    expect(result.recommendation.deployment).toBe("Community");
    expect(result.recommendation.deploymentRuleId).toBe("community-shared");
    expect(result.recommendation.deploymentReason).toContain("sharedCommunity = true");
    expect(result.recommendation.service).toBe("PaaS");
  });

  it("needsOsControl wins for service even when data must stay on campus", () => {
    const result = estimate(makeWorkload({ traffic: flatTraffic(100), dataOnCampus: true, needsOsControl: true }));
    expect(result.recommendation.deployment).toBe("Private");
    expect(result.recommendation.service).toBe("IaaS");
    expect(result.recommendation.serviceRuleId).toBe("iaas-os-control");
    expect(result.recommendation.serviceReason).toContain("needsOsControl = true");
  });

  it("SaaS when its total is <= both on-demand IaaS and PaaS totals, with the software assumption", () => {
    const result = estimate(makeWorkload({ traffic: flatTraffic(0), users: 10, ...zeroExtras }));
    expect(result.recommendation.service).toBe("SaaS");
    expect(result.recommendation.serviceRuleId).toBe("saas-cheapest");
    expect(result.recommendation.serviceReason).toContain("users = 10");
    expect(result.recommendation.serviceReason).toContain("1,500");
    expect(result.recommendation.serviceReason).toContain("2,880");
    expect(result.recommendation.serviceReason).toContain("4,320");
    expect(result.recommendation.serviceReason).toContain("Assumes suitable software exists");
    expect(result.recommendation.assumptions).toContain("Suitable software exists for this workload.");
  });

  it("SaaS wins ties against on-demand IaaS (<= not <)", () => {
    // SaaS = 20 * 150 = 3,000. Zero traffic: IaaS Small compute 2,880 + storage 60 GB * Rs 2 = 3,000.
    const result = estimate(makeWorkload({ traffic: flatTraffic(0), users: 20, storageGB: 60, dataOutGB: 0 }));
    expect(result.costs.saas.total).toBe(3000);
    expect(result.costs.iaas[0].onDemand.total).toBe(3000);
    expect(result.costs.paas.total).toBeGreaterThan(3000);
    expect(result.recommendation.service).toBe("SaaS");
  });

  it("PaaS by default and the reason quotes the actual inputs and costs", () => {
    const result = estimate(makeWorkload());
    expect(result.recommendation.serviceRuleId).toBe("paas-default");
    const reason = result.recommendation.serviceReason;
    expect(reason).toContain("needsOsControl = false");
    expect(reason).toContain("dataOnCampus = false");
    expect(reason).toContain("users = 100");
    expect(reason).toContain("15,000");
    expect(reason).toContain("7,320");
    expect(reason).toContain("7,800");
    expect(result.recommendation.assumptions).toEqual([]);
  });
});
