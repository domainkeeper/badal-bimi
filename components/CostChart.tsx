"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { buildCostRows, type CostRow } from "@/lib/costRows";
import type { EstimateResult } from "@/lib/engine";
import { formatINR } from "@/lib/format";

interface ChartDatum {
  key: string;
  short: string;
  label: string;
  total: number;
  compute: number;
  storage: number;
  transfer: number;
  recommended: boolean;
}

/** "IaaS Small - on-demand" -> "Small on-demand"; other labels stay as they are. */
function shortLabel(row: CostRow): string {
  if (!row.key.startsWith("iaas-")) return row.label;
  return row.label.replace("IaaS ", "").replace(" - ", " ");
}

interface TooltipItem {
  payload: ChartDatum;
}

function CostTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<TooltipItem> }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-md">
      <p className="font-semibold text-slate-900">{row.label}</p>
      {row.recommended && <p className="mt-0.5 font-medium text-sky-700">Recommended option</p>}
      <dl className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 text-slate-600">
        <dt>Compute</dt>
        <dd className="text-right tabular-nums text-slate-900">{formatINR(row.compute)}</dd>
        <dt>Storage</dt>
        <dd className="text-right tabular-nums text-slate-900">{formatINR(row.storage)}</dd>
        <dt>Transfer</dt>
        <dd className="text-right tabular-nums text-slate-900">{formatINR(row.transfer)}</dd>
        <dt className="font-semibold text-slate-900">Total / month</dt>
        <dd className="text-right font-semibold tabular-nums text-slate-900">{formatINR(row.total)}</dd>
      </dl>
    </div>
  );
}

/**
 * Horizontal bars comparing the simulated monthly total of all nine options.
 * The recommended option is sky blue; the rest are slate. Values are in the
 * tooltip and the cost table below, so the chart stays uncluttered on phones.
 */
export function CostChart({ result }: { result: EstimateResult }) {
  const rows = buildCostRows(result);
  const data: ChartDatum[] = rows.map((row) => ({
    key: row.key,
    short: shortLabel(row),
    label: row.label,
    total: row.total,
    compute: row.compute,
    storage: row.storage,
    transfer: row.transfer,
    recommended: row.recommended,
  }));
  const cheapest = rows.reduce((min, row) => (row.total < min.total ? row : min), rows[0]);

  return (
    <div>
      <div
        className="h-72 w-full sm:h-80"
        role="img"
        aria-label={`Monthly simulated cost chart for nine options. Lowest total is ${cheapest.label} at ${formatINR(cheapest.total)} per month.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 4, right: 12, bottom: 0, left: 0 }}
            barCategoryGap="26%"
          >
            <CartesianGrid horizontal={false} stroke="#e2e8f0" />
            <XAxis
              type="number"
              tickLine={false}
              axisLine={{ stroke: "#cbd5e1" }}
              tick={{ fontSize: 10, fill: "#64748b" }}
              tickFormatter={(value: number) => formatINR(value)}
            />
            <YAxis
              type="category"
              dataKey="short"
              width={106}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: "#475569" }}
            />
            <Tooltip content={<CostTooltip />} cursor={{ fill: "rgba(148, 163, 184, 0.12)" }} />
            <Bar dataKey="total" name="Total / month" radius={[0, 4, 4, 0]} isAnimationActive={false}>
              {data.map((row) => (
                <Cell key={row.key} fill={row.recommended ? "#0369a1" : "#94a3b8"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-sky-700" />
          Recommended option
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm bg-slate-400" />
          Other options
        </li>
      </ul>
    </div>
  );
}
