"use client";

import Link from "next/link";

const primaryButton =
  "inline-flex items-center justify-center rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";
const secondaryLink =
  "inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";

/** Error boundary for pages below the root layout (wraps each route segment). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section
      role="alert"
      className="mx-auto max-w-xl rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm sm:p-8"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-red-700">Something went wrong</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">This page could not be shown</h1>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
        An unexpected error interrupted this page. Nothing you typed was sent anywhere new. Try again, or go back to
        the planner.
      </p>
      {error.digest && <p className="mt-2 text-xs text-slate-500">Reference: {error.digest}</p>}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={reset} className={primaryButton}>
          Try again
        </button>
        <Link href="/" className={secondaryLink}>
          Go to the planner
        </Link>
      </div>
    </section>
  );
}
