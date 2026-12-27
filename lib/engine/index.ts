import { daysPerMonth, hoursPerDay, iaasSizes, type IaasSizeName } from "@/config/rates";
import {
  buildIaasSizeOption,
  buildOnPremOption,
  buildPaasOption,
  buildSaasOption,
  cheapestIaasSizes,
  findBestMixedPlan,
  findBreakEven,
  type BreakEven,
  type CheapestIaas,
  type CostBreakdown,
  type MixedPlan,
} from "@/lib/engine/costs";
import { recommend, summariseTraffic, type Recommendation, type WorkloadSummary } from "@/lib/engine/recommend";
import { neededCurve, type HourSimulation } from "@/lib/engine/scaling";
import type { Workload } from "@/lib/schema";

/**
 * estimate(workload) is the single entry point of the engine. The UI and the
 * API both validate input with lib/schema.ts and call this same function.
 */

export interface ElasticityMetrics {
  size: IaasSizeName; // recommended (cheapest on-demand) IaaS size
  pricePerHour: number;
  capacityRps: number;
  peakNeeded: number;
  simulation: HourSimulation[]; // second day, IaaS scaling
  needed: number[];
  breachHours: number[];
  overloadedHours: number[];
  /** Cost if peakNeeded instances ran in all 24 hours. */
  fixedCompute: number;
  /** On-demand compute for the scaled curve. */
  scaledCompute: number;
  /** (peakNeeded*24 - sum(needed)) / (peakNeeded*24) * 100 */
  wastePercent: number;
  /** fixedCompute - scaledCompute */
  savedByScaling: number;
}

export interface EstimateResult {
  input: Workload;
  summary: WorkloadSummary;
  recommendation: Recommendation;
  costs: CostBreakdown;
  cheapest: {
    onDemandIaas: CheapestIaas;
    reservedIaas: CheapestIaas;
  };
  elasticity: ElasticityMetrics;
  mixedPlan: MixedPlan;
  breakEven: BreakEven;
}

export function estimate(workload: Workload): EstimateResult {
  const traffic = workload.traffic;
  const summary = summariseTraffic(traffic);

  const iaas = iaasSizes.map((size) => buildIaasSizeOption(size, traffic, workload));
  const paas = buildPaasOption(traffic, workload);
  const saas = buildSaasOption(workload);
  const onPrem = buildOnPremOption(summary.peakRps, workload);
  const costs: CostBreakdown = { iaas, paas, saas, onPrem };

  const recommendation = recommend({ input: workload, summary, costs });

  return {
    input: workload,
    summary,
    recommendation,
    costs,
    cheapest: {
      onDemandIaas: cheapestIaasSizes(iaas).onDemand,
      reservedIaas: cheapestIaasSizes(iaas).reserved,
    },
    elasticity: buildElasticity(costs, iaas),
    mixedPlan: findBestMixedPlan(traffic, workload),
    breakEven: findBreakEven(iaas, paas, onPrem),
  };
}

/** Elasticity metrics for the recommended IaaS size (cheapest on-demand size). */
function buildElasticity(costs: CostBreakdown, iaas: CostBreakdown["iaas"]): ElasticityMetrics {
  const cheapest = cheapestIaasSizes(iaas).onDemand;
  const option = iaas.find((entry) => entry.size === cheapest.size) ?? iaas[0];
  const needed = neededCurve(option.onDemand.simulation.map((hour) => hour.rps), option.capacityRps);
  const peakNeeded = option.peakNeeded;
  const totalNeeded = needed.reduce((sum, count) => sum + count, 0);
  const fixedHours = peakNeeded * hoursPerDay;
  const fixedCompute = daysPerMonth * fixedHours * option.pricePerHour;
  const scaledCompute = option.onDemand.compute;

  return {
    size: option.size,
    pricePerHour: option.pricePerHour,
    capacityRps: option.capacityRps,
    peakNeeded,
    simulation: option.onDemand.simulation,
    needed,
    breachHours: option.onDemand.breachHours,
    overloadedHours: option.onDemand.overloadedHours,
    fixedCompute,
    scaledCompute,
    wastePercent: ((fixedHours - totalNeeded) / fixedHours) * 100,
    savedByScaling: fixedCompute - scaledCompute,
  };
}

export { estimate as default };
export type { BreakEven, MixedPlan, Recommendation, WorkloadSummary };
