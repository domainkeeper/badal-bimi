/** Small footer shown on every page. */
export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-1 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>CloudWise &middot; Cloud Hackathon 2026, Problem 2 &middot; ABES Cloud is a fictional provider.</p>
        <p>All costs are simulated.</p>
      </div>
    </footer>
  );
}
