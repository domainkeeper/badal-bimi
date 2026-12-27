"use client";

import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ElasticityMetrics } from "@/lib/engine";
import type { HourSimulation } from "@/lib/engine/scaling";
import { formatNumber } from "@/lib/format";

interface ChartDatum extends HourSimulation {
  label: string; // "00" .. "23" for the x axis
}

interface TooltipItem {
  payload: ChartDatum;
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<TooltipItem> }) {
  if (!active || !payload || payload.length === 0) return null;
  const hour = payload[0].payload;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-md">
      <p className="font-semibold text-slate-900">{hour.label}:00</p>
      <dl className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 text-slate-600">
        <dt>Traffic</dt>
        <dd className="text-right tabular-nums text-slate-900">{formatNumber(hour.rps)} req/s</dd>
        <dt>Needed</dt>
        <dd className="text-right tabular-nums text-slate-900">{hour.needed}</dd>
        <dt>Billed</dt>
        <dd className="text-right tabular-nums text-slate-900">{hour.billed}</dd>
        <dt>Serving</dt>
        <dd className="text-right tabular-nums text-slate-900">{hour.serving}</dd>
        {hour.shortfall > 0 && (
          <>
            <dt className="text-red-700">Shortfall</dt>
            <dd className="text-right tabular-nums font-medium text-red-700">{hour.shortfall}</dd>
          </>
        )}
      </dl>
      {(hour.breach || hour.overloaded) && (
        <p className="mt-2 font-medium text-red-700">
          {[hour.breach ? "SLA breach" : null, hour.overloaded ? "Overloaded" : null].filter(Boolean).join(" / ")}
        </p>
      )}
    </div>
  );
}

/**
 * Elasticity chart for the recommended IaaS size: needed vs serving instances
 * per hour, breach hours highlighted in red, and a dashed fixed-peak line.
 */
export function ElasticityChart({ elasticity }: { elasticity: ElasticityMetrics }) {
  const data: ChartDatum[] = elasticity.simulation.map((hour) => ({
    ...hour,
    label: hour.hour.toString().padStart(2, "0"),
  }));

  return (
    <div>
      <div
        className="h-64 w-full sm:h-72"
        role="img"
        aria-label={`Elasticity chart for IaaS ${elasticity.size}: needed versus serving instances for each of the 24 hours, with ${elasticity.breachHours.length} breach hour(s) and a fixed peak of ${elasticity.peakNeeded} instance(s)`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -14 }} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="label"
              interval={2}
              tickLine={false}
              axisLine={{ stroke: "#cbd5e1" }}
              tick={{ fontSize: 11, fill: "#64748b" }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "#64748b" }}
              width={44}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(148, 163, 184, 0.12)" }} />
            <ReferenceLine
              y={elasticity.peakNeeded}
              stroke="#475569"
              strokeWidth={1.5}
              strokeDasharray="6 4"
              ifOverflow="extendDomain"
            />
            <Bar dataKey="serving" name="Serving" radius={[3, 3, 0, 0]} isAnimationActive={false}>
              {data.map((hour) => (
                <Cell key={hour.hour} fill={hour.breach ? "#dc2626" : "#0284c7"} />
              ))}
            </Bar>
            <Line
              dataKey="needed"
              name="Needed"
              type="stepAfter"
              stroke="#334155"
              strokeWidth={2}
              dot={{ r: 2, fill: "#334155", strokeWidth: 0 }}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-0.5 w-5 rounded-full bg-slate-700" />
          Needed
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-sky-600" />
          Serving
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-red-600" />
          Serving during a breach
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-0 w-5 border-t-2 border-dashed border-slate-500" />
          Fixed at peak ({elasticity.peakNeeded})
        </li>
      </ul>
    </div>
  );
}
