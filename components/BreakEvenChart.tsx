"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { BreakEven, BreakEvenMonth } from "@/lib/engine/costs";
import { formatCompactINR, formatINR } from "@/lib/format";

interface ChartDatum extends BreakEvenMonth {
  label: string;
}

interface TooltipItem {
  payload: ChartDatum;
}

function BreakEvenTooltip({
  active,
  payload,
  cloudLabel,
}: {
  active?: boolean;
  payload?: ReadonlyArray<TooltipItem>;
  cloudLabel: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const entry = payload[0].payload;
  const difference = entry.cloudCumulative - entry.onPremCumulative;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-md">
      <p className="font-semibold text-slate-900">Month {entry.month}</p>
      <dl className="mt-1.5 grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-slate-600">
        <dt>On-premise cumulative</dt>
        <dd className="text-right tabular-nums text-slate-900">{formatINR(entry.onPremCumulative)}</dd>
        <dt>{cloudLabel} cumulative</dt>
        <dd className="text-right tabular-nums text-slate-900">{formatINR(entry.cloudCumulative)}</dd>
      </dl>
      <p className="mt-2 font-medium text-slate-700">
        {difference > 0
          ? `On-premise is lower by ${formatINR(difference)}.`
          : difference < 0
            ? `${cloudLabel} is lower by ${formatINR(-difference)}.`
            : "Both cumulative costs are equal."}
      </p>
    </div>
  );
}

const monthTicks = (months: number): number[] => {
  const ticks = [1, 6, 12, 18, 24, 30, months];
  return [...new Set(ticks.filter((month) => month >= 1 && month <= months))];
};

/**
 * 36-month cumulative line chart: on-premise upfront + running vs the cheapest
 * cloud IaaS/PaaS monthly total. A dashed marker shows the break-even month.
 */
export function BreakEvenChart({ breakEven }: { breakEven: BreakEven }) {
  const data: ChartDatum[] = breakEven.months.map((month) => ({
    ...month,
    label: String(month.month),
  }));
  const ticks = monthTicks(breakEven.months.length);

  return (
    <div>
      <div
        className="h-64 w-full sm:h-72"
        role="img"
        aria-label={`Cumulative cost over ${breakEven.months.length} months: on-premise versus ${breakEven.cloudLabel}. ${
          breakEven.breakEvenMonth === null
            ? `On-premise is not cheaper within ${breakEven.months.length} months.`
            : `On-premise is first cheaper in month ${breakEven.breakEvenMonth}.`
        }`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 10, bottom: 0, left: -6 }}>
            <CartesianGrid vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="month"
              ticks={ticks}
              tickFormatter={(value: number) => `M${value}`}
              tickLine={false}
              axisLine={{ stroke: "#cbd5e1" }}
              tick={{ fontSize: 11, fill: "#64748b" }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={62}
              tick={{ fontSize: 10, fill: "#64748b" }}
              tickFormatter={(value: number) => formatCompactINR(value)}
            />
            <Tooltip content={<BreakEvenTooltip cloudLabel={breakEven.cloudLabel} />} />
            {breakEven.breakEvenMonth !== null && (
              <ReferenceLine
                x={breakEven.breakEvenMonth}
                stroke="#15803d"
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
            )}
            <Line
              dataKey="onPremCumulative"
              name="On-premise"
              type="linear"
              stroke="#475569"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
            <Line
              dataKey="cloudCumulative"
              name={breakEven.cloudLabel}
              type="linear"
              stroke="#0369a1"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-0.5 w-5 rounded-full bg-slate-600" />
          On-premise cumulative
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-0.5 w-5 rounded-full bg-sky-700" />
          {breakEven.cloudLabel} cumulative
        </li>
        {breakEven.breakEvenMonth !== null && (
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-0 w-5 border-t-2 border-dashed border-green-700" />
            Break-even: month {breakEven.breakEvenMonth}
          </li>
        )}
      </ul>
    </div>
  );
}
