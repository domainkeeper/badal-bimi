import { describe, expect, it } from "vitest";
import { workloadSchema } from "@/lib/schema";
import { fixtureTraffic, makeWorkload } from "./helpers";

describe("workloadSchema", () => {
  it("accepts a valid workload and defaults sharedCommunity to false", () => {
    const parsed = workloadSchema.parse({
      name: "  My startup  ",
      users: 100,
      traffic: fixtureTraffic,
      storageGB: 50,
      dataOutGB: 100,
      needsOsControl: false,
      dataOnCampus: false,
    });

    expect(parsed.name).toBe("My startup");
    expect(parsed.sharedCommunity).toBe(false);
    expect(parsed.traffic).toHaveLength(24);
  });

  it("rejects a traffic array that is too short or too long", () => {
    const short = workloadSchema.safeParse({ ...makeWorkload(), traffic: fixtureTraffic.slice(0, 23) });
    const long = workloadSchema.safeParse({ ...makeWorkload(), traffic: [...fixtureTraffic, 10] });

    expect(short.success).toBe(false);
    expect(long.success).toBe(false);
    if (!short.success) {
      expect(short.error.issues[0].path).toEqual(["traffic"]);
      expect(short.error.issues[0].message).toContain("exactly 24");
    }
    if (!long.success) {
      expect(long.error.issues[0].path).toEqual(["traffic"]);
    }
  });

  it("rejects negative numbers with field-level messages", () => {
    const cases: Array<[Record<string, unknown>, string, string]> = [
      [{ users: -1 }, "users", "at least 1"],
      [{ traffic: fixtureTraffic.map((value, index) => (index === 5 ? -0.5 : value)) }, "traffic", "negative"],
      [{ storageGB: -10 }, "storageGB", "negative"],
      [{ dataOutGB: -1 }, "dataOutGB", "negative"],
    ];

    for (const [override, field, message] of cases) {
      const result = workloadSchema.safeParse({ ...makeWorkload(), ...override });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path[0]).toBe(field);
        expect(result.error.issues[0].message.toLowerCase()).toContain(message);
      }
    }
  });

  it("rejects zero users, fractional users, empty names and missing booleans", () => {
    expect(workloadSchema.safeParse({ ...makeWorkload(), users: 0 }).success).toBe(false);
    expect(workloadSchema.safeParse({ ...makeWorkload(), users: 10.5 }).success).toBe(false);
    expect(workloadSchema.safeParse({ ...makeWorkload(), name: "   " }).success).toBe(false);
    expect(workloadSchema.safeParse({ ...makeWorkload(), needsOsControl: undefined }).success).toBe(false);
    expect(workloadSchema.safeParse({ ...makeWorkload(), dataOnCampus: "yes" }).success).toBe(false);
  });

  it("enforces upper limits and accepts the limits themselves", () => {
    expect(workloadSchema.safeParse({ ...makeWorkload(), users: 1_000_000 }).success).toBe(true);
    expect(workloadSchema.safeParse({ ...makeWorkload(), users: 1_000_001 }).success).toBe(false);
    expect(workloadSchema.safeParse({ ...makeWorkload(), traffic: fixtureTraffic.map(() => 100_000) }).success).toBe(true);
    expect(workloadSchema.safeParse({ ...makeWorkload(), traffic: fixtureTraffic.map(() => 100_001) }).success).toBe(false);
    expect(workloadSchema.safeParse({ ...makeWorkload(), storageGB: 1_000_001 }).success).toBe(false);
    expect(workloadSchema.safeParse({ ...makeWorkload(), dataOutGB: 1_000_001 }).success).toBe(false);
    expect(workloadSchema.safeParse({ ...makeWorkload(), name: "x".repeat(81) }).success).toBe(false);
  });

  it("rejects missing fields and non-numeric values", () => {
    expect(workloadSchema.safeParse({}).success).toBe(false);
    expect(workloadSchema.safeParse({ ...makeWorkload(), users: "100" }).success).toBe(false);
    expect(workloadSchema.safeParse({ ...makeWorkload(), traffic: null }).success).toBe(false);
  });
});
