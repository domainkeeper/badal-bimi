import type { BreakEven, EstimateResult, MixedPlan } from "@/lib/engine";

/**
 * Small pure helpers that turn the engine's bonus outputs (mixed plan and
 * break-even) into display-ready facts shared by the UI, compare page and PDF.
 */

export interface MixedPlanComparison {
  /** Cheapest all-on-demand IaaS total / month. */
  onDemandTotal: number;
  /** Cheapest all-reserved IaaS total / month. */
  reservedTotal: number;
  /** Mixed plan total / month. */
  mixedTotal: number;
  /** onDemandTotal - mixedTotal (never negative: r = 0 is one mixed candidate). */
  savedVsOnDemand: number;
  /** reservedTotal - mixedTotal (never negative: r = peak is one mixed candidate). */
  savedVsReserved: number;
}

export function compareMixedPlan(result: EstimateResult): MixedPlanComparison {
  const onDemandTotal = result.cheapest.onDemandIaas.total;
  const reservedTotal = result.cheapest.reservedIaas.total;
  const mixedTotal = result.mixedPlan.total;

  return {
    onDemandTotal,
    reservedTotal,
    mixedTotal,
    savedVsOnDemand: Math.max(0, onDemandTotal - mixedTotal),
    savedVsReserved: Math.max(0, reservedTotal - mixedTotal),
  };
}

/** "IaaS Small, 1 reserved + burst on-demand" style one-line plan label. */
export function mixedPlanLabel(plan: MixedPlan): string {
  const reserved = `${plan.reservedCount} reserved`;
  return `IaaS ${plan.size}, ${reserved} + burst on-demand`;
}

/** "Month 14" or "Not within 36 months". */
export function breakEvenResultLabel(breakEven: BreakEven): string {
  if (breakEven.breakEvenMonth === null) {
    return `Not within ${breakEven.months.length} months`;
  }
  return `Month ${breakEven.breakEvenMonth}`;
}

/** Plain sentence for the break-even outcome, reused by PDF and section copy. */
export function breakEvenSentence(breakEven: BreakEven): string {
  if (breakEven.breakEvenMonth === null) {
    const last = breakEven.months[breakEven.months.length - 1];
    if (last && last.onPremCumulative >= last.cloudCumulative) {
      return `On-premise cumulative cost is still higher than the cloud after ${breakEven.months.length} months.`;
    }
    return `On-premise does not become cheaper within ${breakEven.months.length} months.`;
  }
  return `On-premise cumulative cost is first lower in month ${breakEven.breakEvenMonth}.`;
}
