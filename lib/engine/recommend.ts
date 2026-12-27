import { assumptionFlags, hoursPerDay } from "@/config/rates";
import { cheapestIaasSizes, type CostBreakdown, type IaasSizeOption } from "@/lib/engine/costs";
import { formatINR, formatNumber } from "@/lib/format";
import type { Workload } from "@/lib/schema";

/**
 * Recommendation rules, stored as data so /how-we-decide renders the same list
 * the engine evaluates. First matching rule wins, separately for deployment
 * and for service.
 */

export type DeploymentModel = "Hybrid" | "Private" | "Community" | "Public";
export type ServiceModel = "IaaS" | "PaaS" | "SaaS";

export interface WorkloadSummary {
  peakRps: number;
  averageRps: number;
  totalRps: number; // sum of the 24 hourly values
  peakToAverage: number | null; // null when average is 0
  isBursty: boolean; // peak / average >= 2 (false when average is 0)
}

export function summariseTraffic(traffic: number[]): WorkloadSummary {
  const totalRps = traffic.reduce((sum, rps) => sum + rps, 0);
  const peakRps = Math.max(...traffic);
  const averageRps = totalRps / hoursPerDay;
  // peak / average >= 2  <=>  24 * peak >= 2 * total (no division by zero).
  const isBursty = totalRps > 0 && peakRps * hoursPerDay >= 2 * totalRps;
  return {
    peakRps,
    averageRps,
    totalRps,
    peakToAverage: averageRps > 0 ? peakRps / averageRps : null,
    isBursty,
  };
}

export interface RecommendationContext {
  input: Workload;
  summary: WorkloadSummary;
  costs: CostBreakdown;
}

export interface DeploymentRule {
  id: string;
  /** Human-readable condition shown on /how-we-decide. */
  condition: string;
  outcome: DeploymentModel;
  /** One-line explanation shown on /how-we-decide. */
  description: string;
  when: (ctx: RecommendationContext) => boolean;
  /** Quote the actual input values in plain language. */
  reason: (ctx: RecommendationContext) => string;
}

export interface ServiceRule {
  id: string;
  condition: string;
  outcome: ServiceModel;
  description: string;
  when: (ctx: RecommendationContext) => boolean;
  reason: (ctx: RecommendationContext) => string;
}

export const deploymentRules: readonly DeploymentRule[] = [
  {
    id: "hybrid-bursty-campus",
    condition: "dataOnCampus = true AND peak traffic / average traffic >= 2",
    outcome: "Hybrid",
    description: "Data and base load stay private; burst traffic uses the public cloud.",
    when: (ctx) => ctx.input.dataOnCampus && ctx.summary.isBursty,
    reason: (ctx) => {
      const peak = formatNumber(ctx.summary.peakRps);
      const average = formatNumber(ctx.summary.averageRps);
      const ratio = formatNumber(ctx.summary.peakToAverage ?? 0);
      const base =
        `dataOnCampus = ${ctx.input.dataOnCampus} and peak traffic (${peak} req/s) is ${ratio}x ` +
        `the average (${average} req/s), which is at least 2x. Data and the base load stay private; ` +
        `burst traffic goes to the public cloud.`;
      return assumptionFlags.hybridBurstOnlyNonRestricted
        ? `${base} Only non-restricted traffic may burst to the public cloud.`
        : base;
    },
  },
  {
    id: "private-campus",
    condition: "dataOnCampus = true",
    outcome: "Private",
    description: "All data must stay on campus, so the workload runs privately.",
    when: (ctx) => ctx.input.dataOnCampus,
    reason: (ctx) =>
      `dataOnCampus = ${ctx.input.dataOnCampus} and peak traffic (${formatNumber(ctx.summary.peakRps)} req/s) ` +
      `is under 2x the average (${formatNumber(ctx.summary.averageRps)} req/s), so the workload runs on private infrastructure.`,
  },
  {
    id: "community-shared",
    condition: "sharedCommunity = true",
    outcome: "Community",
    description: "The workload is shared with a community, so it runs on a community cloud.",
    when: (ctx) => ctx.input.sharedCommunity,
    reason: (ctx) =>
      `sharedCommunity = ${ctx.input.sharedCommunity} and dataOnCampus = ${ctx.input.dataOnCampus}, ` +
      `so the workload runs on a shared community cloud.`,
  },
  {
    id: "public-default",
    condition: "None of the above",
    outcome: "Public",
    description: "No on-campus or community requirement, so the public cloud is fine.",
    when: () => true,
    reason: (ctx) =>
      `dataOnCampus = ${ctx.input.dataOnCampus} and sharedCommunity = ${ctx.input.sharedCommunity}, ` +
      `so the workload runs on the public cloud.`,
  },
];

