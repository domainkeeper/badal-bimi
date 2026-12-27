import Link from "next/link";

/** Small footer shown on every page. */
export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-1.5 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6">
        <p>CloudWise &middot; Cloud Hackathon 2026, Problem 2 &middot; ABES Cloud is a fictional provider.</p>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href="/api-docs"
            className="rounded font-medium text-slate-700 underline underline-offset-2 hover:text-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            API reference
          </Link>
          <span aria-hidden="true" className="text-slate-300">
            &middot;
          </span>
          <span>All costs are simulated.</span>
        </p>
      </div>
    </footer>
  );
}
