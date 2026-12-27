interface ComparisonRowProps {
  label: string;
  /** Value for scenario A. */
  a: string;
  /** Value for scenario B. */
  b: string;
  /** Wording for how B differs from A, e.g. "B is cheaper by ₹480". */
  difference: string;
  hint?: string;
}

/** One metric on /compare: label, difference wording, and A/B values side by side. */
export function ComparisonRow({ label, a, b, difference, hint }: ComparisonRowProps) {
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
        <h3 className="text-sm font-semibold text-slate-900">{label}</h3>
        <p className="text-xs font-medium text-slate-600">{difference}</p>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <div className="min-w-0 rounded-lg bg-slate-50 px-3 py-2">
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">A</dt>
          <dd className="mt-0.5 break-words text-sm font-semibold tabular-nums text-slate-900">{a}</dd>
        </div>
        <div className="min-w-0 rounded-lg bg-slate-50 px-3 py-2">
          <dt className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">B</dt>
          <dd className="mt-0.5 break-words text-sm font-semibold tabular-nums text-slate-900">{b}</dd>
        </div>
      </dl>
      {hint && <p className="mt-2 text-xs leading-5 text-slate-500">{hint}</p>}
    </li>
  );
}
