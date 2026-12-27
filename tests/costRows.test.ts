import { describe, expect, it } from "vitest";
import { buildCostRows, recommendedCostRow } from "@/lib/costRows";
import { estimate } from "@/lib/engine";
import { flatTraffic, makeWorkload } from "./helpers";

describe("cost rows shared by the table and the comparison page", () => {
  const result = estimate(makeWorkload());
  const rows = buildCostRows(result);
  const byKey = new Map(rows.map((row) => [row.key, row]));

  it("lists all nine options in a stable order", () => {
    expect(rows.map((row) => row.key)).toEqual([
      "iaas-Small-on-demand",
      "iaas-Small-reserved",
      "iaas-Medium-on-demand",
      "iaas-Medium-reserved",
      "iaas-Large-on-demand",
      "iaas-Large-reserved",
      "paas",
      "saas",
      "on-prem",
    ]);
  });

  it("carries the fixture breakdown for each option", () => {
    expect(byKey.get("iaas-Small-on-demand")).toMatchObject({
      compute: 6720,
      storage: 100,
      transfer: 500,
      total: 7320,
      recommended: false,
    });
    expect(byKey.get("iaas-Small-reserved")).toMatchObject({ compute: 8640, total: 9240, recommended: false });
    expect(byKey.get("paas")).toMatchObject({
      compute: 7200,
      storage: 100,
      transfer: 500,
      total: 7800,
      recommended: true,
    });
    expect(byKey.get("saas")).toMatchObject({
      compute: 15000,
      storage: 0,
      transfer: 0,
      total: 15000,
      recommended: false,
    });
    expect(byKey.get("on-prem")).toMatchObject({ storage: 0, transfer: 0, recommended: false });
    expect(byKey.get("on-prem")?.total).toBeCloseTo(19333.33, 2);
  });

  it("highlights only the row matching the recommended service", () => {
    expect(rows.filter((row) => row.recommended).map((row) => row.key)).toEqual(["paas"]);
    expect(recommendedCostRow(result)).toMatchObject({ key: "paas", total: 7800 });
  });

  it("uses the cheapest on-demand IaaS row when IaaS is recommended", () => {
    const iaas = estimate(makeWorkload({ needsOsControl: true }));
    const recommended = buildCostRows(iaas).filter((row) => row.recommended);
    expect(recommended.map((row) => row.key)).toEqual(["iaas-Small-on-demand"]);
    expect(recommendedCostRow(iaas)).toMatchObject({ key: "iaas-Small-on-demand", total: 7320 });
  });

  it("uses the SaaS row when SaaS is recommended", () => {
    const saas = estimate(makeWorkload({ users: 10, traffic: flatTraffic(5) }));
    expect(saas.recommendation.service).toBe("SaaS");
    expect(recommendedCostRow(saas)).toMatchObject({ key: "saas", total: 1500, recommended: true });
  });
});
