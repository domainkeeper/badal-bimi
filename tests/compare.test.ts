import { describe, expect, it } from "vitest";
import {
  formatHourList,
  hourListDifference,
  moneyAmountDifference,
  moneyDifference,
  numberDifference,
  percentPointDifference,
  ratioDifference,
  textDifference,
} from "@/lib/compare";
import { formatINR } from "@/lib/format";

describe("comparison wording (B compared with A)", () => {
  it("compares text values", () => {
    expect(textDifference("PaaS", "PaaS")).toBe("Same");
    expect(textDifference("PaaS", "IaaS")).toBe("Different");
  });

  it("compares monthly costs where lower is better", () => {
    expect(moneyDifference(7800, 7800)).toBe("Same simulated cost");
    expect(moneyDifference(7800, 7320)).toBe(`B is cheaper by ${formatINR(480)}`);
    expect(moneyDifference(7320, 7800)).toBe(`B is costlier by ${formatINR(480)}`);
  });

  it("compares money amounts where higher is simply higher", () => {
    expect(moneyAmountDifference(7680, 7680)).toBe("Same");
    expect(moneyAmountDifference(7680, 8000)).toBe(`B is ${formatINR(320)} higher`);
    expect(moneyAmountDifference(8000, 7680)).toBe(`B is ${formatINR(320)} lower`);
  });

  it("compares numbers with a unit", () => {
    expect(numberDifference(300, 300, "req/s")).toBe("Same");
    expect(numberDifference(300, 330, "req/s")).toBe("B is 30 req/s higher");
    expect(numberDifference(330, 300, "req/s")).toBe("B is 30 req/s lower");
    expect(numberDifference(100, 125, "users")).toBe("B is 25 users higher");
    expect(numberDifference(50, 25, "GB")).toBe("B is 25 GB lower");
    expect(numberDifference(1, 2, "")).toBe("B is 1 higher");
  });

  it("compares percentages in percentage points", () => {
    expect(percentPointDifference(53.33, 53.33)).toBe("Same");
    expect(percentPointDifference(40, 53.3333)).toBe("B is 13.33 percentage points higher");
    expect(percentPointDifference(53.3333, 40)).toBe("B is 13.33 percentage points lower");
    expect(percentPointDifference(1, 2)).toBe("B is 1 percentage point higher");
  });

  it("handles zero-traffic (null) peak-to-average ratios", () => {
    expect(ratioDifference(null, null)).toBe("Same: no traffic");
    expect(ratioDifference(null, 1.5)).toBe("B has traffic, A has none");
    expect(ratioDifference(1.5, null)).toBe("A has traffic, B has none");
    expect(ratioDifference(2, 2)).toBe("Same");
    expect(ratioDifference(1.2, 2.4)).toBe("B is 1.2 higher");
    expect(ratioDifference(2.4, 1.2)).toBe("B is 1.2 lower");
  });

  it("formats hour lists for display", () => {
    expect(formatHourList([])).toBe("None");
    expect(formatHourList([8, 12])).toBe("08:00, 12:00");
    expect(formatHourList([0, 23])).toBe("00:00, 23:00");
  });

  it("compares hour lists by count and membership", () => {
    expect(hourListDifference([8, 12], [8, 12])).toBe("Same hours");
    expect(hourListDifference([], [])).toBe("Same hours");
    expect(hourListDifference([8, 12], [9, 12])).toBe("Same count, different hours");
    expect(hourListDifference([8, 12], [12])).toBe("B has 1 hour fewer");
    expect(hourListDifference([12], [8, 12])).toBe("B has 1 hour more");
    expect(hourListDifference([], [8, 12])).toBe("B has 2 hours more");
    expect(hourListDifference([8, 12, 18], [8])).toBe("B has 2 hours fewer");
  });
});
