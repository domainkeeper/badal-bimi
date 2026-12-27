/** Shared loading placeholder: a spinner label plus quiet skeleton bars. */
export function LoadingPanel({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-sky-700 motion-reduce:animate-none"
        />
        {label}
      </div>
      <div aria-hidden="true" className="mt-5 animate-pulse space-y-3 motion-reduce:animate-none">
        <div className="h-6 w-2/3 max-w-xs rounded-md bg-slate-100" />
        <div className="h-4 w-full rounded-md bg-slate-100" />
        <div className="h-4 w-5/6 rounded-md bg-slate-100" />
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((slot) => (
            <div key={slot} className="h-20 rounded-xl bg-slate-100" />
          ))}
        </div>
      </div>
    </div>
  );
}
