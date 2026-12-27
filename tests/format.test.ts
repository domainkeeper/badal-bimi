import { describe, expect, it } from "vitest";
import { formatCompactINR, formatINR, formatRs } from "@/lib/format";

describe("money display helpers", () => {
  it("formats Indian rupees for the screen with the rupee sign", () => {
    expect(formatINR(7320)).toBe("₹7,320");
    expect(formatINR(19333.333333333332)).toBe("₹19,333.33");
    expect(formatINR(0)).toBe("₹0");
  });

  it("formats PDF money with ASCII Rs. and the same Indian grouping", () => {
    expect(formatRs(7320)).toBe("Rs. 7,320");
    expect(formatRs(19333.333333333332)).toBe("Rs. 19,333.33");
    expect(formatRs(0)).toBe("Rs. 0");
    expect(formatRs(100000)).toBe("Rs. 1,00,000");
    expect(formatRs(7320)).not.toContain("₹");
  });

  it("formats compact chart-axis money labels", () => {
    expect(formatCompactINR(500)).toBe("₹500");
    expect(formatCompactINR(7320)).toBe("₹7.32k");
    expect(formatCompactINR(19333.333)).toBe("₹19.33k");
    expect(formatCompactINR(100000)).toBe("₹1 L");
    expect(formatCompactINR(12345678)).toBe("₹1.23 Cr");
  });
});
