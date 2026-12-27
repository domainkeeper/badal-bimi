import { onPrem, paas, reservedDiscountPercent, saas } from "@/config/rates";
import type { EstimateResult } from "@/lib/engine";
import { formatINR } from "@/lib/format";

/**
 * The nine monthly cost rows for every option, shared by the cost table and the
 * comparison page so both always show the same labels, totals and highlight.
 */
export interface CostRow {
  key: string;
  label: string;
  detail: string;
  compute: number;
  storage: number;
  transfer: number;
  total: number;
  recommended: boolean;
}

export function buildCostRows(result: EstimateResult): CostRow[] {
  const recommendedService = result.recommendation.service;
  const recommendedIaasSize = result.cheapest.onDemandIaas.size;
  const rows: CostRow[] = [];

  for (const option of result.costs.iaas) {
    rows.push({
      key: `iaas-${option.size}-on-demand`,
      label: `IaaS ${option.size} - on-demand`,
      detail: `${option.vcpu} vCPU, ${option.ramGB} GB RAM, ${formatINR(option.pricePerHour)}/hour, ${option.capacityRps} req/s capacity`,
      compute: option.onDemand.compute,
      storage: option.onDemand.storage,
      transfer: option.onDemand.transfer,
      total: option.onDemand.total,
      recommended: recommendedService === "IaaS" && option.size === recommendedIaasSize,
    });
    rows.push({
      key: `iaas-${option.size}-reserved`,
      label: `IaaS ${option.size} - reserved`,
      detail: `${option.reserved.reservedInstances} reserved instance(s) at ${reservedDiscountPercent}% off, billed for all 720 hours`,
      compute: option.reserved.compute,
      storage: option.reserved.storage,
      transfer: option.reserved.transfer,
      total: option.reserved.total,
      recommended: false,
    });
  }

  rows.push({
    key: "paas",
    label: "PaaS",
    detail: `${formatINR(paas.pricePerHour)}/hour per instance, ${paas.capacityRps} req/s each, peak of ${result.costs.paas.peakNeeded} instance(s)`,
    compute: result.costs.paas.compute,
    storage: result.costs.paas.storage,
    transfer: result.costs.paas.transfer,
    total: result.costs.paas.total,
    recommended: recommendedService === "PaaS",
  });

  rows.push({
    key: "saas",
    label: "SaaS",
    detail: `${formatINR(saas.pricePerUserPerMonth)}/user/month, ${result.costs.saas.users} user(s), unlimited capacity`,
    compute: result.costs.saas.compute,
    storage: result.costs.saas.storage,
    transfer: result.costs.saas.transfer,
    total: result.costs.saas.total,
    recommended: recommendedService === "SaaS",
  });

  rows.push({
    key: "on-prem",
    label: "On-premise",
    detail: `${result.costs.onPrem.servers} server(s), ${onPrem.equivalent} equivalent, ${onPrem.capacityRps} req/s each, amortised over ${onPrem.amortisedMonths} months`,
    compute: result.costs.onPrem.compute,
    storage: result.costs.onPrem.storage,
    transfer: result.costs.onPrem.transfer,
    total: result.costs.onPrem.total,
    recommended: false,
  });

  return rows;
}

/** The row matching the recommended service (IaaS uses the cheapest on-demand size). */
export function recommendedCostRow(result: EstimateResult): CostRow {
  const rows = buildCostRows(result);
  return rows.find((row) => row.recommended) ?? rows[0];
}
