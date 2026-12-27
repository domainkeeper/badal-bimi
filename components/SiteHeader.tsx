import Link from "next/link";

const links = [
  { href: "/", label: "Plan" },
  { href: "/scenarios", label: "Saved" },
  { href: "/how-we-decide", label: "How we decide" },
];

/** Top bar shown on every page. */
export function SiteHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-700 text-sm font-semibold text-white"
          >
            CW
          </span>
          <span className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg">CloudWise</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-0.5 text-sm font-medium text-slate-600">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap rounded-lg px-2 py-1.5 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
