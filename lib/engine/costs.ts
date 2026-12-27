import {
  type CostOptionKey,
  daysPerMonth,
  iaasSizes,
  includeStorageAndTransfer,
  monthHours,
  onPrem,
  paas,
  reservedDiscountPercent,
  saas,
  storagePricePerGBMonth,
  targetUtilisationPercent,
  transferPricePerGB,
  type IaasSizeConfig,
  type IaasSizeName,
} from "@/config/rates";
import { breachHoursOf, neededCurve, overloadedHoursOf, simulateDay, type HourSimulation } from "@/lib/engine/scaling";

/**
 * Monthly cost calculations for every option, plus mixed plan and break-even.
 * Pure TypeScript: no React, database or environment access, no display rounding.
 */

export interface CostLine {
  compute: number;
  storage: number;
  transfer: number;
  total: number;
}

export interface IaasSizeOption {
  size: IaasSizeName;
  vcpu: number;
  ramGB: number;
  pricePerHour: number;
  capacityRps: number;
  peakNeeded: number;
  onDemand: CostLine & {
    simulation: HourSimulation[];
    breachHours: number[];
    overloadedHours: number[];
  };
  reserved: CostLine & { reservedInstances: number };
}

export interface PaasOption extends CostLine {
  pricePerHour: number;
  capacityRps: number;
  peakNeeded: number;
  simulation: HourSimulation[];
  breachHours: number[];
  overloadedHours: number[];
}

export interface SaasOption extends CostLine {
  pricePerUserPerMonth: number;
  users: number;
}

export interface OnPremOption extends CostLine {
  servers: number;
  capacityRps: number;
  equivalent: string;
}

export interface MixedPlan {
  size: IaasSizeName;
  reservedCount: number; // r: instances reserved for the whole month
  pricePerHour: number;
  capacityRps: number;
  peakNeeded: number;
  compute: number;
  storage: number;
  transfer: number;
  total: number;
}

export interface BreakEvenMonth {
  month: number; // 1..36
  onPremCumulative: number;
  cloudCumulative: number;
}

export interface BreakEven {
  onPremServers: number;
  onPremUpfront: number; // servers * hardware cost
  onPremMonthlyRunning: number; // servers * monthly running cost
  cloudLabel: string; // cheapest IaaS/PaaS option
  cloudMonthly: number;
  months: BreakEvenMonth[]; // 36 entries
  breakEvenMonth: number | null; // first month on-prem cumulative < cloud cumulative
}

export interface CheapestIaas {
  size: IaasSizeName;
  total: number;
}

export interface CostBreakdown {
  iaas: IaasSizeOption[];
  paas: PaasOption;
  saas: SaasOption;
  onPrem: OnPremOption;
}

/** Compute + storage + transfer for one option, honouring the per-option flag in config. */
export function costLine(
  compute: number,
  workload: { storageGB: number; dataOutGB: number },
  option: CostOptionKey,
): CostLine {
  const extras = includeStorageAndTransfer[option];
  const storage = extras ? workload.storageGB * storagePricePerGBMonth : 0;
  const transfer = extras ? workload.dataOutGB * transferPricePerGB : 0;
  return { compute, storage, transfer, total: compute + storage + transfer };
}

/** On-demand IaaS: 30 * sum(billed per hour) * price. For IaaS, billed = needed. */
export function onDemandIaasCompute(needed: number[], pricePerHour: number): number {
  const totalInstances = needed.reduce((sum, count) => sum + count, 0);
  return daysPerMonth * totalInstances * pricePerHour;
}

/** Reserved IaaS: peakNeeded * price * (100 - 40)% * 720 (billed for the whole month). */
export function reservedIaasCompute(peakNeeded: number, pricePerHour: number): number {
  const paidPercent = 100 - reservedDiscountPercent;
  return (peakNeeded * pricePerHour * paidPercent * monthHours) / 100;
}

/** Build on-demand and reserved costs for one IaaS size (a same-size fleet). */
export function buildIaasSizeOption(size: IaasSizeConfig, traffic: number[], workload: { storageGB: number; dataOutGB: number }): IaasSizeOption {
  const needed = neededCurve(traffic, size.capacityRps);
  const peakNeeded = Math.max(...needed);
  const simulation = simulateDay(traffic, needed, "iaas", size.capacityRps);

  const onDemand = {
    ...costLine(onDemandIaasCompute(needed, size.pricePerHour), workload, "iaas-on-demand"),
    simulation,
    breachHours: breachHoursOf(simulation),
    overloadedHours: overloadedHoursOf(simulation),
  };

  const reserved = {
    ...costLine(reservedIaasCompute(peakNeeded, size.pricePerHour), workload, "iaas-reserved"),
    reservedInstances: peakNeeded,
  };

  return {
    size: size.name,
    vcpu: size.vcpu,
    ramGB: size.ramGB,
    pricePerHour: size.pricePerHour,
    capacityRps: size.capacityRps,
    peakNeeded,
    onDemand,
    reserved,
  };
}

/** PaaS: sized with its own capacity, simulated with the +1 instance/hour ramp limit. */
export function buildPaasOption(traffic: number[], workload: { storageGB: number; dataOutGB: number }): PaasOption {
  const needed = neededCurve(traffic, paas.capacityRps);
  const peakNeeded = Math.max(...needed);
  const simulation = simulateDay(traffic, needed, "paas", paas.capacityRps);
  const billedInstances = simulation.reduce((sum, hour) => sum + hour.billed, 0);
  const compute = daysPerMonth * billedInstances * paas.pricePerHour;

  return {
    ...costLine(compute, workload, "paas"),
    pricePerHour: paas.pricePerHour,
    capacityRps: paas.capacityRps,
    peakNeeded,
    simulation,
    breachHours: breachHoursOf(simulation),
    overloadedHours: overloadedHoursOf(simulation),
  };
}

