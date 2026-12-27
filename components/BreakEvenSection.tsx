import { BreakEvenChart } from "@/components/BreakEvenChart";
import { onPrem } from "@/config/rates";
import type { EstimateResult } from "@/lib/engine";
import { formatINR, formatNumber } from "@/lib/format";
import { breakEvenResultLabel, breakEvenSentence } from "@/lib/planSummary";

function SummaryTile({
  label,
  value,
  note,
  highlight,
}: {
  label: string;
  value: string;
  note: string;
  highlight?: boolean;
}) {
  return (
    <div className={`rounded-xl border px-4 py-3 ${highlight ? "border-sky-200 bg-sky-50" : "border-slate-200 bg-white"}`}>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-lg font-semibold tabular-nums tracking-tight text-slate-900">{value}</dd>
      <dd className="mt-1 text-xs leading-5 text-slate-600">{note}</dd>
    </div>
  );
}

/**
 * Bonus "break-even" section: cumulative on-premise cost (servers bought
 * upfront over 36 months plus monthly running) against the cheapest single
 * cloud IaaS/PaaS option, with a chart and an expandable month-by-month table.
 */
export function BreakEvenSection({ result }: { result: EstimateResult }) {
  const { breakEven } = result;
  const last = breakEven.months[breakEven.months.length - 1];
  const resultLabel = breakEvenResultLabel(breakEven);

  return (
    <section
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      aria-labelledby="break-even-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Bonus &middot; Break-even</p>
          <h2 id="break-even-heading" className="mt-1 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            On-premise vs {breakEven.cloudLabel}
          </h2>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            breakEven.breakEvenMonth === null ? "bg-slate-100 text-slate-700" : "bg-emerald-50 text-emerald-800"
          }`}
        >
          {resultLabel}
        </span>
      </div>

      <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
        On-premise cost is the server hardware paid upfront over {onPrem.amortisedMonths} months plus monthly running
        cost. The cloud side is the cheapest single IaaS or PaaS option for all-in monthly cost. Compare cumulative
        spend month by month: on-premise breaks even when its cumulative cost first falls below the cloud line.
      </p>

      <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryTile
          label="On-premise upfront"
          value={formatINR(breakEven.onPremUpfront)}
          note={`${breakEven.onPremServers} server(s) x ${formatINR(onPrem.hardwareCost)}, each equivalent to ${onPrem.equivalent}.`}
        />
        <SummaryTile
          label="On-premise running / month"
          value={formatINR(breakEven.onPremMonthlyRunning)}
          note={`${breakEven.onPremServers} server(s) x ${formatINR(onPrem.monthlyRunningCost)}/month.`}
        />
        <SummaryTile
          label="Cheapest cloud / month"
          value={formatINR(breakEven.cloudMonthly)}
          note={`${breakEven.cloudLabel}, storage and transfer included where its flag allows.`}
        />
        <SummaryTile
          label="Break-even result"
          value={resultLabel}
          note={breakEvenSentence(breakEven)}
          highlight={breakEven.breakEvenMonth !== null}
        />
      </dl>

      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:p-4">
        <p className="text-sm font-semibold text-slate-900">Cumulative simulated cost over {breakEven.months.length} months</p>
        <p className="mt-0.5 text-xs leading-5 text-slate-500">
          The grey line is on-premise; the blue line is {breakEven.cloudLabel}. The mixed plan is not included, and
          the chart uses the same simulated totals as the table below. Hover or tap a month for exact amounts.
        </p>
        <div className="mt-2">
          <BreakEvenChart breakEven={breakEven} />
        </div>
      </div>

      <details className="group mt-4 rounded-xl border border-slate-200 bg-white">
        <summary className="cursor-pointer rounded-xl px-4 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600">
          Month-by-month cumulative table ({breakEven.months.length} months)
        </summary>
        <div className="max-h-96 overflow-auto border-t border-slate-200">
          <table className="w-full min-w-[420px] border-collapse text-left text-xs">
            <caption className="sr-only">
              Cumulative on-premise and cloud simulated costs for months 1 to {breakEven.months.length}
            </caption>
            <thead className="sticky top-0 bg-slate-50 text-slate-500">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Month</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">On-premise cumulative</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Cloud cumulative</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Lower cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {breakEven.months.map((month) => {
                const onPremLower = month.onPremCumulative < month.cloudCumulative;
                return (
                  <tr key={month.month} className={breakEven.breakEvenMonth === month.month ? "bg-emerald-50" : undefined}>
                    <th scope="row" className="px-3 py-2 font-medium tabular-nums text-slate-800">{month.month}</th>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-700">{formatINR(month.onPremCumulative)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-700">{formatINR(month.cloudCumulative)}</td>
                    <td className="px-3 py-2 text-right font-medium text-slate-800">
                      {onPremLower ? "On-premise" : month.cloudCumulative < month.onPremCumulative ? "Cloud" : "Equal"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="border-t border-slate-100 px-4 py-3 text-xs leading-5 text-slate-500">
          After {breakEven.months.length} months the cumulative gap is{" "}
          {last
            ? `${formatINR(Math.abs(last.cloudCumulative - last.onPremCumulative))} (${last.onPremCumulative < last.cloudCumulative ? "on-premise lower" : last.onPremCumulative > last.cloudCumulative ? "cloud lower" : "equal"}), with ${formatNumber(breakEven.onPremServers)} on-premise server(s).`
            : "not available."}
        </p>
      </details>
    </section>
  );
}
