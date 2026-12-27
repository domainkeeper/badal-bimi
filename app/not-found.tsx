import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
};

const primaryLink =
  "inline-flex items-center justify-center rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";
const secondaryLink =
  "inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2";

/** Shown for any URL that does not match a page. */
export default function NotFound() {
  return (
    <section className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Page not found</h1>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
        This address does not match a page on CloudWise. Check the link, or start from the planner or saved scenarios.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link href="/" className={primaryLink}>
          Plan a workload
        </Link>
        <Link href="/scenarios" className={secondaryLink}>
          Saved scenarios
        </Link>
        <Link href="/api-docs" className={secondaryLink}>
          API reference
        </Link>
      </div>
    </section>
  );
}
