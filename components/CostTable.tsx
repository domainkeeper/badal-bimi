import { buildCostRows } from "@/lib/costRows";
import type { EstimateResult } from "@/lib/engine";
import { formatINR } from "@/lib/format";

function RecommendedBadge() {
  return (
    <span className="rounded-full bg-sky-700 px-2 py-0.5 text-[11px] font-medium text-white">Recommended</span>
  );
}

/**
 * Monthly simulated cost comparison. Phones get stacked cards; wider screens
 * get a table. Both render the same rows from lib/costRows.ts.
 */
export function CostTable({ result }: { result: EstimateResult }) {
  const rows = buildCostRows(result);

  return (
    <div>
      <ul className="space-y-3 sm:hidden">
        {rows.map((row) => (
          <li
            key={row.key}
            className={`rounded-xl border p-4 ${row.recommended ? "border-sky-300 bg-sky-50" : "border-slate-200 bg-white"}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">{row.label}</p>
                {row.recommended && (
                  <div className="mt-1">
                    <RecommendedBadge />
                  </div>
                )}
              </div>
              <p className="whitespace-nowrap text-base font-semibold tabular-nums text-slate-900">
                {formatINR(row.total)}
              </p>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-600">{row.detail}</p>
            <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-200/80 pt-3 text-xs">
              <div>
                <dt className="text-slate-500">Compute</dt>
                <dd className="mt-0.5 tabular-nums text-slate-800">{formatINR(row.compute)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Storage</dt>
                <dd className="mt-0.5 tabular-nums text-slate-800">{formatINR(row.storage)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Transfer</dt>
                <dd className="mt-0.5 tabular-nums text-slate-800">{formatINR(row.transfer)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto rounded-xl border border-slate-200 sm:block">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <caption className="sr-only">Simulated monthly cost comparison for every ABES Cloud option</caption>
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Option
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Compute
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Storage
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Transfer
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Total / month
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.map((row) => (
              <tr key={row.key} className={row.recommended ? "bg-sky-50" : "bg-white"}>
                <th scope="row" className="px-4 py-3 font-normal">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">{row.label}</span>
                    {row.recommended && <RecommendedBadge />}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">{row.detail}</span>
                </th>
                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-700">
                  {formatINR(row.compute)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-700">
                  {formatINR(row.storage)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-700">
                  {formatINR(row.transfer)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                  {formatINR(row.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
