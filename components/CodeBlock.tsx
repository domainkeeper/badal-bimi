/** Light, horizontally scrollable code block used by the API docs page. */
export function CodeBlock({ children, label }: { children: string; label?: string }) {
  return (
    <pre
      tabIndex={0}
      aria-label={label}
      className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-5 text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 sm:p-4"
    >
      <code>{children}</code>
    </pre>
  );
}