function cheapestOnDemandIaas(ctx: RecommendationContext): IaasSizeOption {
  const { onDemand } = cheapestIaasSizes(ctx.costs.iaas);
  const option = ctx.costs.iaas.find((size) => size.size === onDemand.size) as IaasSizeOption;
  return option;
}

export const serviceRules: readonly ServiceRule[] = [
  {
    id: "iaas-os-control",
    condition: "needsOsControl = true",
    outcome: "IaaS",
    description: "You need control of the operating system.",
    when: (ctx) => ctx.input.needsOsControl,
    reason: (ctx) =>
      `needsOsControl = ${ctx.input.needsOsControl}, so IaaS is recommended: you get the operating system control you need.`,
  },
  {
    id: "iaas-campus-data",
    condition: "dataOnCampus = true",
    outcome: "IaaS",
    description: "We run it on infrastructure we control.",
    when: (ctx) => ctx.input.dataOnCampus,
    reason: (ctx) =>
      `dataOnCampus = ${ctx.input.dataOnCampus}, so IaaS is recommended: we run it on infrastructure we control.`,
  },
  {
    id: "saas-cheapest",
    condition: "SaaS total <= cheapest on-demand IaaS total AND SaaS total <= PaaS total",
    outcome: "SaaS",
    description: "SaaS is no more expensive than both on-demand IaaS and PaaS.",
    when: (ctx) =>
      ctx.costs.saas.total <= cheapestOnDemandIaas(ctx).onDemand.total &&
      ctx.costs.saas.total <= ctx.costs.paas.total,
    reason: (ctx) => {
      const iaas = cheapestOnDemandIaas(ctx);
      const base =
        `users = ${ctx.input.users}: SaaS costs ${formatINR(ctx.costs.saas.total)}/month, no more than ` +
        `on-demand IaaS (${formatINR(iaas.onDemand.total)}/month for ${iaas.size}) and PaaS ` +
        `(${formatINR(ctx.costs.paas.total)}/month).`;
      return assumptionFlags.saasSuitableSoftwareExists
        ? `${base} Assumes suitable software exists for this workload.`
        : base;
    },
  },
  {
    id: "paas-default",
    condition: "None of the above",
    outcome: "PaaS",
    description: "Managed platform: no OS control needed, data can leave campus, and SaaS is not cheaper.",
    when: () => true,
    reason: (ctx) => {
      const iaas = cheapestOnDemandIaas(ctx);
      return (
        `needsOsControl = ${ctx.input.needsOsControl} and dataOnCampus = ${ctx.input.dataOnCampus}, so a managed service is fine. ` +
        `SaaS costs ${formatINR(ctx.costs.saas.total)}/month (users = ${ctx.input.users}), which is not <= both ` +
        `on-demand IaaS (${formatINR(iaas.onDemand.total)}/month for ${iaas.size}) and PaaS ` +
        `(${formatINR(ctx.costs.paas.total)}/month), so PaaS is recommended.`
      );
    },
  },
];

export interface Recommendation {
  deployment: DeploymentModel;
  service: ServiceModel;
  deploymentRuleId: string;
  serviceRuleId: string;
  deploymentReason: string;
  serviceReason: string;
  assumptions: string[];
}

/** First matching deployment rule, then first matching service rule. */
export function recommend(ctx: RecommendationContext): Recommendation {
  const deploymentRule = deploymentRules.find((rule) => rule.when(ctx));
  const serviceRule = serviceRules.find((rule) => rule.when(ctx));
  if (!deploymentRule || !serviceRule) {
    // Both rule lists end with an unconditional rule, so this cannot happen.
    throw new Error("No recommendation rule matched");
  }

  const assumptions: string[] = [];
  if (deploymentRule.outcome === "Hybrid" && assumptionFlags.hybridBurstOnlyNonRestricted) {
    assumptions.push("Only non-restricted traffic may burst to the public cloud.");
  }
  if (serviceRule.outcome === "SaaS" && assumptionFlags.saasSuitableSoftwareExists) {
    assumptions.push("Suitable software exists for this workload.");
  }

  return {
    deployment: deploymentRule.outcome,
    service: serviceRule.outcome,
    deploymentRuleId: deploymentRule.id,
    serviceRuleId: serviceRule.id,
    deploymentReason: deploymentRule.reason(ctx),
    serviceReason: serviceRule.reason(ctx),
    assumptions,
  };
}
