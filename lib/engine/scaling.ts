import { hoursPerDay, minInstances, paasScaleUpStep, targetUtilisationPercent } from "@/config/rates";

/**
 * Instance sizing and hour-by-hour scaling simulation.
 * Pure TypeScript: no React, database or environment access.
 */

export type ScalingMode = "iaas" | "paas";

/** One hour of the reported day. All counts are instances, rps is req/s. */
export interface HourSimulation {
  hour: number; // 0..23
  rps: number; // traffic in that hour
  needed: number; // instances needed to stay within the 70% target
  billed: number; // instances charged for in that hour
  serving: number; // instances actually handling traffic in that hour
  shortfall: number; // needed - serving (0 when the SLA is met)
  breach: boolean; // serving < needed
  overloaded: boolean; // rps exceeds what the serving instances can handle at 100%
}

/**
 * Instances needed at a given traffic level.
 * Integer arithmetic: ceil(rps*100 / (capacity*70)), so 70 req/s on a 100 req/s
 * instance is exactly 7000/7000 = 1 instead of a floating-point near-miss.
 * Never fewer than one instance.
 */
export function neededInstances(rps: number, capacityRps: number): number {
  const required = Math.ceil((rps * 100) / (capacityRps * targetUtilisationPercent));
  return Math.max(minInstances, required);
}

/** Apply neededInstances to all 24 hourly traffic values. */
export function neededCurve(traffic: number[], capacityRps: number): number[] {
  return traffic.map((rps) => neededInstances(rps, capacityRps));
}

/**
 * Simulate the repeating daily curve over two days (48 hours) and return the
 * second day, so the result does not depend on a cold start.
 *
 * IaaS: billed[h] = needed[h];                 serving[h] = min(needed[h], billed[h-1])
 * PaaS: billed[h] = min(needed[h], billed[h-1] + 1); serving[h] = min(needed[h], billed[h-1])
 *
 * "The hour before hour 0" is hour 23 of the previous identical day, so the
 * first day starts from the curve's own wraparound value.
 */
export function simulateDay(traffic: number[], needed: number[], mode: ScalingMode, capacityRps: number): HourSimulation[] {
  let previousBilled = needed[hoursPerDay - 1];
  const secondDay: HourSimulation[] = [];

  for (let h = 0; h < hoursPerDay * 2; h++) {
    const hour = h % hoursPerDay;
    const rps = traffic[hour];
    const required = needed[hour];

    const billed =
      mode === "iaas" ? required : Math.min(required, previousBilled + paasScaleUpStep);
    // A newly requested instance only serves from the next hour; scale-down is immediate.
    const serving = Math.min(required, previousBilled);

    if (h >= hoursPerDay) {
      const shortfall = required - serving;
      secondDay.push({
        hour,
        rps,
        needed: required,
        billed,
        serving,
        shortfall,
        breach: serving < required,
        overloaded: rps > serving * capacityRps,
      });
    }

    previousBilled = billed;
  }

  return secondDay;
}

/** Hour numbers (0..23) where serving < needed. */
export function breachHoursOf(simulation: HourSimulation[]): number[] {
  return simulation.filter((hour) => hour.breach).map((hour) => hour.hour);
}

/** Hour numbers (0..23) where traffic exceeds what the serving instances can handle at 100%. */
export function overloadedHoursOf(simulation: HourSimulation[]): number[] {
  return simulation.filter((hour) => hour.overloaded).map((hour) => hour.hour);
}
