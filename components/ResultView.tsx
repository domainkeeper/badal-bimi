import { BreakEvenSection } from "@/components/BreakEvenSection";
import { CostChart } from "@/components/CostChart";
import { CostTable } from "@/components/CostTable";
import { ElasticitySection } from "@/components/ElasticitySection";
import { MixedPlanSection } from "@/components/MixedPlanSection";
import { storagePricePerGBMonth, transferPricePerGB } from "@/config/rates";
import type { EstimateResult } from "@/lib/engine";
import { formatINR, formatNumber } from "@/lib/format";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums text-slate-900">{value}</dd>
    </div>
  );
}

/**
 * Presentational view of an EstimateResult: recommendation, workload summary,
 * monthly cost table and chart, elasticity, mixed plan and break-even.
 * Used on /scenario/[id].
 */
export function ResultView({ result }: { result: EstimateResult }) {
  const { recommendation, summary, input } = result;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" aria-labelledby="recommendation-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Simulated recommendation</p>
            <h2 id="recommendation-heading" className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {recommendation.service} <span className="text-slate-400">&middot;</span> {recommendation.deployment} deployment
            </h2>
          </div>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
            All costs are simulated
          </span>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Service</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{recommendation.service}</p>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">{recommendation.serviceReason}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Deployment</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{recommendation.deployment}</p>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">{recommendation.deploymentReason}</p>
          </div>
        </div>

        {recommendation.assumptions.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Assumptions</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-6 text-amber-900">
              {recommendation.assumptions.map((assumption) => (
                <li key={assumption}>{assumption}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="workload-summary-heading">
        <h3 id="workload-summary-heading" className="text-lg font-semibold text-slate-900">
          Workload summary
        </h3>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <Stat label="Peak traffic" value={`${formatNumber(summary.peakRps)} req/s`} />
          <Stat label="Average traffic" value={`${formatNumber(summary.averageRps)} req/s`} />
          <Stat label="Users" value={formatNumber(input.users)} />
          <Stat label="Storage" value={`${formatNumber(input.storageGB)} GB`} />
          <Stat label="Data out / month" value={`${formatNumber(input.dataOutGB)} GB`} />
        </dl>
        {summary.peakToAverage !== null && (
          <p className="mt-2 text-sm text-slate-600">
            Peak-to-average ratio: {formatNumber(summary.peakToAverage)}x
            {summary.isBursty ? " (bursty: at least 2x)" : ""}.
          </p>
        )}
      </section>

      <section aria-labelledby="cost-heading">
        <h3 id="cost-heading" className="text-lg font-semibold text-slate-900">
          Monthly cost comparison
        </h3>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Simulated costs in Indian rupees per month. The option matching the recommended service is highlighted.
        </p>
        <div className="mt-3">
          <CostTable result={result} />
        </div>
        <p className="mt-2 text-xs leading-5 text-slate-500">
          IaaS, reserved IaaS and PaaS add storage ({formatINR(storagePricePerGBMonth)}/GB-month) and data transfer out (
          {formatINR(transferPricePerGB)}/GB) to compute. SaaS and on-premise prices exclude these add-ons.
        </p>
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
          <p className="text-sm font-semibold text-slate-900">Total simulated cost by option</p>
          <p className="mt-0.5 text-xs leading-5 text-slate-500">
            All nine monthly totals at a glance. Hover or tap a bar for compute, storage and transfer; the table above
            has the exact figures.
          </p>
          <div className="mt-2">
            <CostChart result={result} />
          </div>
        </div>
      </section>

      <ElasticitySection elasticity={result.elasticity} />
      <MixedPlanSection result={result} />
      <BreakEvenSection result={result} />
    </div>
  );
}
