import { workloadSchema } from "@/lib/schema";

/** Required fixture traffic: hours 0-7 = 20, 8-11 = 200, 12-17 = 300, 18-23 = 50 req/s. */
export const fixtureTraffic = [
  20, 20, 20, 20, 20, 20, 20, 20, 200, 200, 200, 200, 300, 300, 300, 300, 300, 300, 50, 50, 50, 50, 50, 50,
];

/** Build a valid workload (all flags false, fixture traffic) and apply overrides. */
export function makeWorkload(overrides: Record<string, unknown> = {}) {
  return workloadSchema.parse({
    name: "Fixture workload",
    users: 100,
    traffic: fixtureTraffic,
    storageGB: 50,
    dataOutGB: 100,
    needsOsControl: false,
    dataOnCampus: false,
    ...overrides,
  });
}

/** 24 copies of the same hourly req/s value. */
export function flatTraffic(rps: number): number[] {
  return Array.from({ length: 24 }, () => rps);
}
