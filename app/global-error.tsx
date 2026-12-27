"use client";

import "./globals.css";

/** Last-resort boundary when the root layout itself fails; renders its own html/body. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 text-slate-900 antialiased">
        <main className="w-full max-w-xl">
          <section
            role="alert"
            className="rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm sm:p-8"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-red-700">Something went wrong</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">CloudWise could not load</h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
              An unexpected error interrupted the app. Try again, or reload the page. All costs are simulated.
            </p>
            {error.digest && <p className="mt-2 text-xs text-slate-500">Reference: {error.digest}</p>}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center justify-center rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
              >
                Try again
              </button>
              {/* Plain anchor: this boundary replaces the root layout, so a full page load is safest. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a
                href="/"
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2"
              >
                Go to the planner
              </a>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
