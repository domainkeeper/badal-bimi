import { ElasticityChart } from "@/components/ElasticityChart";
import { targetUtilisationPercent } from "@/config/rates";
import type { ElasticityMetrics } from "@/lib/engine";
import { formatINR, formatNumber, formatPercent } from "@/lib/format";

function formatHour(hour: number): string {
  return `${hour.toString().padStart(2, "0")}:00`;
}

function MetricTile(props: { label: string; value: string; note: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border px-4 py-3 ${props.highlight ? "border-sky-200 bg-sky-50" : "border-slate-200 bg-white"}`}>
      <dt className="text-xs font-medium text-slate-500">{props.label}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-slate-900">{props.value}</dd>
      <dd className="mt-1 text-xs leading-5 text-slate-600">{props.note}</dd>
    </div>
  );
}

/**
 * Elasticity simulator section: fixed-peak vs scaled metrics, the hour-by-hour
 * needed/serving chart for the recommended IaaS size, then the SLA breach and
 * overloaded hours listed separately.
 */
export function ElasticitySection({ elasticity }: { elasticity: ElasticityMetrics }) {
  const usablePerInstance = Math.floor((elasticity.capacityRps * targetUtilisationPercent) / 100);
  const totalNeeded = elasticity.needed.reduce((sum, count) => sum + count, 0);
  const totalBilledHours = elasticity.simulation.reduce((sum, hour) => sum + hour.billed, 0);
  const fixedHours = elasticity.peakNeeded * 24;
  const unusedHours = fixedHours - totalNeeded;
  const breaches = elasticity.simulation.filter((hour) => hour.breach);
  const overloads = elasticity.simulation.filter((hour) => hour.overloaded);

  return (
    <section
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      aria-labelledby="elasticity-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Elasticity simulator</p>
          <h2 id="elasticity-heading" className="mt-1 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            Hour-by-hour scaling for IaaS {elasticity.size}
          </h2>
        </div>
        <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
          {elasticity.size} &middot; {formatNumber(elasticity.capacityRps)} req/s &middot; {formatNumber(usablePerInstance)}{" "}
          req/s usable
        </span>
      </div>

      <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
        The cheapest on-demand IaaS size is used as the benchmark. An instance is paid for in the hour it is requested,
        but it only serves from the next hour, so a sudden jump in traffic leaves a shortfall while new instances come
        online. The 24-hour curve repeats; the second of two simulated days is shown.
      </p>

      <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Waste vs fixed peak"
          value={formatPercent(elasticity.wastePercent)}
          note={`${formatNumber(unusedHours)} of ${formatNumber(fixedHours)} peak instance-hours are not needed.`}
        />
        <MetricTile
          label="Fixed at peak / month"
          value={formatINR(elasticity.fixedCompute)}
          note={`${elasticity.peakNeeded} instance(s) × 720 h × ${formatINR(elasticity.pricePerHour)}/h.`}
        />
        <MetricTile
          label="Scaled on-demand / month"
          value={formatINR(elasticity.scaledCompute)}
          note={`30 days × ${formatNumber(totalBilledHours)} billed instance-hours × ${formatINR(elasticity.pricePerHour)}/h.`}
        />
        <MetricTile
          label="Saved by scaling / month"
          value={formatINR(elasticity.savedByScaling)}
          note="Fixed-peak compute minus scaled on-demand compute."
          highlight
        />
      </dl>

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
        <p className="text-sm font-semibold text-slate-900">Instances needed vs serving</p>
        <p className="mt-0.5 text-xs leading-5 text-slate-500">
          The line is the instances needed each hour and the bars are the instances actually serving. The dashed line is
          a fixed fleet of {elasticity.peakNeeded} instance(s) running every hour; hover or tap the chart for the
          underlying traffic.
        </p>
        <div className="mt-2">
          <ElasticityChart elasticity={elasticity} />
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-slate-900">SLA breach hours</h3>
          <p className="mt-0.5 text-xs leading-5 text-slate-500">
            Serving instances are fewer than needed, so the curve misses the {targetUtilisationPercent}% target.
          </p>
          {breaches.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">No SLA breaches: serving matched needed in all 24 hours.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {breaches.map((hour) => (
                <li
                  key={hour.hour}
                  className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900"
                >
                  <span className="font-semibold tabular-nums">{formatHour(hour.hour)}</span>
                  <span className="text-red-400" aria-hidden="true">
                    &middot;
                  </span>
                  <span>needed {hour.needed}</span>
                  <span className="text-red-400" aria-hidden="true">
                    &middot;
                  </span>
                  <span>serving {hour.serving}</span>
                  <span className="text-red-400" aria-hidden="true">
                    &middot;
                  </span>
                  <span className="font-medium">shortfall {hour.shortfall}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <h3 className="text-sm font-semibold text-slate-900">Overloaded hours</h3>
          <p className="mt-0.5 text-xs leading-5 text-slate-500">
            Traffic is above 100% of what the serving instances can handle. This is a separate check from an SLA breach.
          </p>
          {overloads.length === 0 ? (
            <p className="mt-3 text-sm text-slate-600">
              No hour exceeds the capacity of its serving instances.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {overloads.map((hour) => (
                <li
                  key={hour.hour}
                  className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900"
                >
                  <span className="font-semibold tabular-nums">{formatHour(hour.hour)}</span>
                  <span className="text-amber-500" aria-hidden="true">
                    &middot;
                  </span>
                  <span>{formatNumber(hour.rps)} req/s</span>
                  <span>vs</span>
                  <span>
                    {formatNumber(hour.serving * elasticity.capacityRps)} req/s capacity ({hour.serving} ×{" "}
                    {formatNumber(elasticity.capacityRps)} req/s)
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