/** SaaS: price per user per month, unlimited capacity, no storage/transfer add-on. */
export function buildSaasOption(workload: { users: number; storageGB: number; dataOutGB: number }): SaasOption {
  const compute = workload.users * saas.pricePerUserPerMonth;
  return {
    ...costLine(compute, workload, "saas"),
    pricePerUserPerMonth: saas.pricePerUserPerMonth,
    users: workload.users,
  };
}

/** On-prem servers: max(1, ceil(peak * 100 / (400 * 70))), i.e. ceil(peak / 280). */
export function onPremServerCount(peakRps: number): number {
  const servers = Math.max(1, Math.ceil((peakRps * 100) / (onPrem.capacityRps * targetUtilisationPercent)));
  return servers;
}

/** On-prem: servers * (240000/36 + 3000). Storage/transfer are not added. */
export function buildOnPremOption(peakRps: number, workload: { storageGB: number; dataOutGB: number }): OnPremOption {
  const servers = onPremServerCount(peakRps);
  const compute = servers * (onPrem.hardwareCost / onPrem.amortisedMonths + onPrem.monthlyRunningCost);

  return {
    ...costLine(compute, workload, "on-prem"),
    servers,
    capacityRps: onPrem.capacityRps,
    equivalent: onPrem.equivalent,
  };
}

/** Cheapest option in a list; ties go to the earlier entry (sizes are listed Small, Medium, Large). */
export function cheapestOf<T extends { total: number }>(options: T[]): T {
  return options.reduce((best, option) => (option.total < best.total ? option : best));
}

/** Cheapest on-demand and reserved IaaS sizes (ties: smaller, because Small is first). */
export function cheapestIaasSizes(iaas: IaasSizeOption[]): { onDemand: CheapestIaas; reserved: CheapestIaas } {
  const onDemand = cheapestOf(iaas.map((option) => ({ size: option.size, total: option.onDemand.total })));
  const reserved = cheapestOf(iaas.map((option) => ({ size: option.size, total: option.reserved.total })));
  return { onDemand, reserved };
}

/**
 * Mixed IaaS plan: for every size and every r from 0 to that size's peak needed:
 *   r*price*0.6*720 + 30*price*sum(max(0, needed[h] - r))
 * Return the cheapest (size, r). Ties: smaller r, then smaller size.
 */
export function findBestMixedPlan(traffic: number[], workload: { storageGB: number; dataOutGB: number }): MixedPlan {
  let best: MixedPlan | null = null;

  for (const size of iaasSizes) {
    const needed = neededCurve(traffic, size.capacityRps);
    const peakNeeded = Math.max(...needed);

    for (let r = 0; r <= peakNeeded; r++) {
      const reservedPart = (r * size.pricePerHour * (100 - reservedDiscountPercent) * monthHours) / 100;
      const overflowInstances = needed.reduce((sum, count) => sum + Math.max(0, count - r), 0);
      const onDemandPart = daysPerMonth * size.pricePerHour * overflowInstances;
      const compute = reservedPart + onDemandPart;
      const line = costLine(compute, workload, "iaas-on-demand");

      if (best === null || line.total < best.total) {
        best = {
          size: size.name,
          reservedCount: r,
          pricePerHour: size.pricePerHour,
          capacityRps: size.capacityRps,
          peakNeeded,
          ...line,
        };
      }
    }
  }

  // iaasSizes is never empty, so best is always set.
  return best as MixedPlan;
}

/**
 * Compare on-prem with the cheapest single cloud IaaS/PaaS option.
 * On-prem cumulative = servers*240000 + servers*3000*m.
 * Cloud cumulative = cheapest cloud monthly total * m, for m = 1..36.
 * The mixed plan is not part of this comparison.
 */
export function findBreakEven(iaas: IaasSizeOption[], paasOption: PaasOption, onPremOption: OnPremOption): BreakEven {
  const cloudCandidates = [
    ...iaas.flatMap((option) => [
      { label: `IaaS ${option.size} (on-demand)`, total: option.onDemand.total },
      { label: `IaaS ${option.size} (reserved)`, total: option.reserved.total },
    ]),
    { label: "PaaS", total: paasOption.total },
  ];
  const cheapestCloud = cheapestOf(cloudCandidates);

  const onPremUpfront = onPremOption.servers * onPrem.hardwareCost;
  const onPremMonthlyRunning = onPremOption.servers * onPrem.monthlyRunningCost;

  const months: BreakEvenMonth[] = [];
  let breakEvenMonth: number | null = null;

  for (let month = 1; month <= onPrem.amortisedMonths; month++) {
    const onPremCumulative = onPremUpfront + onPremMonthlyRunning * month;
    const cloudCumulative = cheapestCloud.total * month;
    months.push({ month, onPremCumulative, cloudCumulative });
    if (breakEvenMonth === null && onPremCumulative < cloudCumulative) {
      breakEvenMonth = month;
    }
  }

  return {
    onPremServers: onPremOption.servers,
    onPremUpfront,
    onPremMonthlyRunning,
    cloudLabel: cheapestCloud.label,
    cloudMonthly: cheapestCloud.total,
    months,
    breakEvenMonth,
  };
}
