"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { hoursPerDay } from "@/config/rates";
import { formatNumber } from "@/lib/format";

export interface TrafficEditorProps {
  /** 24 raw input strings, index = hour. */
  values: string[];
  /** First validation message per hour. */
  errors: Record<number, string>;
  onChange: (hour: number, value: string) => void;
  onClear: () => void;
}

function hourLabel(hour: number): string {
  return hour.toString().padStart(2, "0");
}

/** Chart preview value: anything empty, non-finite or negative is drawn as 0 (validation flags it). */
function previewValue(raw: string): number {
  const parsed = Number(raw);
  return raw.trim() !== "" && Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

/** Editable 24-hour traffic curve: live bar preview plus one input per hour. */
export function TrafficEditor({ values, errors, onChange, onClear }: TrafficEditorProps) {
  const data = Array.from({ length: hoursPerDay }, (_, hour) => ({
    hour: hourLabel(hour),
    rps: previewValue(values[hour] ?? ""),
  }));
  const errorHours = Object.keys(errors)
    .map(Number)
    .sort((a, b) => a - b);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Hourly traffic curve</h3>
          <p className="mt-0.5 text-sm text-slate-600">Requests per second for each hour of a typical day (0 to 23).</p>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
        >
          Set all to 0
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-2 sm:p-3">
        <div className="h-44 w-full sm:h-52" role="img" aria-label="Bar chart preview of the 24-hour traffic curve in requests per second">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -16 }}>
              <CartesianGrid vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="hour"
                interval={2}
                tickLine={false}
                axisLine={{ stroke: "#cbd5e1" }}
                tick={{ fontSize: 11, fill: "#64748b" }}
              />
              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} width={56} />
              <Tooltip
                labelFormatter={(label) => `Hour ${label}`}
                formatter={(value) => [`${formatNumber(Number(value))} req/s`, "Traffic"]}
                cursor={{ fill: "rgba(148, 163, 184, 0.15)" }}
              />
              <Bar dataKey="rps" fill="#0284c7" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
          {Array.from({ length: hoursPerDay }, (_, hour) => {
            const error = errors[hour];
            const id = `traffic-hour-${hour}`;
            return (
              <div key={hour}>
                <label htmlFor={id} className="mb-1 block text-[11px] font-medium text-slate-500">
                  {hourLabel(hour)}:00
                </label>
                <input
                  id={id}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100000}
                  step="any"
                  value={values[hour] ?? ""}
                  onChange={(event) => onChange(hour, event.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? `${id}-error` : undefined}
                  className={`w-full rounded-lg border px-2 py-1.5 text-base tabular-nums text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 sm:text-sm ${
                    error ? "border-red-400 bg-red-50" : "border-slate-300 bg-white"
                  }`}
                />
              </div>
            );
          })}
        </div>

        {errorHours.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm text-red-700">
            {errorHours.map((hour) => (
              <li key={hour} id={`traffic-hour-${hour}-error`}>
                {hourLabel(hour)}:00 &mdash; {errors[hour]}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
