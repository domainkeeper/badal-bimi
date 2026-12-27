import { describe, expect, it } from "vitest";
import { trafficTemplates } from "@/lib/templates";

describe("traffic templates", () => {
  it("has College ERP and Food delivery with the exact 24-hour curves", () => {
    expect(trafficTemplates.map((template) => template.name)).toEqual(["College ERP", "Food delivery"]);

    const college = trafficTemplates.find((template) => template.id === "college-erp")!;
    expect(college.traffic).toEqual([
      5, 5, 5, 5, 5, 8, 15, 40, 120, 260, 300, 280, 200, 240, 280, 220, 160, 90, 60, 50, 40, 25, 12, 8,
    ]);

    const delivery = trafficTemplates.find((template) => template.id === "food-delivery")!;
    expect(delivery.traffic).toEqual([
      30, 15, 8, 5, 5, 10, 25, 60, 90, 110, 180, 350, 450, 380, 200, 130, 150, 220, 400, 520, 480, 300, 150, 70,
    ]);
  });

  it("every template has exactly 24 non-negative values", () => {
    for (const template of trafficTemplates) {
      expect(template.traffic).toHaveLength(24);
      expect(template.traffic.every((value) => value >= 0)).toBe(true);
    }
  });
});
